// Server-side helpers for the Netlify Function. Never imported by the browser.
// Calls the Claude Messages API with Node's built-in fetch and streams the answer back as NDJSON:
//   {"type":"text","text":"..."} ... {"type":"done","stop_reason":"end_turn","model":"..."}
//   {"type":"error","message":"..."}
import crypto from "node:crypto";
import data from "./generated/server-data.mjs";

export const AGENTS = data.agents;
export const CHALLENGES = data.challenges;
export const BUILD_INFO = data.buildInfo;
export const CORE_SKILLS = data.coreSkills;
const RESEARCH_BLOCK = `# Research pack (docs/)\n\n${data.research}`;

const API_URL = process.env.ANTHROPIC_BASE_URL || "https://api.anthropic.com";
const MODEL_IDS = {
  opus: process.env.MODEL_OPUS || "claude-opus-5-5",
  sonnet: process.env.MODEL_SONNET || "claude-sonnet-5-5",
  haiku: process.env.MODEL_HAIKU || "claude-haiku-5-5",
};
// Low effort keeps answers inside Netlify's streaming time limit; override per tier if you like.
const EFFORT = {
  opus: process.env.EFFORT_OPUS || "low",
  sonnet: process.env.EFFORT_SONNET || "low",
  haiku: process.env.EFFORT_HAIKU || "low",
};

export function modelFor(tier) {
  const t = MODEL_IDS[tier] ? tier : "sonnet";
  return { tier: t, id: MODEL_IDS[t], effort: EFFORT[t] };
}

export function json(status, body) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store" },
  });
}

export function checkPassword(req) {
  const password = process.env.APP_PASSWORD;
  if (!password) return null;
  const given = req.headers.get("x-app-password") || "";
  const hash = (s) => crypto.createHash("sha256").update(s).digest();
  if (!crypto.timingSafeEqual(hash(given), hash(password))) {
    return json(401, { error: "Password required.", code: "password_required" });
  }
  return null;
}

// System prompt: research pack first (identical for every agent, so it caches across calls),
// then the agent's own prompt, skills and knowledge, then the task-specific instructions.
export function systemFor(agentName, extra = "") {
  const blocks = [{ type: "text", text: RESEARCH_BLOCK, cache_control: { type: "ephemeral" } }];
  if (agentName && AGENTS[agentName]) {
    blocks.push({ type: "text", text: AGENTS[agentName].system, cache_control: { type: "ephemeral" } });
  }
  if (extra) blocks.push({ type: "text", text: extra });
  return blocks;
}

const MAX_MESSAGES = 40;
const MAX_CHARS = 30_000;
export function cleanMessages(messages) {
  if (!Array.isArray(messages) || messages.length === 0 || messages.length > MAX_MESSAGES) return null;
  const out = [];
  for (const m of messages) {
    if (!m || (m.role !== "user" && m.role !== "assistant") || typeof m.content !== "string") return null;
    const content = m.content.trim().slice(0, MAX_CHARS);
    if (!content) continue;
    // merge consecutive same-role messages (the API wants alternation)
    if (out.length && out[out.length - 1].role === m.role) out[out.length - 1].content += "\n\n" + content;
    else out.push({ role: m.role, content });
  }
  if (!out.length || out[0].role !== "user" || out[out.length - 1].role !== "user") return null;
  return out;
}

export const str = (v, max = 20_000) => (typeof v === "string" ? v.trim().slice(0, max) : "");

function friendlyError(status, body) {
  const msg = body?.error?.message || (typeof body === "string" ? body : "") || "";
  if (status === 401) return "The Anthropic API key was rejected. Check ANTHROPIC_API_KEY in Netlify (Site configuration → Environment variables), then redeploy.";
  if (status === 403) return "This API key isn't allowed to use that model.";
  if (status === 404) return `Model not found (${msg}). Check the MODEL_* environment variables.`;
  if (status === 429) return "Rate limited by the Claude API. Wait a moment and try again.";
  if (status === 529 || status === 503) return "The Claude API is overloaded right now. Try again in a minute.";
  return `Claude API error ${status}: ${msg || "unknown error"}`;
}

// Open a streaming request. Retries once without output_config if the API rejects the effort setting.
async function openStream(params, signal) {
  const send = (p) => fetch(`${API_URL}/v1/messages`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-api-key": process.env.ANTHROPIC_API_KEY,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({ ...p, stream: true }),
    signal,
  });
  let res = await send(params);
  if (res.status === 400 && params.output_config) {
    const body = await res.json().catch(() => ({}));
    if (/output_config|effort|format|schema/i.test(body?.error?.message || "")) {
      const { output_config, ...rest } = params;
      res = await send(rest);
    } else {
      return { error: friendlyError(400, body) };
    }
  }
  if (!res.ok) {
    const body = await res.json().catch(async () => await res.text().catch(() => ""));
    return { error: friendlyError(res.status, body) };
  }
  return { res };
}

// Parse the Claude server-sent-events stream, calling onText for each text delta.
export async function* sseEvents(body) {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buf = "";
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buf += decoder.decode(value, { stream: true });
    let idx;
    while ((idx = buf.indexOf("\n\n")) !== -1) {
      const chunk = buf.slice(0, idx);
      buf = buf.slice(idx + 2);
      const dataLines = chunk.split("\n").filter((l) => l.startsWith("data:")).map((l) => l.slice(5).trimStart());
      if (!dataLines.length) continue;
      try { yield JSON.parse(dataLines.join("\n")); } catch { /* ignore keep-alives */ }
    }
  }
}

// Stream one Claude call to the browser as NDJSON.
export function streamClaude({ agent, tier, extraSystem = "", messages, maxTokens = 1200, system, startExtra = {} }) {
  const m = modelFor(tier || AGENTS[agent]?.model || "sonnet");
  const params = {
    model: m.id,
    max_tokens: maxTokens,
    system: system || systemFor(agent, extraSystem),
    messages,
    output_config: { effort: m.effort },
  };
  const encoder = new TextEncoder();
  const body = new ReadableStream({
    async start(controller) {
      const send = (obj) => controller.enqueue(encoder.encode(JSON.stringify(obj) + "\n"));
      let stopReason = null;
      let model = m.id;
      try {
        send({ type: "start", agent, persona: AGENTS[agent]?.persona || null, model: m.id, ...startExtra });
        const { res, error } = await openStream(params);
        if (error) { send({ type: "error", message: error }); return; }
        for await (const ev of sseEvents(res.body)) {
          if (ev.type === "content_block_delta" && ev.delta?.type === "text_delta") send({ type: "text", text: ev.delta.text });
          else if (ev.type === "message_start") model = ev.message?.model || model;
          else if (ev.type === "message_delta") stopReason = ev.delta?.stop_reason || stopReason;
          else if (ev.type === "error") { send({ type: "error", message: friendlyError(ev.error?.type === "overloaded_error" ? 529 : 500, { error: ev.error }) }); return; }
        }
        if (stopReason === "refusal") send({ type: "error", message: "The model declined to answer this request." });
        else send({ type: "done", stop_reason: stopReason, model });
      } catch (err) {
        send({ type: "error", message: `Server error: ${err?.message || err}` });
      } finally {
        controller.close();
      }
    },
  });
  return new Response(body, {
    headers: { "content-type": "application/x-ndjson; charset=utf-8", "cache-control": "no-store", "x-accel-buffering": "no" },
  });
}

// Non-streaming helper for short JSON answers (routing). Collects the streamed text.
// `format` is an optional JSON schema: the API then guarantees the reply parses as JSON
// (structured outputs, output_config.format). If the API rejects it, openStream retries without.
export async function completeText({ agent, tier, extraSystem = "", messages, maxTokens = 600, format }) {
  const m = modelFor(tier || AGENTS[agent]?.model || "sonnet");
  const output_config = { effort: m.effort };
  if (format) output_config.format = { type: "json_schema", schema: format };
  const { res, error } = await openStream({
    model: m.id, max_tokens: maxTokens, system: systemFor(agent, extraSystem), messages, output_config,
  });
  if (error) return { error };
  let text = "", stopReason = "";
  for await (const ev of sseEvents(res.body)) {
    if (ev.type === "content_block_delta" && ev.delta?.type === "text_delta") text += ev.delta.text;
    if (ev.type === "message_delta" && ev.delta?.stop_reason) stopReason = ev.delta.stop_reason;
    if (ev.type === "error") return { error: friendlyError(500, { error: ev.error }) };
  }
  return { text, stopReason };
}

// Pull the first JSON object out of model text (handles ```json fences).
export function extractJson(text) {
  const fence = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  const candidate = fence ? fence[1] : text;
  const start = candidate.indexOf("{");
  const end = candidate.lastIndexOf("}");
  if (start === -1 || end <= start) return null;
  try { return JSON.parse(candidate.slice(start, end + 1)); } catch { return null; }
}
