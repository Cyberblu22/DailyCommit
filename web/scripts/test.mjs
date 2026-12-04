// Tests: build, data safety, and every API route against a mocked Claude API. No API key needed.
//   node scripts/test.mjs
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "./build.mjs";

const WEB = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
let passed = 0;
const test = async (name, fn) => {
  try { await fn(); passed++; console.log(`  ok  ${name}`); }
  catch (err) { console.error(`  FAIL ${name}\n       ${err.stack || err}`); process.exitCode = 1; }
};

console.log("build");
build();
const team = JSON.parse(fs.readFileSync(path.join(WEB, "dist/data/team.json"), "utf8"));
const bank = JSON.parse(fs.readFileSync(path.join(WEB, "dist/data/challenges.json"), "utf8"));

await test("team has 18 agents (including NLTK and spaCy experts) with personas and models", () => {
  assert.equal(team.length, 18);
  assert.ok(team.some((a) => a.name === "nltk-expert") && team.some((a) => a.name === "spacy-expert"));
  for (const a of team) { assert.ok(a.persona && a.title && ["opus", "sonnet", "haiku"].includes(a.model), a.name); }
});
await test("public data contains no system prompts", () => {
  const raw = JSON.stringify(team);
  assert.ok(!raw.includes("## How you work"), "agent instructions leaked to the browser");
});
await test("public challenges contain no answer keys", () => {
  assert.equal(bank.challenges.length, 30);
  for (const c of bank.challenges) { assert.equal(c.key, undefined, c.id); }
  const raw = JSON.stringify(bank);
  assert.ok(!raw.includes("\"solution\"") && !raw.includes("\"rubric\""), "answer key leaked");
});
await test("tracks rotate debug → review → qa → build → audit", () => {
  const order = ["debug", "review", "qa", "build", "audit"];
  bank.challenges.forEach((c, i) => assert.equal(c.track, order[i % 5], c.id));
});

console.log("api (mocked Claude)");
process.env.ANTHROPIC_API_KEY = "mock-key";
delete process.env.APP_PASSWORD;
const { installMockClaude, calls } = await import("./mock-claude.mjs");
installMockClaude();
const { default: api } = await import("../netlify/functions/api.mjs");
const post = (route, body, headers = {}) => api(new Request(`http://localhost/api/${route}`, { method: "POST", headers: { "content-type": "application/json", ...headers }, body: JSON.stringify(body) }));
async function ndjson(res) {
  const lines = (await res.text()).trim().split("\n").map((l) => JSON.parse(l));
  return { lines, text: lines.filter((l) => l.type === "text").map((l) => l.text).join(""), last: lines[lines.length - 1] };
}
const daily = bank.challenges[0];

await test("health reports config", async () => {
  const r = await api(new Request("http://localhost/api/health"));
  const j = await r.json();
  assert.equal(j.ok, true); assert.equal(j.agents, 18); assert.equal(j.challenges, 30);
});
await test("hint streams from the track coach and includes the hidden key in the system prompt only", async () => {
  const r = await post("hint", { challengeId: daily.id, level: 1, attempt: "maybe the list?" });
  const { text, last } = await ndjson(r);
  assert.equal(last.type, "done"); assert.match(text, /Dex, Debugging Coach/);
  const sys = calls.at(-1).system.map((b) => b.text).join("\n");
  assert.match(sys, /Answer key \(CONFIDENTIAL/); assert.match(sys, /has NOT submitted/);
  assert.equal(calls.at(-1).system[0].cache_control.type, "ephemeral", "research pack should be cached");
});
await test("grade streams a SCORE line from Sol on the opus tier", async () => {
  const r = await post("grade", { challengeId: daily.id, attempt: "mutable default", hintsUsed: 1 });
  const { text } = await ndjson(r);
  assert.match(text, /^SCORE: \d+\/100/);
  assert.equal(calls.at(-1).model, "claude-opus-5-5");
  assert.match(calls.at(-1).system.at(-1).text, /maximum score 85/);
});
await test("grade rejects an empty attempt", async () => {
  const r = await post("grade", { challengeId: daily.id, attempt: "  " });
  assert.equal(r.status, 400);
});
await test("walkthrough unlocks teaching mode", async () => {
  await ndjson(await post("walkthrough", { challengeId: daily.id, attempt: "x", grade: "SCORE: 50/100" }));
  assert.match(calls.at(-1).system.at(-1).text, /HAS submitted/);
});
await test("chat with one coach, with today's challenge context", async () => {
  const { last } = await ndjson(await post("chat", { agent: "code-review-mentor", messages: [{ role: "user", content: "hi" }], challengeId: bank.challenges[1].id }));
  assert.equal(last.type, "done");
});
await test("chat rejects unknown agents and bad messages", async () => {
  assert.equal((await post("chat", { agent: "nobody", messages: [{ role: "user", content: "hi" }] })).status, 400);
  assert.equal((await post("chat", { agent: "grader", messages: [] })).status, 400);
});
await test("route: Ada picks a team as JSON", async () => {
  const r = await post("route", { question: "I keep missing edge cases" });
  const j = await r.json();
  assert.equal(r.status, 200); assert.ok(j.plan); assert.deepEqual(j.coaches.map((c) => c.agent), ["qa-test-engineer", "software-engineer-mentor"]);
  assert.equal(calls.at(-1).model, "claude-sonnet-5-5", "routing should use the fast tier");
});
await test("route: asks for a JSON schema and falls back to a team if the reply isn't JSON", async () => {
  const r = await post("route", { question: "MOCK_PROSE I freeze when debugging in interviews" });
  const j = await r.json();
  assert.equal(r.status, 200);
  assert.ok(calls.at(-1).output_config?.format?.type === "json_schema", "routing should request structured output");
  assert.deepEqual(j.coaches.map((c) => c.agent), ["debugging-coach", "career-coach"]);
  assert.match(j.plan, /Dex/);
});
await test("expert + synthesize: the Team Room flow", async () => {
  const a = await ndjson(await post("expert", { agent: "qa-test-engineer", question: "edge cases?", brief: "b", teamNames: "Quinn, Marcus" }));
  const b = await ndjson(await post("expert", { agent: "software-engineer-mentor", question: "edge cases?", teamNames: "Quinn, Marcus" }));
  const s = await ndjson(await post("synthesize", { question: "edge cases?", answers: [{ agent: "qa-test-engineer", persona: "Quinn", text: a.text }, { agent: "software-engineer-mentor", persona: "Marcus", text: b.text }] }));
  assert.match(s.text, /Your next step/);
});
await test("custom coach chat is framed with team rules", async () => {
  await ndjson(await post("chat", { custom: { persona: "Indy", title: "SQL Coach", instructions: "Teach SQL." }, messages: [{ role: "user", content: "hi" }] }));
  const sys = calls.at(-1).system.map((b) => b.text).join("\n");
  assert.match(sys, /You are \*\*Indy\*\*/); assert.match(sys, /Team rules/);
});
await test("generate: Rook returns a parseable challenge", async () => {
  const { text } = await ndjson(await post("generate", { track: "debug", difficulty: 2, language: "python" }));
  const json = JSON.parse(text.match(/```json\s*([\s\S]*?)```/)[1]);
  assert.ok(json.prompt && json.code && json.key.rubric.length);
});
await test("bonus challenge (key sent by the browser) works for hints", async () => {
  const challenge = { track: "qa", title: "t", prompt: "p", code: "c", key: { solution: "s", rubric: ["r"], hints: ["h1", "h2", "h3"], lesson: "l" } };
  const { last } = await ndjson(await post("hint", { challenge, level: 2 }));
  assert.equal(last.type, "done");
  assert.match(calls.at(-1).system.map((b) => b.text).join("\n"), /Quinn|qa-test-engineer/);
});
await test("build-agent: Forge returns a coach design", async () => {
  const { text } = await ndjson(await post("build-agent", { description: "SQL coach" }));
  assert.ok(JSON.parse(text.match(/```json\s*([\s\S]*?)```/)[1]).instructions);
});
await test("progress: Tally on the haiku tier", async () => {
  await ndjson(await post("progress", { summary: "Streak 3" }));
  assert.equal(calls.at(-1).model, "claude-haiku-5-5");
});
await test("password gate", async () => {
  process.env.APP_PASSWORD = "s3cret";
  assert.equal((await post("progress", { summary: "x" })).status, 401);
  assert.equal((await post("progress", { summary: "x" }, { "x-app-password": "s3cret" })).status, 200);
  delete process.env.APP_PASSWORD;
});
await test("missing API key gives a clear error", async () => {
  const k = process.env.ANTHROPIC_API_KEY; delete process.env.ANTHROPIC_API_KEY;
  const r = await post("progress", { summary: "x" });
  assert.equal(r.status, 500); assert.match((await r.json()).error, /ANTHROPIC_API_KEY/);
  process.env.ANTHROPIC_API_KEY = k;
});
await test("API errors stream back as friendly messages", async () => {
  process.env.MOCK_CLAUDE_FAIL = "1";
  const { last } = await ndjson(await post("progress", { summary: "x" }));
  assert.equal(last.type, "error"); assert.match(last.message, /API key was rejected/);
  delete process.env.MOCK_CLAUDE_FAIL;
});
await test("unknown route is a 404", async () => { assert.equal((await post("nope", {})).status, 404); });

console.log("markdown renderer");
const { renderMarkdown } = await import("../src/md.js");
await test("escapes HTML and scripts", () => {
  const out = renderMarkdown("<script>alert(1)</script> **bold** [x](javascript:alert(1))");
  assert.ok(!out.includes("<script>")); assert.ok(out.includes("<strong>bold</strong>")); assert.ok(!out.includes('href="javascript'));
});
await test("renders code fences, lists and tables", () => {
  const out = renderMarkdown("- a\n- b\n\n```py\nx < 1\n```\n\n| a | b |\n|---|---|\n| 1 | 2 |");
  assert.ok(out.includes("<ul>") && out.includes("<pre><code>x &lt; 1") && out.includes("<table>"));
});

console.log(`\n${passed} passed${process.exitCode ? ", some FAILED" : ""}`);
