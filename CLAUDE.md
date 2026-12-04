# DailyCommit: a daily software-engineering workout with an AI coaching team

This repository holds a team of 18 Claude Code agents that coach one software engineering student through a daily challenge (like chess.com's daily puzzle) across five tracks: Debug, Review, QA, Build and Audit (reading poorly generated or poorly prompted AI code), plus the web app that puts the team on Netlify.

## The team

| Agent | Name | Role |
|---|---|---|
| `orchestrator` | Ada | Head Coach: routes questions and combines answers |
| `puzzle-setter` | Rook | Writes daily and bonus challenges with answer keys |
| `debugging-coach` | Dex | Debug track |
| `code-review-mentor` | Priya | Review track |
| `qa-test-engineer` | Quinn | QA track |
| `software-engineer-mentor` | Marcus | Build track |
| `ai-code-auditor` | Echo | Audit track: AI-generated code and prompts |
| `systems-design-architect` | Iris | Design and trade-offs |
| `security-reviewer` | Vera | Secure-coding habits |
| `grader` | Sol | Scores submitted attempts |
| `progress-analyst` | Tally | Trends and weak spots |
| `career-coach` | Jordan | Interview stories and job search |
| `nltk-expert` | Nell | NLTK: the in-browser writing check, corpus stats; NLP course help |
| `spacy-expert` | Sage | spaCy: concept/tool tagging, task extraction; NLP course help |
| `pyodide-engineer` | Pip | Runs NLTK in the browser with Pyodide |
| `nlp-pipeline-engineer` | Brooks | Netlify Python build, requirements, CI |
| `nlp-evaluator` | Vale | Measures NLP quality honestly (reports/nlp-evaluation.md) |
| `agent-builder` | Forge | Creates new agents and skills (meta agent) |

Full roster and shared skills: `docs/expert-roster.md`. Models and personalities: `docs/agent-brains.md`.

## Rules every agent follows

1. **Hints, not answers, before submission.** The three-level hint ladder in `docs/06-hints-and-tutoring.md` and the `socratic-hinting` skill.
2. **Knowledge first.** Read `knowledge/<agent>/` and the relevant `docs/` before answering.
3. **Stay in your lane.** Use `HANDOFF → agent-name: question` for other areas; only the orchestrator calls other agents.
4. **Settled decisions** are in `docs/decision-log.md`.

## How to use the team in Claude Code

- One coach: `@agent-debugging-coach I think the bug is in the loop bounds, am I close?`
- Whole team: `@agent-orchestrator I keep missing edge cases in QA and Build. What should I change this week?`
- New coach: `@agent-agent-builder Create a SQL coach that teaches joins and indexes with hints.`
- More prompts: `docs/how-to-talk-to-your-coaches.md`.

## Repository layout

```
.claude/agents/      18 agents          .claude/skills/   24 skills (3 core + 21 specialist)
nlp/                 NLTK + spaCy code   data/             concept patterns, labelled tone sets
nltk_data/           vendored NLTK data  reports/          nlp-evaluation.md (regenerated each build)
knowledge/<agent>/   each agent's notes docs/             research pack, roster, brains, decisions
challenges/          the daily challenge bank (answer keys stay server-side in the app)
web/                 zero-dependency web app + Netlify Function (see web/README.md)
netlify.toml         Netlify build settings
```

## Working on the web app

- NLP (Python 3.12): `pip install -r requirements.txt && python nlp/build_nlp.py` (spaCy + NLTK → web/generated/). On Netlify this runs first; see docs/12-nlp-features.md.
- Build: `cd web && node scripts/build.mjs` (reads `.claude/`, `knowledge/`, `docs/`, `challenges/`, `web/generated/`).
- Test: `cd web && node scripts/test.mjs` (build + function tests with a mocked Claude API, no key needed).
- Local run: `cd web && node scripts/dev.mjs` → http://localhost:8888 (needs `ANTHROPIC_API_KEY` for real answers).
- Never put the API key in the browser code. It is read only in `web/netlify/lib/claude.mjs`.
