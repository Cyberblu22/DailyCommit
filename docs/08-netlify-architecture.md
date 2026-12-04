# 08 · What Netlify can run, and the architecture we chose

## What Netlify gives us

- **Static hosting** for HTML, CSS and JavaScript built from the repository.
- **A build step** that runs a command (here `node scripts/build.mjs`) on every push to `main`.
- **Netlify Functions**: server-side JavaScript that runs on request. We use the modern format (`export default async (req) => Response`) with a `config.path` so the function answers at `/api/*`.
- **Environment variables** set in the Netlify UI, available to functions as `process.env`, never shipped to the browser.
- **Time limits:** Netlify documents a 60-second execution limit for synchronous and streaming functions (some older accounts report 30 seconds). **Streaming** the answer back as it's generated keeps the page responsive and the call short.

## The architecture

```
repo (main) ──push──▶ Netlify build: node web/scripts/build.mjs
                         │ reads .claude/agents, .claude/skills, knowledge/, docs/, challenges/
                         ├─▶ web/dist/            static site + public team & challenge data (no prompts, no answer keys)
                         └─▶ web/netlify/lib/generated/server-data.mjs   system prompts + answer keys (server only)

browser ──POST /api/...──▶ Netlify Function (api.mjs) ──HTTPS stream──▶ Claude API
        ◀── NDJSON stream ─┘   (ANTHROPIC_API_KEY read here only)
```

## Decisions and why

| Decision | Why |
|---|---|
| **Zero npm dependencies** | Nothing to install or break at build time; the function calls the Claude API with Node's built-in `fetch` and parses the stream itself. |
| **Agents read at build time from `.claude/`** | The same agent files work in Claude Code *and* in the web app; editing an agent and pushing to main updates the site. |
| **Answer keys only on the server** | The browser never receives the daily solution, so the grader and hints can use it without spoiling it. |
| **Progress in `localStorage`** | Streaks, ratings and history need no database or accounts. Trade-off: progress lives in one browser. |
| **Streaming NDJSON** | Each line is `{"type":"text","text":"..."}`, then `{"type":"done"}` or `{"type":"error"}`. Easy to parse, survives proxies. |
| **Optional `APP_PASSWORD`** | Stops strangers spending the owner's API credit. |
| **Daily challenge chosen by date** | Everyone gets the same puzzle on the same day; no server state needed. |

## Environment variables

| Name | Required | Purpose |
|---|---|---|
| `ANTHROPIC_API_KEY` | yes | Claude API key, created at platform.claude.com |
| `APP_PASSWORD` | recommended | If set, the app asks for it before any agent call |
| `MODEL_OPUS`, `MODEL_SONNET`, `MODEL_HAIKU` | no | Override model IDs (defaults `claude-opus-5-5`, `claude-sonnet-5-5`, `claude-haiku-5-5`) |
