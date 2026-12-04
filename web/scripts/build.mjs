// Build step (runs on Netlify and locally). Zero dependencies.
//
// Reads the team from this repository and writes:
//   dist/                                   static site (copied from src/) + public data
//   dist/data/team.json                     names, personalities, models (no prompts)
//   dist/data/challenges.json               daily challenges WITHOUT answer keys
//   netlify/lib/generated/server-data.mjs   system prompts + answer keys (server only)
//
// Sources: ../.claude/agents/*.md, ../.claude/skills/*/SKILL.md, ../knowledge/<agent>/,
//          ../docs/*.md (research pack), ../challenges/*.json
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const WEB = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ROOT = path.resolve(WEB, "..");
const DIST = path.join(WEB, "dist");
const read = (...p) => fs.readFileSync(path.join(ROOT, ...p), "utf8");
const TEXT_EXT = new Set([".md", ".txt", ".csv", ".json"]);

// --- tiny frontmatter parser: "key: value", quoted strings, and "- item" lists ---
export function parseFrontmatter(src) {
  const m = src.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!m) return { data: {}, content: src };
  const data = {};
  let listKey = null;
  for (const raw of m[1].split(/\r?\n/)) {
    const line = raw.replace(/\s+$/, "");
    if (!line.trim()) continue;
    const item = line.match(/^\s*-\s+(.*)$/);
    if (item && listKey) { data[listKey].push(unquote(item[1])); continue; }
    const kv = line.match(/^([A-Za-z0-9_-]+):\s*(.*)$/);
    if (!kv) continue;
    if (kv[2] === "") { listKey = kv[1]; data[listKey] = []; }
    else { listKey = null; data[kv[1]] = unquote(kv[2]); }
  }
  return { data, content: m[2] };
}
function unquote(v) {
  v = v.trim();
  if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) return v.slice(1, -1).replace(/\\"/g, '"');
  return v;
}

const walk = (dir, base = dir) =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const full = path.join(dir, e.name);
    return e.isDirectory() ? walk(full, base) : [path.relative(base, full).split(path.sep).join("/")];
  }).sort();

const WEB_NOTE = `## Running in the DailyCommit web app

You are answering inside the DailyCommit web app, not Claude Code. You have **no tools**: you can't read files, run code, call other agents or browse. Everything you would normally read is included below in full: your preloaded skills, your knowledge folder and the research pack from docs/. Treat them as already read and cite them by path when useful. Write in Markdown. Keep answers short and focused (usually under 250 words) unless the task says otherwise. Where a fact needs checking online, say "not verified" and point to the official docs. Use HANDOFF lines for other coaches as usual; the learner can ask them in the Team tab.`;

function build() {
  // ---------- research pack ----------
  const docFiles = fs.readdirSync(path.join(ROOT, "docs")).filter((f) => f.endsWith(".md")).sort();
  const researchFiles = docFiles.filter((f) => !["how-to-talk-to-your-coaches.md", "agent-brains.md"].includes(f));
  const research = researchFiles
    .map((f) => `<document path="docs/${f}">\n${read("docs", f).trim()}\n</document>`)
    .join("\n\n");

  // ---------- domains from the roster ----------
  const domains = {};
  for (const line of read("docs", "expert-roster.md").split("\n")) {
    const m = line.match(/^\| A\d+ \| `([a-z0-9-]+)` \| \*\*.+?\*\* \| ([^|]+) \|/);
    if (m) domains[m[1]] = m[2].trim();
  }

  // ---------- agents ----------
  const agentFiles = fs.readdirSync(path.join(ROOT, ".claude", "agents")).filter((f) => f.endsWith(".md")).sort();
  const publicTeam = [];
  const serverAgents = {};
  for (const file of agentFiles) {
    const { data, content } = parseFrontmatter(read(".claude", "agents", file));
    const name = data.name;
    if (!name) throw new Error(`${file}: missing name in frontmatter`);
    const title = (content.match(/^# (.+)$/m) || [])[1] || name;
    const persona = (content.match(/Your name is \*\*(.+?)\*\*/) || [])[1] || title;
    const voice = (content.match(/- \*\*Voice:\*\* (.+)/) || [])[1] || "";
    const style = (content.match(/- \*\*Working style:\*\* (.+)/) || [])[1] || "";
    const focus = [...(content.match(/## Focus areas\n\n([\s\S]*?)\n\n/) || [, ""])[1].matchAll(/^- (.+)$/gm)].map((x) => x[1]);
    const asks = [...(content.match(/## Questions you always ask\n\n([\s\S]*?)\n\n/) || [, ""])[1].matchAll(/^- (.+)$/gm)].map((x) => x[1]);

    const skills = (data.skills || []).map((s) => {
      const p = path.join(ROOT, ".claude", "skills", s, "SKILL.md");
      if (!fs.existsSync(p)) throw new Error(`${file}: skill "${s}" not found at .claude/skills/${s}/SKILL.md`);
      return `<skill name="${s}">\n${parseFrontmatter(fs.readFileSync(p, "utf8")).content.trim()}\n</skill>`;
    });

    const kdir = path.join(ROOT, "knowledge", name);
    const kfiles = fs.existsSync(kdir) ? walk(kdir) : [];
    const knowledge = kfiles.map((f) => {
      const rel = `knowledge/${name}/${f}`;
      return TEXT_EXT.has(path.extname(f).toLowerCase())
        ? `<document path="${rel}">\n${fs.readFileSync(path.join(kdir, f), "utf8").trim()}\n</document>`
        : `<document path="${rel}">(binary file, not available in the web app)</document>`;
    });

    serverAgents[name] = {
      persona, title, model: data.model || "sonnet",
      system: [content.trim(), WEB_NOTE, "## Your preloaded skills", ...skills,
        `## Your knowledge folder (knowledge/${name}/)`, ...(knowledge.length ? knowledge : ["(empty)"])].join("\n\n"),
    };
    publicTeam.push({
      name, persona, title, domain: domains[name] || "Other", model: data.model || "sonnet",
      color: data.color || "blue", description: data.description || "", voice, style, focus, asks,
      skills: data.skills || [], knowledge: kfiles,
    });
  }
  for (const req of ["orchestrator", "grader", "puzzle-setter", "agent-builder", "progress-analyst"]) {
    if (!serverAgents[req]) throw new Error(`required agent "${req}" not found in .claude/agents/`);
  }

  // ---------- core skills (used to frame custom coaches made in the app) ----------
  const coreSkills = ["knowledge-first", "learner-context", "socratic-hinting"].map((s) =>
    `<skill name="${s}">\n${parseFrontmatter(read(".claude", "skills", s, "SKILL.md")).content.trim()}\n</skill>`).join("\n\n");

  // ---------- challenges ----------
  const chFiles = fs.readdirSync(path.join(ROOT, "challenges")).filter((f) => f.endsWith(".json")).sort();
  const serverChallenges = {};
  const publicChallenges = [];
  for (const f of chFiles) {
    const c = JSON.parse(read("challenges", f));
    for (const k of ["id", "track", "title", "prompt", "code", "key", "coach"]) {
      if (!c[k]) throw new Error(`challenges/${f}: missing "${k}"`);
    }
    if (!serverAgents[c.coach]) throw new Error(`challenges/${f}: coach "${c.coach}" is not an agent`);
    serverChallenges[c.id] = c;
    const { key, ...pub } = c;
    publicChallenges.push(pub);
  }

  // ---------- NLP outputs from nlp/build_nlp.py (NLTK + spaCy, Netlify build step 1) ----------
  const genDirNlp = path.join(WEB, "generated");
  let nlpPublic = { available: false, reason: "nlp/build_nlp.py has not run (it runs in the Netlify build)." };
  const pubPath = path.join(genDirNlp, "nlp-public.json");
  const privPath = path.join(genDirNlp, "nlp-private.json");
  if (fs.existsSync(pubPath)) nlpPublic = JSON.parse(fs.readFileSync(pubPath, "utf8"));
  if (fs.existsSync(privPath)) {
    const priv = JSON.parse(fs.readFileSync(privPath, "utf8"));
    for (const [id, v] of Object.entries(priv.challenges || {})) if (serverChallenges[id]) serverChallenges[id].concepts = v.concepts || [];
  }
  if (process.env.NETLIFY && !nlpPublic.available) {
    throw new Error("NLP outputs are missing: the Netlify build command must run `python nlp/build_nlp.py` first.");
  }

  // ---------- write outputs ----------
  fs.rmSync(DIST, { recursive: true, force: true });
  fs.cpSync(path.join(WEB, "src"), DIST, { recursive: true });
  fs.mkdirSync(path.join(DIST, "data"), { recursive: true });
  fs.writeFileSync(path.join(DIST, "data", "nlp.json"), JSON.stringify(nlpPublic));
  // In-browser NLTK (Pyodide) reads the analyzer and the NLTK data from the same origin.
  fs.mkdirSync(path.join(DIST, "py"), { recursive: true });
  fs.copyFileSync(path.join(ROOT, "nlp", "writing_analyzer.py"), path.join(DIST, "py", "writing_analyzer.py"));
  fs.cpSync(path.join(ROOT, "nltk_data"), path.join(DIST, "nltk_data"), { recursive: true });
  const buildInfo = { builtAt: new Date().toISOString(), agents: publicTeam.length, challenges: publicChallenges.length, epoch: "2026-12-01", nlp: !!nlpPublic.available };
  fs.writeFileSync(path.join(DIST, "data", "team.json"), JSON.stringify(publicTeam, null, 1));
  fs.writeFileSync(path.join(DIST, "data", "challenges.json"), JSON.stringify({ ...buildInfo, challenges: publicChallenges }, null, 1));

  const genDir = path.join(WEB, "netlify", "lib", "generated");
  fs.mkdirSync(genDir, { recursive: true });
  const serverData = { research, coreSkills, agents: serverAgents, challenges: serverChallenges, buildInfo };
  fs.writeFileSync(path.join(genDir, "server-data.mjs"),
    "// Generated by scripts/build.mjs. Do not edit. Server-only: never imported by the browser.\n" +
    `export default ${JSON.stringify(serverData)};\n`);

  const kb = (p) => `${Math.round(fs.statSync(p).size / 1024)} KB`;
  console.log(`DailyCommit build: ${publicTeam.length} agents, ${publicChallenges.length} challenges`);
  console.log(`  dist/data/team.json (${kb(path.join(DIST, "data", "team.json"))})`);
  console.log(`  dist/data/challenges.json (${kb(path.join(DIST, "data", "challenges.json"))})`);
  console.log(`  dist/data/nlp.json (${nlpPublic.available ? `NLTK ${nlpPublic.versions.nltk}, spaCy ${nlpPublic.versions.spacy}` : "not built: run python nlp/build_nlp.py"})`);
  console.log(`  netlify/lib/generated/server-data.mjs (${kb(path.join(genDir, "server-data.mjs"))})`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) build();
export { build };
