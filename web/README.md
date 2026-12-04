# DailyCommit web app

A zero-dependency web app that puts the DailyCommit coaching team on Netlify.

- **Today:** the daily challenge (same for everyone that day; tracks rotate Debug → Review → QA → Build → Audit), a 3-level hint ladder, grading by Sol, and a walkthrough from the track coach after you submit.
- **Team:** the **Team Room** (pick several coaches or let Ada pick; they answer in parallel and Ada combines them; follow-ups go to the same team; teams can be saved), one-on-one chats with any coach, and **Create a coach** (Forge designs a new coach that joins your team).
- **Bonus:** Rook writes a new challenge on demand, aimed at your weakest track if you like.
- **Progress:** streak, Commit Rating, a commit graph coloured by score, averages by track, history, and a report from Tally. Export/import as JSON.
- **Resources:** every link the project relies on.

## How it works

```
node scripts/build.mjs
  reads ../.claude/agents, ../.claude/skills, ../knowledge, ../docs, ../challenges
  ├─ dist/                                   static site + public data (no prompts, no answer keys)
  └─ netlify/lib/generated/server-data.mjs   system prompts + answer keys (bundled into the function only)

browser ── POST /api/<action> ──▶ netlify/functions/api.mjs ──▶ Claude Messages API (streaming)
        ◀── NDJSON stream ───────┘  ANTHROPIC_API_KEY is read here and nowhere else
```

| File | What it does |
|---|---|
| `scripts/build.mjs` | Builds the site and the server data from the repo |
| `netlify/functions/api.mjs` | Every `/api/*` route: hint, grade, walkthrough, chat, route, expert, synthesize, generate, build-agent, progress, health |
| `netlify/lib/claude.mjs` | Calls the Claude API with `fetch`, parses the SSE stream, streams NDJSON back; password gate |
| `netlify/lib/tasks.mjs` | The task instructions added to each agent's system prompt per action |
| `src/` | The front end (plain HTML/CSS/JS; `md.js` is a safe Markdown renderer) |
| `scripts/test.mjs` | 24 tests: build, no leaked keys/prompts, every route against a mocked Claude API |
| `scripts/dev.mjs` | Local server (`MOCK_CLAUDE=1` for fake answers without a key) |

Models: agents marked `opus` use `claude-opus-5-5`, `sonnet` → `claude-sonnet-5-5`, `haiku` → `claude-haiku-5-5`, all at low effort so answers stream back well inside Netlify's function time limit. Override with `MODEL_OPUS` / `MODEL_SONNET` / `MODEL_HAIKU` and `EFFORT_OPUS` / `EFFORT_SONNET` / `EFFORT_HAIKU`.

## Deploy on Netlify

1. Go to **app.netlify.com** (sign up free with GitHub if needed). Click **Add new project → Import an existing project → GitHub**.
2. Search for **DailyCommit** and click it.
3. Give the project a name (it becomes your URL, e.g. `dailycommit-cyberblu22.netlify.app`). **Leave the build settings alone**: `netlify.toml` sets base `web`, command `node scripts/build.mjs`, publish `dist`, and the functions folder.
4. Under **Environment variables → Add environment variables → Add key/value pairs**:
   - `ANTHROPIC_API_KEY` = your key from **platform.claude.com → API keys**. Tick **Contains secret values**.
   - `APP_PASSWORD` = a password of your choice (recommended: it stops strangers spending your API credit; the app asks for it once per browser).
5. Click **Deploy**. When it finishes, open the URL. The Today tab should load, and a hint should stream back.

If something fails: open the failed deploy, copy the error from the log, and paste it to `@agent-orchestrator` in Claude Code. Every push to `main` redeploys automatically, so adding a challenge, a knowledge file or a new agent updates the site.

## Run locally

```bash
cd web
node scripts/test.mjs                          # build + tests, no key needed
MOCK_CLAUDE=1 node scripts/dev.mjs             # UI with fake answers → http://localhost:8888
ANTHROPIC_API_KEY=sk-... node scripts/dev.mjs  # real answers
```
