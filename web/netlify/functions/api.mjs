// One Netlify Function serves every /api/* route. The Claude API key is read only on the server.
//
//   GET  /api/health          → { ok, keyConfigured, passwordRequired, agents, challenges }
//   POST /api/hint            { challengeId | challenge, level, attempt, previousHints }      → NDJSON stream
//   POST /api/grade           { challengeId | challenge, attempt, hintsUsed }                 → NDJSON stream
//   POST /api/walkthrough     { challengeId | challenge, attempt, grade }                     → NDJSON stream
//   POST /api/chat            { agent | custom, messages, challengeId?, challenge?, submitted?, attempt? } → stream
//   POST /api/route           { question, pool?, challengeId?, challenge?, submitted?, attempt? }          → JSON plan
//   POST /api/expert          { agent | custom, question, brief?, history?, teamNames?, ...challenge ctx }  → stream
//   POST /api/synthesize      { question, answers:[{agent, persona, text}], history?, ...challenge ctx }   → stream
//   POST /api/generate        { track, difficulty, language, focus?, avoid? }                → stream (JSON inside)
//   POST /api/build-agent     { description }                                                → stream (JSON inside)
//   POST /api/progress        { summary }                                                    → stream
import {
  AGENTS, BUILD_INFO, json, checkPassword, cleanMessages, str, streamClaude, completeText, extractJson, systemFor,
} from "../lib/claude.mjs";
import {
  TRACKS, ROUTABLE, resolveChallenge, hintTask, gradeTask, walkthroughTask, chatTask, customSystem, routeTask,
  expertTask, synthTask, generateTask, buildAgentTask, progressTask, challengeContext,
} from "../lib/tasks.mjs";

const customSystemBlocks = (custom, extra = "") => {
  const blocks = systemFor(null, "");
  blocks.push({ type: "text", text: customSystem(custom) });
  if (extra) blocks.push({ type: "text", text: extra });
  return blocks;
};

function optionalContext(body) {
  const ch = resolveChallenge(body);
  if (!ch) return { ch: null, ctx: "" };
  return { ch, ctx: challengeContext(ch, { submitted: !!body.submitted, attempt: str(body.attempt, 12000) }) };
}

function historyText(h) {
  if (!Array.isArray(h)) return "";
  return h.slice(-3).map((r) => `Learner: ${str(r.question, 3000)}\nTeam answer (Ada): ${str(r.answer, 4000)}`).join("\n\n");
}

// Used only if Ada's routing reply can't be read: pick coaches by keywords, else a general trio.
function fallbackTeam(question, names) {
  const q = question.toLowerCase();
  const rules = [
    [/bug|debug|error|trace|crash|fix/, "debugging-coach"],
    [/review|pr\b|pull request|feedback on my code/, "code-review-mentor"],
    [/test|qa|edge case|pytest/, "qa-test-engineer"],
    [/build|implement|refactor|function|feature/, "software-engineer-mentor"],
    [/\bai\b|prompt|generated|copilot|chatgpt|llm/, "ai-code-auditor"],
    [/design|architect|scal|system/, "systems-design-architect"],
    [/secur|auth|password|inject|secret/, "security-reviewer"],
    [/interview|job|resume|career|offer/, "career-coach"],
    [/nltk|vader|token/, "nltk-expert"],
    [/spacy|entity|parse/, "spacy-expert"],
  ];
  const picked = [...new Set(rules.filter(([re]) => re.test(q)).map(([, n]) => n))].filter((n) => names.includes(n));
  const team = (picked.length ? picked : ["software-engineer-mentor", "debugging-coach", "qa-test-engineer"].filter((n) => names.includes(n))).slice(0, 3);
  return (team.length ? team : names.slice(0, 2)).map((agent) => ({ agent, brief: "" }));
}

const routes = {
  async hint(body) {
    const ch = resolveChallenge(body);
    if (!ch) return json(400, { error: "Unknown challenge." });
    const level = Math.max(1, Math.min(3, Number(body.level) || 1));
    const previousHints = Array.isArray(body.previousHints) ? body.previousHints.slice(0, 3).map((h) => str(h, 1500)) : [];
    return streamClaude({
      agent: ch.coach, maxTokens: 450,
      extraSystem: hintTask(ch, { level, attempt: str(body.attempt, 12000), previousHints }),
      messages: [{ role: "user", content: `I'd like hint level ${level}, please.` }],
    });
  },

  async grade(body) {
    const ch = resolveChallenge(body);
    if (!ch) return json(400, { error: "Unknown challenge." });
    const attempt = str(body.attempt, 12000);
    if (!attempt) return json(400, { error: "Write an attempt before submitting." });
    return streamClaude({
      agent: "grader", maxTokens: 900,
      // concepts behind the answer key, found by spaCy at build time; revealed only once the learner submits
      startExtra: { concepts: Array.isArray(ch.concepts) ? ch.concepts : [] },
      extraSystem: gradeTask(ch, { attempt, hintsUsed: Number(body.hintsUsed) || 0 }),
      messages: [{ role: "user", content: "Please grade my submission." }],
    });
  },

  async walkthrough(body) {
    const ch = resolveChallenge(body);
    if (!ch) return json(400, { error: "Unknown challenge." });
    return streamClaude({
      agent: ch.coach, maxTokens: 1400,
      extraSystem: walkthroughTask(ch, { attempt: str(body.attempt, 12000), grade: str(body.grade, 4000) }),
      messages: [{ role: "user", content: "I've submitted. Please walk me through it." }],
    });
  },

  async chat(body) {
    const messages = cleanMessages(body.messages);
    if (!messages) return json(400, { error: "messages must be a non-empty list that starts and ends with a user message." });
    const ch = resolveChallenge(body);
    const extra = chatTask(ch, { submitted: !!body.submitted, attempt: str(body.attempt, 12000) });
    if (body.custom && typeof body.custom === "object") {
      return streamClaude({ tier: "sonnet", system: customSystemBlocks(body.custom, extra), messages, maxTokens: 1200 });
    }
    if (!AGENTS[body.agent]) return json(400, { error: "Unknown agent." });
    return streamClaude({ agent: body.agent, extraSystem: extra, messages, maxTokens: 1200 });
  },

  async route(body) {
    const question = str(body.question, 8000);
    if (!question) return json(400, { error: "question is required." });
    const pool = Array.isArray(body.pool) && body.pool.length ? body.pool.filter((n) => ROUTABLE.includes(n)) : ROUTABLE;
    const { ctx } = optionalContext(body);
    // Routing is a short planning step: run Ada on the fast tier so the team starts quickly.
    // A JSON schema makes the reply valid JSON; the fallback below means a question never dead-ends.
    const names = pool.length ? pool : ROUTABLE;
    const result = await completeText({
      agent: "orchestrator", tier: "sonnet", maxTokens: 1500,
      extraSystem: [ctx, routeTask(names)].filter(Boolean).join("\n\n"),
      messages: [{ role: "user", content: question }],
      format: {
        type: "object",
        properties: {
          plan: { type: "string" },
          coaches: {
            type: "array",
            items: {
              type: "object",
              properties: { agent: { type: "string", enum: names }, brief: { type: "string" } },
              required: ["agent", "brief"],
              additionalProperties: false,
            },
          },
        },
        required: ["plan", "coaches"],
        additionalProperties: false,
      },
    });
    if (result.error) return json(502, { error: result.error });
    let plan = extractJson(result.text) || {};
    const seen = new Set();
    let coaches = (plan.coaches || [])
      .filter((c) => c && names.includes(c.agent) && !seen.has(c.agent) && seen.add(c.agent))
      .slice(0, 4)
      .map((c) => ({ agent: c.agent, brief: str(c.brief, 2000) }));
    if (!coaches.length) {
      coaches = fallbackTeam(question, names);
      plan = { plan: `Ada brought in ${coaches.map((c) => AGENTS[c.agent].persona).join(", ")} for this.` };
    }
    return json(200, { plan: str(plan.plan, 600), coaches });
  },

  async expert(body) {
    const question = str(body.question, 8000);
    if (!question) return json(400, { error: "question is required." });
    const { ctx } = optionalContext(body);
    const extra = expertTask({
      question, brief: str(body.brief, 2000), history: historyText(body.history), ctx, teamNames: str(body.teamNames, 600) || "several coaches",
    });
    const messages = [{ role: "user", content: question }];
    if (body.custom && typeof body.custom === "object") {
      return streamClaude({ tier: "sonnet", system: customSystemBlocks(body.custom, extra), messages, maxTokens: 800 });
    }
    if (!AGENTS[body.agent]) return json(400, { error: "Unknown agent." });
    return streamClaude({ agent: body.agent, extraSystem: extra, messages, maxTokens: 800 });
  },

  async synthesize(body) {
    const question = str(body.question, 8000);
    const answers = Array.isArray(body.answers)
      ? body.answers.slice(0, 6).map((a) => ({ agent: str(a.agent, 80), persona: str(a.persona, 60), text: str(a.text, 6000) })).filter((a) => a.text)
      : [];
    if (!question || !answers.length) return json(400, { error: "question and answers are required." });
    const { ctx } = optionalContext(body);
    return streamClaude({
      agent: "orchestrator", maxTokens: 1300,
      extraSystem: synthTask({ question, answers, history: historyText(body.history), ctx }),
      messages: [{ role: "user", content: "Please combine the team's answers for me." }],
    });
  },

  async generate(body) {
    const track = TRACKS.includes(body.track) ? body.track : "debug";
    const difficulty = Math.max(1, Math.min(3, Number(body.difficulty) || 2));
    const language = ["python", "javascript", "rust"].includes(body.language) ? body.language : "python";
    const avoid = Array.isArray(body.avoid) ? body.avoid.slice(0, 40).map((t) => str(t, 120)) : [];
    return streamClaude({
      agent: "puzzle-setter", maxTokens: 2600,
      extraSystem: generateTask({ track, difficulty, language, focus: str(body.focus, 300), avoid }),
      messages: [{ role: "user", content: `Write me a ${track} challenge.` }],
    });
  },

  async "build-agent"(body) {
    const description = str(body.description, 2000);
    if (!description) return json(400, { error: "Describe the coach you want." });
    return streamClaude({
      agent: "agent-builder", maxTokens: 1600, extraSystem: buildAgentTask(),
      messages: [{ role: "user", content: description }],
    });
  },

  async progress(body) {
    const summary = str(body.summary, 6000);
    if (!summary) return json(400, { error: "summary is required." });
    return streamClaude({
      agent: "progress-analyst", maxTokens: 500, extraSystem: progressTask(),
      messages: [{ role: "user", content: summary }],
    });
  },
};

export default async (req) => {
  const url = new URL(req.url);
  const action = url.pathname.replace(/^\/api\/?/, "").replace(/\/$/, "");

  if (action === "health") {
    return json(200, {
      ok: true,
      keyConfigured: !!process.env.ANTHROPIC_API_KEY,
      passwordRequired: !!process.env.APP_PASSWORD,
      agents: Object.keys(AGENTS).length,
      challenges: BUILD_INFO.challenges,
      builtAt: BUILD_INFO.builtAt,
    });
  }
  if (!routes[action]) return json(404, { error: `Unknown API route: /api/${action}` });
  if (req.method !== "POST") return json(405, { error: "Use POST." });

  const denied = checkPassword(req);
  if (denied) return denied;
  if (!process.env.ANTHROPIC_API_KEY) {
    return json(500, { error: "ANTHROPIC_API_KEY is not set. Add it in Netlify: Site configuration → Environment variables, then redeploy.", code: "no_key" });
  }
  let body;
  try { body = await req.json(); } catch { return json(400, { error: "Request body must be JSON." }); }
  if (!body || typeof body !== "object") return json(400, { error: "Request body must be a JSON object." });
  return routes[action](body);
};

export const config = { path: "/api/*" };
