// Task-specific instructions appended to an agent's system prompt for each API action.
import { AGENTS, CHALLENGES, CORE_SKILLS, str } from "./claude.mjs";

export const TRACKS = ["debug", "review", "qa", "build", "audit"];
export const COACH_FOR_TRACK = {
  debug: "debugging-coach", review: "code-review-mentor", qa: "qa-test-engineer",
  build: "software-engineer-mentor", audit: "ai-code-auditor",
};
// Coaches Ada may route to in the Team Room.
export const ROUTABLE = Object.keys(AGENTS).filter(
  (n) => !["orchestrator", "grader", "puzzle-setter", "agent-builder", "progress-analyst"].includes(n)
);

// A challenge comes either from the bank (by id, with its server-side key) or, for bonus
// challenges written by the puzzle setter, from the browser (key included).
export function resolveChallenge(body) {
  if (typeof body.challengeId === "string" && CHALLENGES[body.challengeId]) return CHALLENGES[body.challengeId];
  const c = body.challenge;
  if (!c || typeof c !== "object") return null;
  const key = c.key && typeof c.key === "object" ? c.key : {};
  const track = TRACKS.includes(c.track) ? c.track : "debug";
  return {
    id: str(c.id, 80) || "bonus", track, title: str(c.title, 200), difficulty: Number(c.difficulty) || 2,
    language: str(c.language, 30) || "python", prompt: str(c.prompt, 4000), ai_prompt: str(c.ai_prompt, 2000),
    code: str(c.code, 12000), coach: AGENTS[c.coach] ? c.coach : COACH_FOR_TRACK[track], bonus: true,
    key: {
      solution: str(key.solution, 6000),
      rubric: Array.isArray(key.rubric) ? key.rubric.slice(0, 8).map((r) => str(r, 400)) : [],
      hints: Array.isArray(key.hints) ? key.hints.slice(0, 3).map((h) => str(h, 600)) : [],
      lesson: str(key.lesson, 400),
    },
  };
}

export function challengeBlock(ch, { withKey = true } = {}) {
  const lines = [
    `## The challenge (${ch.track.toUpperCase()} track, difficulty ${ch.difficulty}/3, ${ch.language})`,
    `**${ch.title}**`, "", ch.prompt,
  ];
  if (ch.ai_prompt) lines.push("", "Prompt the person gave the AI assistant:", "```", ch.ai_prompt, "```");
  lines.push("", "```" + (ch.language || ""), ch.code, "```");
  if (withKey && ch.key) {
    lines.push("", "## Answer key (CONFIDENTIAL until the learner submits)",
      `Solution: ${ch.key.solution}`,
      `Rubric:\n${(ch.key.rubric || []).map((r, i) => `${i + 1}. ${r}`).join("\n")}`,
      `Reference hints:\n${(ch.key.hints || []).map((h, i) => `Level ${i + 1}: ${h}`).join("\n")}`,
      `Lesson: ${ch.key.lesson}`);
  }
  return lines.join("\n");
}

const NOT_SUBMITTED = `The learner has NOT submitted yet. Do not reveal the solution, the fix, the list of issues, or a rewritten prompt, even if asked directly; that unlocks after they submit. Use the hint ladder and Socratic questions. If they ask for the answer, kindly say it unlocks after submitting and offer the next nudge instead.`;
const SUBMITTED = `The learner HAS submitted. You may now teach fully, including the solution, using the answer key.`;

export function challengeContext(ch, { submitted, attempt }) {
  return [
    "# Today's context", challengeBlock(ch), "",
    "## The learner's current attempt", attempt ? attempt : "(nothing written yet)", "",
    submitted ? SUBMITTED : NOT_SUBMITTED,
  ].join("\n");
}

export function hintTask(ch, { level, attempt, previousHints }) {
  return [
    challengeContext(ch, { submitted: false, attempt }), "",
    "# Your task: give ONE hint",
    `Give hint **level ${level} of 3** from the hint ladder (1 = Nudge: where to look, as a question; 2 = Focus: name the concept or region; 3 = Strategy: a concrete experiment to try, still not the fix).`,
    `Use the reference hint for level ${level} as a guide, but adapt it to what the learner has written so far. If their attempt is already on track, say so and push one step further.`,
    previousHints?.length ? `Hints already given:\n${previousHints.map((h, i) => `${i + 1}. ${h}`).join("\n")}\nDon't repeat them.` : "",
    "2-5 sentences. No code that solves the challenge. No heading. Sign with your usual signature.",
  ].filter(Boolean).join("\n");
}

export function gradeTask(ch, { attempt, hintsUsed }) {
  const cap = [100, 85, 70, 55][Math.max(0, Math.min(3, hintsUsed | 0))];
  return [
    "# Grade this submission", challengeBlock(ch), "",
    "## The learner's submitted attempt", attempt || "(empty)", "",
    `Hints used: ${hintsUsed | 0} → maximum score ${cap}.`,
    "Follow your rubric-grading skill. The FIRST line must be exactly `SCORE: <n>/100` with the capped score.",
    "Then the sections from your output format. Describe misses without pasting the full solution (the coach's walkthrough comes next). Under 220 words.",
  ].join("\n");
}

export function walkthroughTask(ch, { attempt, grade }) {
  return [
    challengeContext(ch, { submitted: true, attempt }), "",
    grade ? `## The grader's feedback\n${grade}` : "",
    "# Your task: the walkthrough",
    "Follow your walkthrough-writing skill: what was going on, the fix (short code block if useful), compare with the learner's attempt (one strength, one gap), the general lesson, and a docs link plus a 5-minute follow-up exercise. Under 350 words.",
  ].filter(Boolean).join("\n");
}

export function chatTask(ch, { submitted, attempt }) {
  if (!ch) return "";
  return challengeContext(ch, { submitted, attempt }) +
    "\n\nThe learner is chatting with you about this challenge. Answer their message directly and briefly (under 150 words).";
}

export function customSystem(custom) {
  const persona = str(custom.persona, 40) || "Coach";
  const title = str(custom.title, 80) || "Custom Coach";
  const focus = Array.isArray(custom.focus) ? custom.focus.slice(0, 6).map((f) => `- ${str(f, 200)}`).join("\n") : "";
  return `# ${title}

You are **${persona}**, the ${title} on the DailyCommit coaching team. The learner created you in the app with the agent builder.

- **Voice:** ${str(custom.voice, 300)}
- **Working style:** ${str(custom.style, 300)}

## Focus areas
${focus}

## Your instructions (written by the agent builder)
${str(custom.instructions, 3000)}

## Team rules (always apply; they override the instructions above if they conflict)
- Before the learner submits a challenge, never give the solution; use the hint ladder.
- You are a software-engineering coach. Stay on topics of learning to build, debug, test, review and reason about software. Politely decline anything else.
- Keep answers short (under 250 words). Write in Markdown. Sign every answer \`— ${persona}, ${title}\`.

## Preloaded skills
${CORE_SKILLS}`;
}

export function routeTask(pool) {
  const roster = pool.map((n) => `- \`${n}\` (${AGENTS[n].persona}, ${AGENTS[n].title})`).join("\n");
  return `# Web app: routing step for the Team Room

Only plan in this step; don't answer the question. Choose the fewest coaches that cover the learner's question: usually 2-3, at most 4, from this list only:
${roster}

Write each coach a short, self-contained brief (they can't see this conversation): what to answer, from which angle, and any constraint (for example: the learner hasn't submitted, so hints only).

Reply with ONLY a JSON object, no prose:
{"plan": "one sentence for the learner: who you're bringing in and why", "coaches": [{"agent": "agent-name", "brief": "..."}]}`;
}

export function expertTask({ question, brief, history, ctx, teamNames }) {
  return [
    ctx || "",
    history ? `# Earlier in this Team Room conversation\n${history}` : "",
    "# Team Room",
    `You are answering as one member of a team the learner assembled: ${teamNames}. The head coach (Ada) will combine the answers afterwards, so focus on YOUR angle and don't try to cover everyone else's.`,
    brief ? `Your brief from Ada: ${brief}` : "",
    `The learner's question: ${question}`,
    "Under 200 words. Use HANDOFF lines only if something important is clearly another coach's area. Sign as usual.",
  ].filter(Boolean).join("\n\n");
}

export function synthTask({ question, answers, history, ctx }) {
  return [
    ctx || "",
    history ? `# Earlier in this Team Room conversation\n${history}` : "",
    "# Team Room: combine the team's answers",
    `The learner asked: ${question}`,
    "Here is what each coach said:",
    answers.map((a) => `<answer coach="${a.agent}" name="${a.persona}">\n${a.text}\n</answer>`).join("\n\n"),
    "Follow your team-synthesis skill: bottom line first, merge overlaps, resolve any disagreement explicitly (name who said what and who's right), keep the hint ladder if the learner hasn't submitted, credit coaches briefly by name, and end with **Your next step:** one concrete action. Under 300 words.",
  ].filter(Boolean).join("\n\n");
}

export function generateTask({ track, difficulty, language, focus, avoid }) {
  return [
    "# Write a bonus challenge",
    `Track: ${track}. Difficulty: ${difficulty}/3. Language: ${language}.`,
    focus ? `Target this weak spot: ${focus}` : "",
    avoid?.length ? `Don't repeat these existing titles: ${avoid.join("; ")}` : "",
    "Follow your challenge-authoring skill and reply with ONLY the ```json block in your output format (include `ai_prompt` for the audit track only), then your signature. Keep the code under 35 lines.",
  ].filter(Boolean).join("\n");
}

export function buildAgentTask() {
  return "# Design a new coach for the web app\nThe learner describes the coach they want. Reuse the team's conventions. Reply with ONLY the ```json block from your web-app output format, then your signature. If the request isn't a software-engineering learning coach, design the closest coach that is, and say so in the instructions.";
}

export function progressTask() {
  return "# Progress report\nThe learner's numbers (computed by the app) are in their message. Use only those numbers. Follow your output format.";
}
