// A fake Claude API for tests and UI work without an API key.
// Replaces global fetch for api.anthropic.com and answers with a realistic server-sent-events stream.
export const calls = [];

function sse(events) {
  const enc = new TextEncoder();
  return new ReadableStream({
    async start(c) {
      for (const e of events) {
        c.enqueue(enc.encode(`event: ${e.type}\ndata: ${JSON.stringify(e)}\n\n`));
        await new Promise((r) => setTimeout(r, 4));
      }
      c.close();
    },
  });
}

function answerFor(body) {
  const sys = body.system.map((b) => b.text).join("\n");
  const sig = (sys.match(/sign every answer `([^`]+)`/i) || [])[1] || "— Coach";
  if (sys.includes("routing step for the Team Room")) {
    const q = JSON.stringify(body.messages);
    if (q.includes("MOCK_PROSE")) return "Sure! I'd bring in a few coaches for this one.";
    return JSON.stringify({ plan: "Bringing in Quinn for test design and Marcus for implementation habits.", coaches: [
      { agent: "qa-test-engineer", brief: "Explain which edge cases the learner keeps missing and a habit to catch them." },
      { agent: "software-engineer-mentor", brief: "Suggest a pre-coding checklist for edge cases." },
    ] });
  }
  if (sys.includes("# Grade this submission")) {
    return `SCORE: 78/100\n**Verdict:** You found the root cause and the fix, but the regression test is missing.\n**What you got right**\n- Named the mutable default argument\n- Explained definition-time evaluation\n**What you missed**\n- A test that calls the function twice\n**Practice focus:** write the regression test\n${sig}`;
  }
  if (sys.includes("# Write a bonus challenge")) {
    return "Here's one.\n```json\n" + JSON.stringify({
      track: "debug", title: "The counter that skips", difficulty: 2, language: "python", minutes: 15,
      prompt: "Find the bug. Give the root cause, line, fix and a regression test.",
      code: "def count_even(nums):\n    n = 0\n    for i in range(1, len(nums)):\n        if nums[i] % 2 == 0:\n            n += 1\n    return n",
      key: { solution: "Loop starts at 1 and skips nums[0]. Use range(len(nums)) or iterate directly.", rubric: ["Finds the start index", "Explains skipping the first element", "Fix", "Test with even first element"], hints: ["Which element is checked first?", "Look at range's start.", "Try [2]."], lesson: "Check loop starts as carefully as loop ends." },
    }, null, 2) + "\n```\n" + sig;
  }
  if (sys.includes("# Design a new coach for the web app")) {
    return "```json\n" + JSON.stringify({
      persona: "Indy", title: "SQL Coach", voice: "Patient and precise.", style: "Starts from the query plan.",
      focus: ["Joins", "Indexes", "Query plans"], starter_questions: ["Why is my query slow?", "LEFT vs INNER join?", "When should I add an index?"],
      instructions: "You are Indy, a SQL coach. Teach joins, indexes and query plans with the hint ladder. Never give a full solution before the learner submits.",
    }, null, 2) + "\n```\n" + sig;
  }
  if (sys.includes("# Your task: give ONE hint")) return `Which inputs have you traced by hand so far? Try calling it twice in a row and compare.\n\n${sig}`;
  if (sys.includes("# Your task: the walkthrough")) return `**What was going on:** the default list is created once.\n\n\`\`\`python\ndef add_to_cart(item, cart=None):\n    if cart is None:\n        cart = []\n\`\`\`\n\n**Lesson:** never use a mutable default.\n\n${sig}`;
  if (sys.includes("# Team Room: combine")) return `**Bottom line:** list edge cases before you code.\n\nQuinn and Marcus agree.\n\n**Your next step:** write five edge cases before tomorrow's challenge.\n\n${sig}`;
  return `Good question. Here's my angle:\n\n- One idea\n- Another idea\n\n${sig}`;
}

export function installMockClaude() {
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (url, opts = {}) => {
    if (!String(url).includes("/v1/messages")) return realFetch(url, opts);
    const body = JSON.parse(opts.body);
    calls.push(body);
    if (process.env.MOCK_CLAUDE_FAIL) {
      return new Response(JSON.stringify({ type: "error", error: { type: "authentication_error", message: "invalid x-api-key" } }), { status: 401 });
    }
    const text = answerFor(body);
    const parts = text.match(/[\s\S]{1,24}/g) || [];
    const events = [
      { type: "message_start", message: { model: body.model, usage: { input_tokens: 10 } } },
      { type: "content_block_start", index: 0, content_block: { type: "text", text: "" } },
      ...parts.map((t) => ({ type: "content_block_delta", index: 0, delta: { type: "text_delta", text: t } })),
      { type: "content_block_stop", index: 0 },
      { type: "message_delta", delta: { stop_reason: "end_turn" }, usage: { output_tokens: 50 } },
      { type: "message_stop" },
    ];
    return new Response(sse(events), { status: 200, headers: { "content-type": "text/event-stream" } });
  };
}
