// DailyCommit front end. No framework, no dependencies.
// Progress lives in localStorage; every agent call goes to /api/* (a Netlify Function holds the API key).
import { renderMarkdown, escapeHtml } from "./md.js";

const TRACKS = {
  debug: { label: "Debug", verb: "Find the bug" },
  review: { label: "Review", verb: "Review the PR" },
  qa: { label: "QA", verb: "Design the tests" },
  build: { label: "Build", verb: "Build it" },
  audit: { label: "Audit", verb: "Audit the AI code" },
};
const HINT_CAPS = [100, 85, 70, 55];
const COLOR_VAR = { purple: "--act", yellow: "--build", red: "--debug", blue: "--review", green: "--qa", orange: "--build", cyan: "--review", gray: "--soft", pink: "--audit" };
const NOT_IN_ROOM = new Set(["orchestrator", "grader", "puzzle-setter", "agent-builder", "progress-analyst"]);
const STORE_KEY = "dailycommit.v1";

// ---------------------------------------------------------------- utilities
const $ = (sel, root = document) => root.querySelector(sel);
function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === "class") el.className = v;
    else if (k === "html") el.innerHTML = v;
    else if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else if (v === true) el.setAttribute(k, "");
    else el.setAttribute(k, v);
  }
  for (const kid of kids.flat()) if (kid != null && kid !== false) el.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
  return el;
}
function toast(msg) {
  const t = h("div", { class: "toast", role: "status" }, msg);
  document.body.append(t);
  setTimeout(() => t.remove(), 3200);
}
const pad = (n) => String(n).padStart(2, "0");
const dateKey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const fromKey = (k) => { const [y, m, d] = k.split("-").map(Number); return new Date(y, m - 1, d); };
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const dayDiff = (a, b) => Math.round((fromKey(dateKey(a)) - fromKey(dateKey(b))) / 86400000);
const uid = () => Math.random().toString(36).slice(2, 10);

// ---------------------------------------------------------------- state
const blankState = () => ({ v: 1, days: {}, bonus: [], rating: 800, custom: [], savedTeams: [], room: { picks: [], auto: true, rounds: [] }, chats: {} });
let S = load();
function load() {
  try { return { ...blankState(), ...(JSON.parse(localStorage.getItem(STORE_KEY)) || {}) }; } catch { return blankState(); }
}
function save() {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(S)); } catch { /* storage full or blocked: keep going in memory */ }
  updateVitals();
}

// ---------------------------------------------------------------- data
let TEAM = [], BANK = null, HEALTH = null, NLP = { available: false };
const agentByName = (n) => TEAM.find((a) => a.name === n);
function challengeForDate(d) {
  const n = BANK.challenges.length;
  const idx = (((dayDiff(d, fromKey(BANK.epoch))) % n) + n) % n;
  return BANK.challenges[idx];
}

// ---------------------------------------------------------------- API (NDJSON streaming)
function password() { try { return localStorage.getItem("dailycommit.pw") || pwMemory; } catch { return pwMemory; } }
// In-page password box (a masked input, unlike window.prompt). Resolves true when the
// learner submits a password, false when they cancel. Shared by concurrent calls
// (the Team Room fires several requests at once), so the box only opens once.
let pwPending = null;
function askPassword(wrong = false) {
  if (pwPending) return pwPending;
  const dlg = document.getElementById("pw-dlg");
  const input = document.getElementById("pw-input");
  const note = document.getElementById("pw-note");
  if (!dlg || typeof dlg.showModal !== "function") return Promise.resolve(false);
  try { localStorage.removeItem("dailycommit.pw"); } catch { /* ignore */ }
  pwMemory = "";
  note.textContent = wrong
    ? "That password didn't match. Check it and try again."
    : "The coaches are password-protected so nobody else spends the API credit. You only need to do this once per browser.";
  note.classList.toggle("pw-note-error", wrong);
  input.value = "";
  pwPending = new Promise((resolve) => {
    const form = document.getElementById("pw-form");
    const cancel = document.getElementById("pw-cancel");
    const finish = (ok) => {
      form.removeEventListener("submit", onSubmit);
      cancel.removeEventListener("click", onCancel);
      dlg.removeEventListener("cancel", onCancel);
      if (dlg.open) dlg.close();
      pwPending = null;
      resolve(ok);
    };
    const onSubmit = (e) => {
      e.preventDefault();
      const pw = input.value;
      if (!pw) return;
      try { localStorage.setItem("dailycommit.pw", pw); } catch { /* ignore */ }
      pwMemory = pw;
      finish(true);
    };
    const onCancel = (e) => { e?.preventDefault?.(); finish(false); };
    form.addEventListener("submit", onSubmit);
    cancel.addEventListener("click", onCancel);
    dlg.addEventListener("cancel", onCancel);
    dlg.showModal();
    input.focus();
  });
  return pwPending;
}
let pwMemory = "";
async function api(path, body, { onText, onStart } = {}, tries = 0) {
  let res;
  try {
    res = await fetch(`/api/${path}`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-app-password": password() },
      body: JSON.stringify(body),
    });
  } catch {
    throw new Error("Couldn't reach the server. Check your connection and try again.");
  }
  if (res.status === 401) {
    const data = await res.json().catch(() => ({}));
    if (data.code === "password_required") {
      // First 401 with a saved password means it's wrong; with none, it was never entered.
      if (tries < 3 && (await askPassword(tries > 0 || !!password()))) return api(path, body, { onText, onStart }, tries + 1);
      throw new Error("Password required. Send your question again to enter it.");
    }
    // A non-JSON 401 comes from Netlify's private-site lock, not from this app.
    throw new Error("Netlify's private-site access for this browser expired. Reload the page, then try again.");
  }
  const type = res.headers.get("content-type") || "";
  if (!type.includes("ndjson")) {
    const data = await res.json().catch(() => ({ error: `Server error ${res.status}` }));
    if (!res.ok) throw new Error(data.error || `Server error ${res.status}`);
    return data;
  }
  const reader = res.body.getReader();
  const dec = new TextDecoder();
  let buf = "", text = "", meta = {};
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    let i;
    while ((i = buf.indexOf("\n")) !== -1) {
      const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
      if (!line) continue;
      let ev; try { ev = JSON.parse(line); } catch { continue; }
      if (ev.type === "start") { meta = ev; onStart?.(ev); }
      else if (ev.type === "text") { text += ev.text; onText?.(text); }
      else if (ev.type === "error") throw new Error(ev.message);
      else if (ev.type === "done") meta = { ...meta, ...ev };
    }
  }
  return { text, meta };
}

// Render a streaming answer into an element, with a blinking cursor while it streams.
async function streamInto(el, path, body) {
  el.classList.add("md", "cursor");
  el.innerHTML = "<p class='muted'>Thinking…</p>";
  try {
    const { text } = await api(path, body, { onText: (t) => { el.innerHTML = renderMarkdown(t); } });
    el.classList.remove("cursor");
    return text;
  } catch (err) {
    el.classList.remove("cursor");
    el.innerHTML = `<p><strong>Couldn't get an answer.</strong> ${escapeHtml(err.message)}</p>`;
    el.closest(".msg")?.classList.add("err");
    throw err;
  }
}

// ---------------------------------------------------------------- shared pieces
function trackChip(track) { return h("span", { class: `track ${track}` }, TRACKS[track]?.label || track); }
function pips(n) { return h("span", { class: "pips", title: `Difficulty ${n} of 3`, "aria-label": `Difficulty ${n} of 3` }, [1, 2, 3].map((i) => h("i", { class: i <= n ? "on" : "" }))); }
function avatar(agent) {
  const c = COLOR_VAR[agent.color] || "--act";
  return h("span", { class: "avatar", style: `--c: var(${c})`, "aria-hidden": "true" }, (agent.persona || "?")[0]);
}
function codeBlock(code, lang) {
  const pre = h("pre", { class: "code", "aria-label": `${lang || "code"} listing` });
  for (const line of String(code).split("\n")) pre.append(h("span", { class: "ln" }, line || " "));
  return pre;
}
function coachMsg(agent, extraClass = "") {
  const body = h("div");
  const msg = h("div", { class: `msg ${extraClass}` },
    h("div", { class: "who" }, agent ? avatar(agent) : null, h("span", {}, agent ? `${agent.persona} · ${agent.title}` : "Coach")),
    body);
  return { msg, body };
}
function meMsg(text) { return h("div", { class: "msg me" }, h("div", { class: "who" }, "You"), h("div", { class: "md", html: renderMarkdown(text) })); }
function allCoaches() {
  return [...TEAM, ...S.custom.map((c) => ({ ...c, name: `custom:${c.id}`, model: "sonnet", color: "pink", custom: true }))];
}
function coachRequest(agent) {
  if (!agent.custom) return { agent: agent.name };
  const { persona, title, voice, style, focus, instructions } = agent;
  return { custom: { persona, title, voice, style, focus, instructions } };
}

// ---------------------------------------------------------------- NLP: NLTK in the browser (Pyodide)
const nltk = { worker: null, ready: null, pending: new Map(), seq: 0, status: "idle", versions: null, listeners: new Set() };
function nltkStart() {
  if (nltk.ready) return nltk.ready;
  nltk.status = "loading";
  nltk.ready = new Promise((resolve, reject) => {
    let w;
    try { w = new Worker("./nltk-worker.mjs", { type: "module" }); } catch (e) { reject(e); return; }
    nltk.worker = w;
    w.onmessage = (ev) => {
      const m = ev.data || {};
      if (m.type === "progress") nltk.listeners.forEach((f) => f(m.message));
      else if (m.type === "ready") { nltk.status = "ready"; nltk.versions = m.versions; resolve(); }
      else if (m.type === "init-error") { nltk.status = "error"; reject(new Error(m.error)); }
      else if (m.id && nltk.pending.has(m.id)) { const p = nltk.pending.get(m.id); nltk.pending.delete(m.id); m.ok ? p.resolve(m) : p.reject(new Error(m.error)); }
    };
    w.onerror = (e) => { nltk.status = "error"; reject(new Error(e.message || "The NLTK worker failed to start.")); };
  });
  nltk.ready.catch(() => { nltk.ready = null; });
  return nltk.ready;
}
async function nltkAnalyze(text, track, onProgress) {
  if (onProgress) nltk.listeners.add(onProgress);
  try {
    await nltkStart();
    const id = ++nltk.seq;
    return await new Promise((resolve, reject) => { nltk.pending.set(id, { resolve, reject }); nltk.worker.postMessage({ id, type: "analyze", text, track }); });
  } finally { if (onProgress) nltk.listeners.delete(onProgress); }
}
function libTag(lib, where) { return h("span", { class: `lib ${lib}` }, lib === "nltk" ? "NLTK" : "spaCy", where ? h("span", {}, where) : null); }

function writingReport(data, ms) {
  const tones = data.units.length ? h("ul", { class: "tones" }, data.units.map((u) => h("li", { class: `tone ${u.tone}` },
    h("span", { class: "tone-tag", title: `VADER compound ${u.compound}` }, u.tone), h("span", {}, u.text),
    u.has_reason ? h("span", { class: "chip-mini", title: "Explains why (because/so/which…)" }, "why ✓") : null))) : null;
  return h("div", { class: "nlp-report stack" },
    h("ul", { class: "tips" }, data.tips.map((t) => h("li", {}, t))),
    h("div", { class: "nlp-stats" },
      h("span", {}, h("b", {}, data.n_words), " words"),
      h("span", {}, h("b", {}, data.n_units), data.track === "review" ? " comments" : " sentences"),
      h("span", {}, h("b", {}, `${Math.round(data.reasons.ratio * 100)}%`), " explain why"),
      h("span", {}, h("b", {}, data.hedges.count), " hedges"),
      data.track === "review" ? h("span", {}, h("b", {}, Object.values(data.severity).reduce((a, b) => a + b, 0)), " severity labels") : null),
    tones ? h("details", { open: data.track === "review" || null }, h("summary", {}, "Tone of each ", data.track === "review" ? "comment" : "sentence", " (VADER)"), tones) : null,
    data.top_words.length ? h("p", { class: "muted small", style: "margin:0" }, "Top words (FreqDist, stopwords removed): ", data.top_words.map(([w, c]) => `${w} ${c}`).join(" · ")) : null,
    h("p", { class: "muted small", style: "margin:0" }, `Analyzed in ${ms} ms in your browser${nltk.versions ? ` · NLTK ${nltk.versions.nltk} on Pyodide ${nltk.versions.pyodide}` : ""}. Nothing was sent to a server.`));
}

function writingCheck(getText, track, compact = false) {
  const out = h("div", { "aria-live": "polite" });
  const btn = h("button", { class: "btn", type: "button" }, "Check my writing");
  btn.addEventListener("click", async () => {
    const text = getText();
    if (!text.trim()) { toast("Write something first."); return; }
    btn.disabled = true;
    const status = h("p", { class: "muted small" }, nltk.status === "ready" ? "Analyzing…" : "Starting NLTK in your browser…");
    out.replaceChildren(status);
    try {
      const res = await nltkAnalyze(text, track, (msg) => { status.textContent = msg; });
      out.replaceChildren(writingReport(res.data, res.ms));
    } catch (err) {
      out.replaceChildren(h("p", { class: "msg err" }, `The writing check couldn't run: ${err.message}`));
    }
    btn.disabled = false;
  });
  return h("section", { class: "nlp-box", "aria-label": "Writing check with NLTK" },
    h("div", { class: "row" }, libTag("nltk", "in your browser"), h("strong", {}, "Writing check"), h("span", { class: "spacer" }), btn),
    compact ? null : h("p", { class: "muted small", style: "margin:4px 0 0" }, track === "review"
      ? "Tone of each comment, severity labels, and whether you explain why. Runs locally and doesn't use a hint."
      : "Hedging, whether you explain why, and your key terms. Runs locally and doesn't use a hint."),
    out);
}

function spacyPanel(chId) {
  const t = NLP.available && NLP.challenges?.[chId];
  if (!t || (!t.tasks.length && !t.tools.length)) return null;
  return h("section", { class: "nlp-box", "aria-label": "Prompt read by spaCy" },
    h("div", { class: "row" }, libTag("spacy", "at build time"), h("strong", {}, "What the prompt asks for")),
    t.tasks.length ? h("ul", { class: "tasks" }, t.tasks.map((x) => { const [v, o] = x.split(" → "); return h("li", {}, h("b", {}, v), " ", o); })) : null,
    t.tools.length ? h("div", { class: "row small" }, h("span", { class: "muted" }, "Tools mentioned:"), t.tools.map((x) => h("span", { class: "chip-mini" }, x))) : null,
    h("p", { class: "muted small", style: "margin:4px 0 0" }, "Verb → object pairs from spaCy's dependency parse; tools from a custom EntityRuler."));
}

// ---------------------------------------------------------------- workbench (daily + bonus)
// rec: the saved attempt record; ch: the challenge (public fields, plus key for bonus); persist(): save.
function workbench(ch, rec, { isDaily, persist }) {
  const coach = agentByName(ch.coach) || TEAM[0];
  const ref = isDaily ? { challengeId: ch.id } : { challenge: ch };
  const root = h("div", { class: "stack" });

  const attempt = h("textarea", {
    id: "attempt", class: ch.track === "build" ? "code-input" : "",
    placeholder: placeholderFor(ch.track), rows: 12, "aria-describedby": "attempt-help",
    disabled: rec.submitted || null,
  });
  attempt.value = rec.attempt || "";
  attempt.addEventListener("input", () => { rec.attempt = attempt.value; persist(); });

  const ladder = h("div", { class: "ladder", "aria-label": "Maximum score as hints are used" },
    HINT_CAPS.map((cap, i) => h("div", { class: i < rec.hintsUsed ? "spent" : i === rec.hintsUsed ? "now" : "" }, h("b", {}, cap), i === 0 ? "no hints" : `${i} hint${i > 1 ? "s" : ""}`)));

  const thread = h("div", { class: "thread", "aria-live": "polite" });
  for (const m of rec.thread || []) {
    if (m.role === "me") thread.append(meMsg(m.text));
    else { const { msg, body } = coachMsg(coach, m.kind === "hint" ? "hint" : ""); body.className = "md"; body.innerHTML = renderMarkdown(m.text); thread.append(msg); }
  }

  const hintBtn = h("button", { class: "btn", type: "button", disabled: rec.submitted || rec.hintsUsed >= 3 || null }, rec.hintsUsed >= 3 ? "No hints left" : `Hint ${rec.hintsUsed + 1} of 3`);
  const submitBtn = h("button", { class: "btn primary", type: "button", disabled: rec.submitted || null }, rec.submitted ? "Submitted" : "Submit for grading");
  const ask = h("input", { type: "text", placeholder: rec.submitted ? `Ask ${coach.persona} anything about this challenge` : `Ask ${coach.persona} a question (hints only until you submit)`, "aria-label": `Message ${coach.persona}` });
  const askBtn = h("button", { class: "btn", type: "button" }, "Ask");
  const resultBox = h("div");

  hintBtn.addEventListener("click", async () => {
    if (rec.hintsUsed >= 3 || rec.submitted) return;
    hintBtn.disabled = true;
    const level = rec.hintsUsed + 1;
    const { msg, body } = coachMsg(coach, "hint");
    thread.append(msg);
    try {
      const text = await streamInto(body, "hint", { ...ref, level, attempt: attempt.value, previousHints: (rec.thread || []).filter((m) => m.kind === "hint").map((m) => m.text) });
      rec.hintsUsed = level;
      (rec.thread ||= []).push({ role: "coach", kind: "hint", text });
      persist();
      rerender();
    } catch { hintBtn.disabled = false; }
  });

  async function sendChat() {
    const text = ask.value.trim();
    if (!text) return;
    ask.value = ""; askBtn.disabled = true;
    (rec.thread ||= []).push({ role: "me", text });
    thread.append(meMsg(text));
    const { msg, body } = coachMsg(coach);
    thread.append(msg);
    const messages = rec.thread.filter((m) => m.kind !== "hint").map((m) => ({ role: m.role === "me" ? "user" : "assistant", content: m.text }));
    try {
      const answer = await streamInto(body, "chat", { agent: coach.name, ...ref, messages, submitted: !!rec.submitted, attempt: attempt.value });
      rec.thread.push({ role: "coach", text: answer });
      persist();
    } catch { rec.thread.pop(); persist(); }
    askBtn.disabled = false;
  }
  askBtn.addEventListener("click", sendChat);
  ask.addEventListener("keydown", (e) => { if (e.key === "Enter") sendChat(); });

  submitBtn.addEventListener("click", async () => {
    if (!attempt.value.trim()) { toast("Write your attempt first. Even a partial answer counts toward your streak."); attempt.focus(); return; }
    if (!confirm("Submit for grading? Your answer locks and the walkthrough unlocks.")) return;
    submitBtn.disabled = true; hintBtn.disabled = true; attempt.disabled = true;
    rec.attempt = attempt.value;
    resultBox.replaceChildren(gradeCard(rec));
    const body = $(".grade-body", resultBox);
    try {
      let concepts = [];
      body.classList.add("md", "cursor");
      const { text } = await api("grade", { ...ref, attempt: rec.attempt, hintsUsed: rec.hintsUsed }, {
        onStart: (ev) => { concepts = ev.concepts || []; },
        onText: (t) => { body.innerHTML = renderMarkdown(t); },
      }).catch((err) => { body.classList.remove("cursor"); body.innerHTML = `<p><strong>Couldn't get a grade.</strong> ${escapeHtml(err.message)}</p>`; throw err; });
      body.classList.remove("cursor");
      rec.concepts = concepts;
      const m = text.match(/SCORE:\s*(\d{1,3})/i);
      const cap = HINT_CAPS[rec.hintsUsed] ?? 55;
      rec.score = m ? Math.min(cap, Math.max(0, Number(m[1]))) : null;
      rec.grade = text.replace(/^.*SCORE:.*\n?/i, "").trim();
      rec.focus = ((text.match(/\*\*Practice focus:\*\*\s*(.+)/i) || [])[1] || "").replace(/[*_`]/g, "").trim();
      rec.submitted = true;
      rec.submittedAt = new Date().toISOString();
      if (isDaily && rec.score != null) {
        const diff = ch.difficulty || 1;
        S.rating = Math.max(100, S.rating + Math.round(((rec.score - 60) / 4) * (1 + (diff - 1) * 0.25)));
        rec.ratingAfter = S.rating;
      }
      persist();
      route();
      setTimeout(() => $(".score-num", document)?.scrollIntoView({ behavior: "smooth", block: "center" }), 50);
    } catch {
      submitBtn.disabled = false; hintBtn.disabled = rec.hintsUsed >= 3; attempt.disabled = false;
    }
  });

  function gradeCard(r) {
    const scoreEl = h("div", { class: `score-num ${r.score != null ? "pop" : ""}` }, r.score != null ? String(r.score) : "…", h("small", {}, " / 100"));
    const band = h("div", { class: "score-band" }, scoreEl,
      h("div", {}, h("div", { class: "muted small" }, "Graded by Sol, Assessment Judge"),
        r.focus ? h("div", {}, h("strong", {}, "Practice focus: "), r.focus) : null,
        isDaily && r.ratingAfter ? h("div", { class: "muted small" }, `Rating now ${r.ratingAfter}`) : null));
    const concepts = r.concepts?.length ? h("div", { class: "row small concepts" }, libTag("spacy"), h("span", { class: "muted" }, "Concepts in this challenge:"), r.concepts.map((c) => h("span", { class: "chip-mini" }, c))) : null;
    const body = h("div", { class: "body grade-body md", html: r.grade ? renderMarkdown(r.grade) : "" });
    return h("section", { class: "result", "aria-label": "Your grade" }, band, concepts, body);
  }

  if (rec.submitted) {
    resultBox.append(gradeCard(rec));
    const wt = h("div", { class: "result" }, h("div", { class: "score-band" }, avatar(coach), h("div", {}, h("strong", {}, "Walkthrough"), h("div", { class: "muted small" }, `${coach.persona}, ${coach.title}`))));
    const wtBody = h("div", { class: "body md" });
    wt.append(wtBody);
    if (rec.walkthrough) { wtBody.innerHTML = renderMarkdown(rec.walkthrough); }
    else {
      const btn = h("button", { class: "btn primary", type: "button" }, "Show walkthrough");
      btn.addEventListener("click", async () => {
        btn.remove();
        try {
          rec.walkthrough = await streamInto(wtBody, "walkthrough", { ...ref, attempt: rec.attempt, grade: rec.grade });
          persist();
        } catch { wtBody.append(btn); }
      });
      wtBody.append(h("p", { class: "muted" }, `${coach.persona} explains the cause, the fix and the lesson, and compares it with your answer.`), btn);
    }
    resultBox.append(wt);
  }

  root.append(
    h("div", {},
      h("label", { class: "field", for: "attempt" }, "Your answer"),
      h("p", { id: "attempt-help", class: "muted small", style: "margin:0 0 8px" }, deliverableFor(ch.track)),
      attempt),
    rec.submitted ? null : writingCheck(() => attempt.value, ch.track),
    h("div", {}, h("div", { class: "row small muted", style: "justify-content:space-between" }, h("span", {}, "Maximum score"), h("span", {}, rec.submitted ? "Locked" : `${3 - rec.hintsUsed} hint${3 - rec.hintsUsed === 1 ? "" : "s"} left`)), ladder),
    h("div", { class: "row" }, hintBtn, h("span", { class: "spacer" }), submitBtn),
    resultBox,
    h("div", { class: "stack" }, h("h3", {}, `Talk to ${coach.persona}`), thread, h("div", { class: "row" }, h("div", { class: "spacer" }, ask), askBtn)),
  );

  function rerender() { const fresh = workbench(ch, rec, { isDaily, persist }); root.replaceWith(fresh); }
  return root;
}

function placeholderFor(track) {
  return {
    debug: "Root cause: …\nWhere: line …\nInput that triggers it: …\nFix: …\nRegression test: …",
    review: "blocking: … — why — direction\nshould: …\nnit: …\npraise: …\n\nVerdict: approve / request changes",
    qa: "Partitions:\n- input → expected (why)\nBoundaries:\n- …\nInvalid input:\n- …\nSpec questions:\n- …",
    build: "# Requirement in my words, edge cases first\n\ndef solution(...):\n    ...\n\n# Complexity:\n# Tests:",
    audit: "Issues (most severe first), each tied to a line and to the prompt:\n1. …\nHallucinated / unverified APIs: …\nPrompt problems vs model problems: …\n\nRewritten prompt:\n…",
  }[track] || "";
}
function deliverableFor(track) {
  return {
    debug: "Root cause, the line, the input that triggers it, the fix, and a regression test.",
    review: "Severity-labelled comments (blocking, should, nit, question, praise), most important first, and a verdict.",
    qa: "Test cases grouped by technique, each with input, expected result and why, plus questions about the spec.",
    build: "Code or pseudocode, the edge cases you handled, complexity, and two or three tests.",
    audit: "Ranked issues tied to lines and to the prompt, hallucinated APIs named, prompt vs model blame, and a rewritten prompt.",
  }[track];
}

function challengeCard(ch) {
  const coach = agentByName(ch.coach);
  return h("article", { class: "sheet challenge", "aria-label": "Challenge" },
    h("div", { class: "meta" }, trackChip(ch.track), pips(ch.difficulty || 1), h("span", {}, ch.language), h("span", {}, `about ${ch.minutes || 20} min`),
      coach ? h("span", {}, `Coach: ${coach.persona}`) : null),
    h("h2", {}, ch.title),
    h("div", { class: "prompt-text md", html: renderMarkdown(ch.prompt) }),
    ch.ai_prompt ? h("div", { class: "ai-prompt" }, h("span", {}, "The prompt someone gave the AI"), ch.ai_prompt) : null,
    codeBlock(ch.code, ch.language),
    spacyPanel(ch.id));
}

// ---------------------------------------------------------------- views
function viewToday() {
  const today = new Date();
  const key = dateKey(today);
  const ch = challengeForDate(today);
  let rec = S.days[key];
  if (!rec || rec.challengeId !== ch.id) rec = S.days[key] = { challengeId: ch.id, track: ch.track, difficulty: ch.difficulty, title: ch.title, attempt: "", hintsUsed: 0, thread: [], submitted: false };

  // the week strip: what's coming, and how the last days went
  const strip = h("div", { class: "week", "aria-label": "This week's challenges" });
  for (let i = -3; i <= 3; i++) {
    const d = addDays(today, i);
    const c = challengeForDate(d);
    const r = S.days[dateKey(d)];
    strip.append(h("div", { class: `day ${i === 0 ? "today" : ""} ${r?.submitted ? "done" : ""}`, style: `--c: var(--${c.track})`, title: i <= 0 ? c.title : `${TRACKS[c.track].label} day` },
      r?.submitted && r.score != null ? h("span", { class: "score" }, r.score) : null,
      h("b", {}, i === 0 ? "Today" : d.toLocaleDateString(undefined, { weekday: "short" })),
      TRACKS[c.track].label,
      h("div", { class: "bar-t" })));
  }

  const greet = rec.submitted ? "Done for today. Your streak is safe." : `${TRACKS[ch.track].verb}. One challenge, about ${ch.minutes || 20} minutes.`;
  return h("div", {},
    healthBanner(),
    h("h1", {}, today.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" })),
    h("p", { class: "lede" }, greet),
    strip,
    h("div", { class: "split" }, challengeCard(ch), h("div", { class: "sheet" }, workbench(ch, rec, { isDaily: true, persist: save }))));
}

function viewBonus() {
  const wrap = h("div", { class: "stack" });
  const weak = weakestTrack();
  const trackSel = h("select", { id: "b-track" }, Object.entries(TRACKS).map(([k, v]) => h("option", { value: k, selected: weak?.track === k || null }, v.label)));
  const diffSel = h("select", { id: "b-diff" }, [1, 2, 3].map((n) => h("option", { value: n, selected: n === 2 || null }, ["Warm-up", "Standard", "Hard"][n - 1])));
  const langSel = h("select", { id: "b-lang" }, ["python", "javascript", "rust"].map((l) => h("option", { value: l }, l[0].toUpperCase() + l.slice(1))));
  const focus = h("input", { type: "text", id: "b-focus", placeholder: "Optional: a skill to target, e.g. boundary cases, async/await, prompt rewriting", value: weak?.focus || "" });
  const genBtn = h("button", { class: "btn primary", type: "button" }, "Write me a challenge");
  const out = h("div");

  genBtn.addEventListener("click", async () => {
    genBtn.disabled = true;
    const rook = agentByName("puzzle-setter");
    const { msg, body } = coachMsg(rook);
    out.replaceChildren(msg);
    try {
      const text = await streamInto(body, "generate", {
        track: trackSel.value, difficulty: Number(diffSel.value), language: langSel.value, focus: focus.value,
        avoid: [...BANK.challenges.map((c) => c.title), ...S.bonus.map((b) => b.challenge.title)],
      });
      const ch = parseChallenge(text, trackSel.value, langSel.value);
      if (!ch) throw new Error("Rook's challenge didn't come back in a format the app can read. Try again.");
      S.bonus.unshift({ id: uid(), createdAt: new Date().toISOString(), challenge: ch, rec: { attempt: "", hintsUsed: 0, thread: [], submitted: false } });
      S.bonus = S.bonus.slice(0, 30);
      save();
      route();
    } catch (err) {
      body.innerHTML = `<p><strong>That didn't work.</strong> ${escapeHtml(err.message)}</p>`;
      genBtn.disabled = false;
    }
  });

  wrap.append(
    ...[healthBanner()].filter(Boolean),
    h("h1", {}, "Bonus challenges"),
    h("p", { class: "lede" }, "Extra practice written on demand by Rook, the challenge designer. Bonus challenges don't affect your streak or rating."),
    h("div", { class: "sheet stack" },
      h("div", { class: "row" },
        h("div", { style: "flex:1;min-width:140px" }, h("label", { class: "field", for: "b-track" }, "Track"), trackSel),
        h("div", { style: "flex:1;min-width:140px" }, h("label", { class: "field", for: "b-diff" }, "Difficulty"), diffSel),
        h("div", { style: "flex:1;min-width:140px" }, h("label", { class: "field", for: "b-lang" }, "Language"), langSel)),
      h("div", {}, h("label", { class: "field", for: "b-focus" }, "Focus"), focus,
        weak ? h("p", { class: "muted small", style: "margin:6px 0 0" }, `Pre-filled from your weakest track so far: ${TRACKS[weak.track].label} (average ${weak.avg}).`) : null),
      h("div", { class: "row" }, genBtn)),
    out);

  const current = S.bonus[0];
  if (current) {
    wrap.append(h("h2", { style: "margin-top:28px" }, "Your latest bonus challenge"),
      h("div", { class: "split" }, challengeCard(current.challenge), h("div", { class: "sheet" }, workbench(current.challenge, current.rec, { isDaily: false, persist: save }))));
  }
  if (S.bonus.length > 1) {
    wrap.append(h("h3", { style: "margin-top:24px" }, "Earlier bonus challenges"),
      h("div", { class: "stack" }, S.bonus.slice(1).map((b, i) => h("div", { class: "row sheet" }, trackChip(b.challenge.track), h("span", { class: "spacer" }, b.challenge.title),
        h("span", { class: "muted small" }, b.rec.submitted ? `Score ${b.rec.score ?? "–"}` : "Not submitted"),
        h("button", { class: "btn quiet", type: "button", onclick: () => { const [item] = S.bonus.splice(i + 1, 1); S.bonus.unshift(item); save(); route(); } }, "Open")))));
  }
  return wrap;
}

function parseChallenge(text, track, language) {
  const fence = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  const raw = fence ? fence[1] : text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1);
  let c; try { c = JSON.parse(raw); } catch { return null; }
  if (!c || !c.prompt || !c.code) return null;
  const t = TRACKS[c.track] ? c.track : track;
  return {
    id: `bonus-${uid()}`, track: t, title: c.title || "Bonus challenge", difficulty: Number(c.difficulty) || 2,
    language: c.language || language, minutes: Number(c.minutes) || 20, prompt: c.prompt, ai_prompt: c.ai_prompt || "",
    code: c.code, coach: { debug: "debugging-coach", review: "code-review-mentor", qa: "qa-test-engineer", build: "software-engineer-mentor", audit: "ai-code-auditor" }[t],
    key: c.key || {},
  };
}

// ---------------------------------------------------------------- team
function viewTeam() {
  const wrap = h("div", { class: "stack" });
  wrap.append(...[healthBanner()].filter(Boolean), h("h1", {}, "Your coaching team"),
    h("p", { class: "lede" }, "Ask several coaches at once in the Team Room, talk to one coach, or create a new coach of your own."),
    teamRoom(), rosterSection(), createCoachSection());
  return wrap;
}

function teamRoom() {
  const room = S.room;
  const sec = h("section", { class: "sheet stack", "aria-labelledby": "room-h" });
  const coaches = allCoaches().filter((a) => !NOT_IN_ROOM.has(a.name));
  const picksBox = h("div", { class: "room-picks", role: "group", "aria-label": "Coaches in the room" });
  const autoBox = h("input", { type: "checkbox", id: "room-auto", checked: room.auto || null });
  const todayBox = h("input", { type: "checkbox", id: "room-today", checked: room.today || null });
  const q = h("textarea", { id: "room-q", rows: 3, placeholder: "e.g. I keep missing edge cases in QA and Build. What should I change this week?" });
  const askBtn = h("button", { class: "btn primary", type: "button" }, room.rounds.length ? "Ask a follow-up" : "Ask the team");
  const rounds = h("div", { class: "stack" });

  function drawPicks() {
    picksBox.replaceChildren(...coaches.map((a) => {
      const on = room.picks.includes(a.name);
      return h("button", { class: "pick", type: "button", "aria-pressed": on ? "true" : "false", disabled: room.auto || null, onclick: () => {
        room.picks = on ? room.picks.filter((n) => n !== a.name) : [...room.picks, a.name].slice(-5);
        save(); drawPicks();
      } }, avatar(a), h("span", {}, a.persona), h("span", { class: "muted" }, a.title.replace(/ \(.+\)$/, "")));
    }));
  }
  autoBox.addEventListener("change", () => { room.auto = autoBox.checked; save(); drawPicks(); });
  todayBox.addEventListener("change", () => { room.today = todayBox.checked; save(); });

  const saved = h("div", { class: "saved-teams" });
  function drawSaved() {
    saved.replaceChildren(
      ...S.savedTeams.map((t, i) => h("span", { class: "row", style: "gap:2px" },
        h("button", { class: "btn", type: "button", title: t.picks.map((n) => allCoaches().find((a) => a.name === n)?.persona).filter(Boolean).join(", "), onclick: () => { room.picks = [...t.picks]; room.auto = false; autoBox.checked = false; save(); drawPicks(); toast(`Loaded ${t.name}`); } }, t.name),
        h("button", { class: "btn quiet", type: "button", "aria-label": `Delete saved team ${t.name}`, onclick: () => { S.savedTeams.splice(i, 1); save(); drawSaved(); } }, "×"))),
      h("button", { class: "btn quiet", type: "button", onclick: () => {
        if (room.auto || !room.picks.length) { toast("Turn off 'Let Ada pick' and choose coaches first."); return; }
        const name = prompt("Name this team (e.g. Interview prep):");
        if (!name) return;
        S.savedTeams.push({ name: name.slice(0, 40), picks: [...room.picks] }); save(); drawSaved();
      } }, "Save this team"));
  }

  function drawRounds() {
    rounds.replaceChildren(...room.rounds.map((r) => roundEl(r)));
  }
  function roundEl(r) {
    const el = h("div", { class: "round" }, h("p", { class: "round-q" }, r.question), r.plan ? h("p", { class: "muted small" }, `Ada: ${r.plan}`) : null);
    const grid = h("div", { class: "answers" });
    for (const a of r.answers || []) {
      const agent = allCoaches().find((x) => x.name === a.agent) || { persona: a.persona, title: "" };
      const { msg, body } = coachMsg(agent); body.className = "md"; body.innerHTML = renderMarkdown(a.text || ""); grid.append(msg);
    }
    el.append(grid);
    if (r.synthesis) el.append(h("div", { class: "synth" }, h("div", { class: "who row small muted", style: "margin-bottom:6px" }, avatar(agentByName("orchestrator")), "Ada, Head Coach: the team's answer"), h("div", { class: "md", html: renderMarkdown(r.synthesis) })));
    return el;
  }

  askBtn.addEventListener("click", async () => {
    const question = q.value.trim();
    if (!question) { q.focus(); return; }
    if (!room.auto && !room.picks.length) { toast("Pick at least one coach, or tick 'Let Ada pick'."); return; }
    askBtn.disabled = true;
    const ctx = {};
    if (room.today) {
      const ch = challengeForDate(new Date());
      const rec = S.days[dateKey()] || {};
      Object.assign(ctx, { challengeId: ch.id, submitted: !!rec.submitted, attempt: rec.attempt || "" });
    }
    const history = room.rounds.filter((r) => r.synthesis).map((r) => ({ question: r.question, answer: r.synthesis }));
    const round = { question, answers: [], plan: "" };
    const el = h("div", { class: "round" }, h("p", { class: "round-q" }, question));
    const planEl = h("p", { class: "muted small" }, room.auto ? "Ada is choosing the coaches…" : "");
    const grid = h("div", { class: "answers" });
    el.append(planEl, grid);
    rounds.append(el);
    el.scrollIntoView({ behavior: "smooth", block: "start" });

    try {
      let lineup;
      if (room.auto) {
        const plan = await api("route", { question, ...ctx });
        round.plan = plan.plan; planEl.textContent = `Ada: ${plan.plan}`;
        lineup = plan.coaches.map((c) => ({ agent: agentByName(c.agent), brief: c.brief })).filter((x) => x.agent);
      } else {
        lineup = room.picks.map((n) => ({ agent: allCoaches().find((a) => a.name === n), brief: "" })).filter((x) => x.agent);
      }
      const teamNames = lineup.map((x) => `${x.agent.persona} (${x.agent.title})`).join(", ");
      const results = await Promise.all(lineup.map(async ({ agent, brief }) => {
        const { msg, body } = coachMsg(agent);
        grid.append(msg);
        try {
          const text = await streamInto(body, "expert", { ...coachRequest(agent), question, brief, history, teamNames, ...ctx });
          return { agent: agent.name, persona: agent.persona, text };
        } catch { return null; }
      }));
      round.answers = results.filter(Boolean);
      if (!round.answers.length) throw new Error("None of the coaches could answer. Check the message on each card.");
      if (round.answers.length > 1) {
        const synth = h("div", { class: "synth" }, h("div", { class: "who row small muted", style: "margin-bottom:6px" }, avatar(agentByName("orchestrator")), "Ada, Head Coach: combining the team's answers"));
        const sb = h("div"); synth.append(sb); el.append(synth);
        const runSynth = async () => {
          try {
            round.synthesis = await streamInto(sb, "synthesize", { question, answers: round.answers, history, ...ctx });
            save();
          } catch {
            // Keep the coaches' answers; let the learner retry just Ada's summary.
            const retry = h("button", { class: "btn", type: "button", onclick: () => { retry.remove(); runSynth(); } }, "Try Ada's summary again");
            synth.append(retry);
          }
        };
        await runSynth();
      } else {
        round.synthesis = round.answers[0].text;
      }
      room.rounds.push(round);
      room.rounds = room.rounds.slice(-10);
      q.value = "";
      askBtn.textContent = "Ask a follow-up";
      save();
    } catch (err) {
      el.append(h("p", { class: "msg err" }, err.message));
    }
    askBtn.disabled = false;
  });

  drawPicks(); drawSaved(); drawRounds();
  sec.append(
    h("div", { class: "row" }, h("h2", { id: "room-h", style: "margin:0" }, "Team Room"), h("span", { class: "spacer" }),
      room.rounds.length ? h("button", { class: "btn quiet", type: "button", onclick: () => { room.rounds = []; save(); route(); } }, "New conversation") : null),
    h("p", { class: "muted", style: "margin:0" }, "Everyone you pick answers at the same time from their own angle; then Ada combines them into one answer with a next step. Follow-up questions go to the same team."),
    h("div", { class: "row" }, h("label", { class: "check" }, autoBox, "Let Ada pick the coaches"), h("label", { class: "check" }, todayBox, "About today's challenge")),
    picksBox,
    h("div", { class: "row small" }, h("span", { class: "muted" }, "Saved teams:"), saved),
    rounds,
    h("div", {}, h("label", { class: "field", for: "room-q" }, "Your question"), q),
    h("div", { class: "row" }, askBtn, h("span", { class: "muted small" }, "Up to 5 coaches per question.")));
  return sec;
}

function rosterSection() {
  const sec = h("section", { class: "stack", "aria-labelledby": "roster-h" });
  sec.append(h("h2", { id: "roster-h", style: "margin-top:12px" }, "Talk to one coach"));
  const grid = h("div", { class: "team-grid" });
  for (const a of allCoaches()) {
    grid.append(h("button", { class: "coach", type: "button", onclick: () => openChat(a) },
      h("div", { class: "top" }, avatar(a), h("div", {}, h("div", { class: "name" }, a.persona), h("div", { class: "role" }, a.title))),
      h("div", { class: "voice" }, a.voice),
      h("div", { class: "row" }, h("span", { class: "brain", title: "The model this coach runs on" }, a.model), a.custom ? h("span", { class: "brain" }, "made by you") : h("span", { class: "muted small" }, a.domain))));
  }
  sec.append(grid);
  return sec;
}

function openChat(agent) {
  const dlg = $("#dlg");
  const key = agent.name;
  const hist = (S.chats[key] ||= []);
  $("#dlg-title").replaceChildren(h("div", { class: "row" }, avatar(agent), h("div", {}, h("strong", {}, agent.persona), h("div", { class: "muted small" }, `${agent.title} · ${agent.model}`))));
  const thread = h("div", { class: "thread" });
  const draw = () => {
    thread.replaceChildren();
    if (!hist.length) {
      thread.append(h("div", { class: "muted" }, h("p", {}, agent.description || agent.voice),
        (agent.asks || agent.starter_questions || []).length ? h("p", {}, h("strong", {}, "Try asking: "), (agent.starter_questions || agent.asks).slice(0, 3).join(" · ")) : null));
    }
    for (const m of hist) {
      if (m.role === "user") thread.append(meMsg(m.content));
      else { const { msg, body } = coachMsg(agent); body.className = "md"; body.innerHTML = renderMarkdown(m.content); thread.append(msg); }
    }
  };
  draw();
  const input = h("textarea", { rows: 2, placeholder: `Message ${agent.persona}`, "aria-label": `Message ${agent.persona}` });
  const send = h("button", { class: "btn primary", type: "button" }, "Send");
  const clear = h("button", { class: "btn quiet", type: "button", onclick: () => { S.chats[key] = []; save(); dlg.close(); openChat(agent); } }, "Clear chat");
  async function go() {
    const text = input.value.trim(); if (!text) return;
    input.value = ""; send.disabled = true;
    hist.push({ role: "user", content: text }); draw();
    const { msg, body } = coachMsg(agent); thread.append(msg);
    body.scrollIntoView({ block: "end" });
    try {
      const answer = await streamInto(body, "chat", { ...coachRequest(agent), messages: hist.slice(-20) });
      hist.push({ role: "assistant", content: answer }); save();
    } catch { hist.pop(); }
    send.disabled = false; input.focus();
  }
  send.addEventListener("click", go);
  input.addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); go(); } });
  $("#dlg-body").replaceChildren(thread);
  $("#dlg-foot").replaceChildren(h("div", { class: "stack" }, input, h("div", { class: "row" }, send, h("span", { class: "spacer" }), agent.custom ? h("button", { class: "btn quiet", type: "button", onclick: () => { if (confirm(`Remove ${agent.persona} from your team?`)) { S.custom = S.custom.filter((c) => `custom:${c.id}` !== agent.name); S.room.picks = S.room.picks.filter((n) => n !== agent.name); delete S.chats[key]; save(); dlg.close(); route(); } } }, "Remove coach") : null, clear)));
  dlg.showModal();
  input.focus();
}

function createCoachSection() {
  const sec = h("section", { class: "sheet stack", "aria-labelledby": "create-h", style: "margin-top:24px" });
  const desc = h("textarea", { id: "coach-desc", rows: 3, placeholder: "e.g. A SQL coach who teaches joins, indexes and reading query plans, using my homelab Postgres as examples." });
  const btn = h("button", { class: "btn primary", type: "button" }, "Design this coach");
  const out = h("div");
  btn.addEventListener("click", async () => {
    if (!desc.value.trim()) { desc.focus(); return; }
    btn.disabled = true;
    const forge = agentByName("agent-builder");
    const { msg, body } = coachMsg(forge);
    out.replaceChildren(msg);
    try {
      const text = await streamInto(body, "build-agent", { description: desc.value });
      const fence = text.match(/```(?:json)?\s*([\s\S]*?)```/);
      const spec = JSON.parse(fence ? fence[1] : text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1));
      if (!spec.persona || !spec.instructions) throw new Error("missing fields");
      const preview = h("div", { class: "sheet stack" },
        h("div", { class: "row" }, avatar({ persona: spec.persona, color: "pink" }), h("div", {}, h("strong", {}, spec.persona), h("div", { class: "muted small" }, spec.title))),
        h("p", { style: "margin:0" }, h("strong", {}, "Voice: "), spec.voice || ""),
        h("p", { style: "margin:0" }, h("strong", {}, "Working style: "), spec.style || ""),
        spec.focus?.length ? h("ul", { style: "margin:0" }, spec.focus.map((f) => h("li", {}, f))) : null,
        h("div", { class: "row" }, h("button", { class: "btn primary", type: "button", onclick: () => {
          S.custom.push({ id: uid(), persona: String(spec.persona).slice(0, 40), title: String(spec.title || "Custom Coach").slice(0, 80), voice: spec.voice || "", style: spec.style || "", focus: (spec.focus || []).slice(0, 6), starter_questions: (spec.starter_questions || []).slice(0, 3), instructions: String(spec.instructions).slice(0, 3000), description: `Created by you: ${desc.value.slice(0, 200)}` });
          save(); toast(`${spec.persona} joined your team`); route();
        } }, `Add ${spec.persona} to my team`), h("button", { class: "btn quiet", type: "button", onclick: () => out.replaceChildren() }, "Discard")));
      out.replaceChildren(preview);
    } catch (err) {
      if (!/Couldn't|Server|API|Password/i.test(err.message)) body.insertAdjacentHTML("beforeend", "<p><strong>Forge's design didn't come back in a format the app can read.</strong> Try again or rephrase.</p>");
    }
    btn.disabled = false;
  });
  sec.append(h("h2", { id: "create-h", style: "margin:0" }, "Create a coach"),
    h("p", { class: "muted", style: "margin:0" }, "Describe the coach you wish you had. Forge, the agent builder, designs it with a name, personality and instructions; once you add it, it can join the Team Room and keeps the team's rule of hints before answers. Your coaches are saved in this browser."),
    h("div", {}, h("label", { class: "field", for: "coach-desc" }, "What should this coach teach?"), desc),
    h("div", { class: "row" }, btn), out);
  return sec;
}

// ---------------------------------------------------------------- progress
function dailyHistory() {
  return Object.entries(S.days).filter(([, r]) => r.submitted).map(([k, r]) => ({ date: k, ...r })).sort((a, b) => a.date.localeCompare(b.date));
}
function streak() {
  let d = new Date();
  if (!S.days[dateKey(d)]?.submitted) d = addDays(d, -1);
  let n = 0;
  while (S.days[dateKey(d)]?.submitted) { n++; d = addDays(d, -1); }
  return n;
}
function trackAverages() {
  const out = {};
  for (const t of Object.keys(TRACKS)) {
    const xs = dailyHistory().filter((r) => r.track === t && r.score != null).slice(-10).map((r) => r.score);
    out[t] = xs.length ? { avg: Math.round(xs.reduce((a, b) => a + b, 0) / xs.length), n: xs.length } : null;
  }
  return out;
}
function weakestTrack() {
  const avgs = trackAverages();
  const cands = Object.entries(avgs).filter(([, v]) => v);
  if (!cands.length) return null;
  const [track, v] = cands.sort((a, b) => a[1].avg - b[1].avg)[0];
  const focus = dailyHistory().filter((r) => r.track === track && r.focus).map((r) => r.focus).pop() || "";
  return { track, avg: v.avg, focus };
}
function viewProgress() {
  const hist = dailyHistory();
  const scored = hist.filter((r) => r.score != null);
  const avg = scored.length ? Math.round(scored.reduce((a, r) => a + r.score, 0) / scored.length) : null;
  const best = (() => { let b = 0, cur = 0; const keys = new Set(hist.map((r) => r.date)); const all = [...keys].sort(); let prev = null; for (const k of all) { cur = prev && dayDiff(fromKey(k), fromKey(prev)) === 1 ? cur + 1 : 1; b = Math.max(b, cur); prev = k; } return b; })();

  // commit graph: last 20 weeks, columns are weeks starting Sunday
  const weeks = 26;
  const today = new Date();
  const heat = h("div", { class: "heat", role: "img", "aria-label": `Practice graph: ${hist.length} days completed` });
  const first = addDays(today, -today.getDay() - (weeks - 1) * 7);
  for (let i = 0; i < weeks * 7; i++) {
    const d = addDays(first, i);
    const r = S.days[dateKey(d)];
    const future = dayDiff(d, today) > 0;
    const lvl = !r?.submitted ? 0 : r.score == null ? 1 : r.score >= 90 ? 4 : r.score >= 70 ? 3 : r.score >= 45 ? 2 : 1;
    heat.append(h("i", { class: future ? "future" : "", "data-l": lvl, title: `${d.toDateString()}${r?.submitted ? `: ${TRACKS[r.track]?.label} ${r.score ?? ""}` : ""}` }));
  }

  const avgs = trackAverages();
  const bars = h("div", { class: "bars" }, Object.entries(TRACKS).map(([k, v]) => h("div", { class: "b" },
    h("span", {}, v.label), h("span", { class: "t" }, h("i", { style: `width:${avgs[k]?.avg || 0}%; --c: var(--${k})` })),
    h("span", { class: "muted", style: "text-align:right" }, avgs[k] ? `${avgs[k].avg}` : "–"))));

  const report = h("div");
  const reportBtn = h("button", { class: "btn", type: "button" }, "Ask Tally for a report");
  reportBtn.addEventListener("click", async () => {
    reportBtn.disabled = true;
    const summary = [
      `Streak: ${streak()} days. Best streak: ${best}. Commit Rating: ${S.rating}.`,
      `Daily challenges completed: ${hist.length}. Average score: ${avg ?? "n/a"}.`,
      `Average by track (last 10 each): ${Object.entries(avgs).map(([k, v]) => `${k}: ${v ? `${v.avg} over ${v.n}` : "none"}`).join("; ")}.`,
      `Last 10 attempts (date, track, difficulty, score, hints, practice focus):`,
      ...hist.slice(-10).map((r) => `- ${r.date}, ${r.track}, ${r.difficulty}, ${r.score ?? "?"}, ${r.hintsUsed}, ${r.focus || "-"}`),
    ].join("\n");
    const { msg, body } = coachMsg(agentByName("progress-analyst"));
    report.replaceChildren(msg);
    try { await streamInto(body, "progress", { summary }); } catch { /* shown in card */ }
    reportBtn.disabled = false;
  });

  const exportBtn = h("button", { class: "btn quiet", type: "button", onclick: () => {
    const blob = new Blob([JSON.stringify(S, null, 2)], { type: "application/json" });
    const a = h("a", { href: URL.createObjectURL(blob), download: `dailycommit-progress-${dateKey()}.json` }); a.click();
  } }, "Export progress");
  const importInput = h("input", { type: "file", accept: "application/json", class: "sr", id: "imp" });
  importInput.addEventListener("change", async () => {
    try { const data = JSON.parse(await importInput.files[0].text()); if (!data.days) throw 0; S = { ...blankState(), ...data }; save(); toast("Progress imported"); route(); }
    catch { toast("That file isn't a DailyCommit export."); }
  });

  return h("div", { class: "stack" },
    h("h1", {}, "Progress"),
    h("p", { class: "lede" }, "Your streak counts days with a submitted daily challenge, whatever the score. Progress is saved in this browser; export it to keep a copy or move it to another device."),
    h("div", { class: "stats" },
      h("div", { class: "stat" }, h("b", {}, streak()), h("span", {}, "day streak")),
      h("div", { class: "stat" }, h("b", {}, best), h("span", {}, "best streak")),
      h("div", { class: "stat" }, h("b", {}, S.rating), h("span", {}, "Commit Rating")),
      h("div", { class: "stat" }, h("b", {}, avg ?? "–"), h("span", {}, "average score"))),
    h("section", { class: "sheet stack" }, h("h2", { style: "margin:0" }, "Commit graph"),
      h("div", { class: "heat-wrap" }, heat),
      h("div", { class: "legend" }, "Lower score", ...[0, 1, 2, 3, 4].map((l) => h("i", { style: `background:${["var(--heat0)", "color-mix(in srgb, var(--act) 30%, var(--heat0))", "color-mix(in srgb, var(--act) 55%, var(--heat0))", "color-mix(in srgb, var(--act) 78%, var(--heat0))", "var(--act)"][l]}` })), "Higher score")),
    h("div", { class: "split" },
      h("section", { class: "sheet stack" }, h("h2", { style: "margin:0" }, "Average by track"), bars, h("p", { class: "muted small", style: "margin:0" }, "Last 10 attempts in each track.")),
      h("section", { class: "sheet stack" }, h("h2", { style: "margin:0" }, "Coach's read"), h("p", { class: "muted", style: "margin:0" }, "Tally, the progress analyst, reads your numbers and recommends one thing to practise."), h("div", { class: "row" }, reportBtn), report)),
    conceptsPractised(hist),
    h("section", { class: "sheet stack" }, h("h2", { style: "margin:0" }, "History"),
      hist.length ? h("table", { class: "hist" }, h("thead", {}, h("tr", {}, ["Date", "Track", "Challenge", "Hints", "Score", "Practice focus"].map((t) => h("th", { class: t === "Hints" || t === "Score" ? "num" : null }, t)))),
        h("tbody", {}, hist.slice().reverse().map((r) => h("tr", {}, h("td", {}, r.date), h("td", {}, trackChip(r.track)), h("td", {}, r.title), h("td", { class: "num" }, r.hintsUsed), h("td", { class: "num" }, r.score ?? "–"), h("td", { class: "muted" }, r.focus || "")))))
        : h("p", { class: "muted", style: "margin:0" }, "Nothing yet. Today's challenge is waiting on the Today tab."),
      h("div", { class: "row" }, exportBtn, h("label", { class: "btn quiet", for: "imp" }, "Import progress"), importInput, h("span", { class: "spacer" }),
        h("button", { class: "btn quiet", type: "button", onclick: () => { if (confirm("Delete all progress, chats and custom coaches in this browser? This can't be undone.")) { S = blankState(); save(); route(); } } }, "Reset everything"))));
}

function conceptsPractised(hist) {
  const counts = new Map();
  for (const r of hist) for (const c of r.concepts || []) counts.set(c, (counts.get(c) || 0) + 1);
  const items = [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  return h("section", { class: "sheet stack" },
    h("div", { class: "row" }, h("h2", { style: "margin:0" }, "Concepts you've practised"), libTag("spacy", "at build time")),
    items.length
      ? h("div", { class: "row" }, items.map(([c, n]) => h("span", { class: "chip-mini big" }, c, n > 1 ? h("b", {}, ` ×${n}`) : null)))
      : h("p", { class: "muted", style: "margin:0" }, "Submit a daily challenge and the concepts behind it appear here. spaCy finds them in each answer key when the site is built."));
}

// ---------------------------------------------------------------- Language Lab (NLP dashboard)
function viewLab() {
  const wrap = h("div", { class: "stack" });
  wrap.append(h("h1", {}, "Language Lab"),
    h("p", { class: "lede" }, "The NLP behind DailyCommit. NLTK checks your writing live in your browser; spaCy reads every challenge and the coaches' knowledge when the site is built. Each panel says which library made it."));
  // live NLTK box
  const ta = h("textarea", { id: "lab-text", rows: 5, placeholder: "Paste a code review comment, a bug explanation or any answer you wrote…" });
  const trackSel = h("select", { id: "lab-track", "aria-label": "Analyze as" }, h("option", { value: "review" }, "Review comments (one per line)"), h("option", { value: "debug" }, "Explanation (sentences)"));
  const box = writingCheck(() => ta.value, "review", true);
  let current = box;
  trackSel.addEventListener("change", () => { const nb = writingCheck(() => ta.value, trackSel.value, true); current.replaceWith(nb); current = nb; });
  wrap.append(h("section", { class: "sheet stack" }, h("div", { class: "row" }, h("h2", { style: "margin:0" }, "Try it on any text"), libTag("nltk", "in your browser")),
    h("p", { class: "muted", style: "margin:0" }, "NLTK 3.10 runs in a Web Worker through Pyodide (Python compiled to WebAssembly). The first run downloads the Python runtime, about 13 MB; after that it's cached."),
    h("div", {}, h("label", { class: "field", for: "lab-text" }, "Text"), ta), h("div", { style: "max-width:320px" }, trackSel), box));

  if (!NLP.available) {
    wrap.append(h("div", { class: "banner" }, "The build-time NLP results aren't available in this build. They're created by `python nlp/build_nlp.py`, which runs in the Netlify build."));
    return wrap;
  }
  const ev = NLP.evaluation.tone;
  const evRow = (name, r) => h("tr", {}, h("td", {}, name), h("td", { class: "num" }, pct(r.accuracy)), h("td", { class: "num" }, pct(r.harsh_precision)), h("td", { class: "num" }, pct(r.harsh_recall)));
  const conf = ev.domain_adapted.confusion;
  wrap.append(h("section", { class: "sheet stack" },
    h("div", { class: "row" }, h("h2", { style: "margin:0" }, "How accurate is the tone check?"), libTag("nltk", "at build time")),
    h("p", { class: "muted", style: "margin:0" }, `VADER was built for social media, where words like crash, attack or kill signal anger. In code review they describe code. On ${ev.n} hand-labelled review comments (data/review-comment-tone.csv), neutralising technical words and adding review vocabulary changes accuracy like this:`),
    h("table", { class: "hist" }, h("thead", {}, h("tr", {}, ["Version", "Accuracy", "Harsh precision", "Harsh recall"].map((t, i) => h("th", { class: i ? "num" : null }, t)))),
      h("tbody", {}, evRow("VADER, default lexicon", ev.vader_default), evRow("Domain-adapted for code review", ev.domain_adapted))),
    h("details", {}, h("summary", {}, "Confusion matrix and remaining errors (domain-adapted)"),
      h("table", { class: "hist" }, h("thead", {}, h("tr", {}, h("th", {}, "label ↓ / predicted →"), ["kind", "neutral", "harsh"].map((t) => h("th", { class: "num" }, t)))),
        h("tbody", {}, ["kind", "neutral", "harsh"].map((g) => h("tr", {}, h("td", {}, g), ["kind", "neutral", "harsh"].map((p) => h("td", { class: "num" }, conf[g][p])))))),
      h("ul", {}, ev.domain_adapted.errors.map((e) => h("li", {}, `“${e.text}”: labelled ${e.label}, predicted ${e.predicted}`))))));

  const c = NLP.corpus;
  const maxW = c.nltk.top_words[0]?.[1] || 1;
  wrap.append(h("div", { class: "split" },
    h("section", { class: "sheet stack" }, h("div", { class: "row" }, h("h2", { style: "margin:0" }, "What the coaches talk about"), libTag("nltk", "at build time")),
      h("p", { class: "muted small", style: "margin:0" }, `${c.files} files from docs/ and knowledge/: ${c.nltk.n_tokens.toLocaleString()} tokens, ${c.nltk.vocabulary.toLocaleString()} distinct content words. FreqDist with stopwords removed.`),
      h("div", { class: "bars" }, c.nltk.top_words.slice(0, 12).map(([w, n]) => h("div", { class: "b" }, h("span", {}, w), h("span", { class: "t" }, h("i", { style: `width:${(n / maxW) * 100}%; --c: var(--qa)` })), h("span", { class: "muted", style: "text-align:right" }, n)))),
      h("h3", { style: "margin:8px 0 0" }, "Collocations (bigram PMI, seen 3+ times)"),
      h("div", { class: "row" }, c.nltk.collocations.map(([b]) => h("span", { class: "chip-mini big" }, b)))),
    h("section", { class: "sheet stack" }, h("div", { class: "row" }, h("h2", { style: "margin:0" }, "Tools and concepts"), libTag("spacy", "at build time")),
      h("p", { class: "muted small", style: "margin:0" }, `en_core_web_sm with an EntityRuler (TOOL and CONCEPT labels) placed before the statistical NER. Pipeline: ${NLP.pipeline.join(" → ")}.`),
      h("h3", { style: "margin:4px 0 0" }, "Tools"), h("div", { class: "row" }, c.spacy.tools.map(([t, n]) => h("span", { class: "chip-mini big" }, t, h("b", {}, ` ${n}`)))),
      h("h3", { style: "margin:4px 0 0" }, "Concepts"), h("div", { class: "row" }, c.spacy.concepts.slice(0, 24).map(([t, n]) => h("span", { class: "chip-mini big" }, t, h("b", {}, ` ${n}`)))),
      c.spacy.named_by_model.length ? h("p", { class: "muted small", style: "margin:0" }, "Found by the statistical model alone (ORG/PRODUCT): ", c.spacy.named_by_model.map(([t]) => t).join(", ")) : null)));

  wrap.append(h("p", { class: "muted small" }, `Built ${new Date(NLP.built_at).toLocaleString()} · Python ${NLP.versions.python} · NLTK ${NLP.versions.nltk} · spaCy ${NLP.versions.spacy} · ${NLP.versions.model} · ${NLP.seconds}s. Full report: reports/nlp-evaluation.md in the repository.`));
  return wrap;
}
const pct = (x) => `${Math.round((x || 0) * 100)}%`;

// ---------------------------------------------------------------- health banner
function healthBanner() {
  if (!HEALTH) return null;
  if (!HEALTH.keyConfigured) return h("div", { class: "banner", role: "note" }, h("strong", {}, "The coaches are offline. "), "The site owner needs to add ANTHROPIC_API_KEY in Netlify (Site configuration → Environment variables) and redeploy. You can still read today's challenge and write your answer.");
  return null;
}

// ---------------------------------------------------------------- router
function updateVitals() {
  $("#v-streak").textContent = streak();
  $("#v-rating").textContent = S.rating;
}
const VIEWS = { today: viewToday, team: viewTeam, bonus: viewBonus, progress: viewProgress, lab: viewLab };
function route() {
  const name = (location.hash.match(/^#\/(\w+)/) || [, "today"])[1];
  const view = VIEWS[name] ? name : "today";
  document.querySelectorAll(".tabs a").forEach((a) => { if (a.getAttribute("href") === `#/${view}`) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current"); });
  const main = $("#view");
  main.replaceChildren(VIEWS[view]());
  updateVitals();
}

async function boot() {
  $("#dlg-close").addEventListener("click", () => $("#dlg").close());
  try {
    const [team, bank, nlp] = await Promise.all([fetch("data/team.json").then((r) => r.json()), fetch("data/challenges.json").then((r) => r.json()),
      fetch("data/nlp.json").then((r) => r.json()).catch(() => ({ available: false }))]);
    TEAM = team; BANK = bank; NLP = nlp;
  } catch {
    $("#view").replaceChildren(h("p", { class: "banner" }, "Couldn't load the app data. Reload the page."));
    return;
  }
  fetch("/api/health").then((r) => r.json()).then((x) => { HEALTH = x; if (!x.keyConfigured) route(); }).catch(() => {});
  window.addEventListener("hashchange", route);
  route();
}
boot();
