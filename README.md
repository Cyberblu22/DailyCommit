# DailyCommit

**A daily software-engineering workout, coached by a team of AI agents.** Like chess.com's daily puzzle, but for engineering: one short challenge a day, rotating through five tracks:

| Track | You get | You practise |
|---|---|---|
| **Debug** | Code and a symptom | Finding the root cause and writing the regression test |
| **Review** | A pull request | Severity-labelled review comments a senior engineer would agree with |
| **QA** | A spec | Test design: partitions, boundaries, invalid input, properties |
| **Build** | A requirement | Small, readable, tested code and its trade-offs |
| **Audit** | A vague prompt + the AI-generated code it produced | Reading AI code critically (hallucinated APIs, ignored requirements, insecure defaults) and rewriting the prompt |

## NLP (the course final): NLTK + spaCy

| Feature | Library | Where it runs |
|---|---|---|
| **Check my writing**: tone of each review comment (VADER, tuned for code review), hedging, "explains why", severity labels, top words | **NLTK** | Live in your browser via Pyodide (nothing is sent to a server) |
| **What the prompt asks for**: verb → object checklist from the dependency parse; tools via a custom EntityRuler | **spaCy** | Netlify build |
| **Concepts in this challenge** (revealed after you submit) and the **Concepts you've practised** map | **spaCy** | Netlify build (kept server-side until you submit) |
| **Language Lab**: corpus word frequencies and PMI collocations, spaCy tools/concepts, and an honest tone-accuracy evaluation (dev + held-out) | NLTK + spaCy | Netlify build + browser |

Details: [docs/12-nlp-features.md](docs/12-nlp-features.md) · evaluation: `reports/nlp-evaluation.md` (regenerated every build).

The coaches give **hints, not answers**: three graduated hints (each lowers the day's maximum score), then grading, then a full walkthrough once you submit. Your streak, Commit Rating and commit graph track the habit.

## The team (18 Claude Code agents)

Ada (head coach / orchestrator) · Rook (challenge designer) · Dex (debugging) · Priya (code review) · Quinn (QA) · Marcus (building) · Echo (AI code audit) · Iris (systems design) · Vera (security) · Sol (grader) · Tally (progress) · Jordan (interviews and career) · **Nell (NLTK expert)** · **Sage (spaCy expert)** · Pip (Pyodide engineer) · Brooks (NLP pipeline engineer) · Vale (NLP evaluator) · Forge (agent builder / meta agent)

In the web app you can talk to one coach, put several in the **Team Room** and have Ada combine their answers, or have Forge **create a new coach**.

## Repository

| Path | What's there |
|---|---|
| `docs/` | Research pack (learning science, debugging, review, QA, design, security, AI-generated code, Netlify architecture), roster, brains, decision log |
| `.claude/agents/` | The 18 agents (Claude Code subagents), including `nltk-expert` and `spacy-expert` |
| `.claude/skills/` | 24 shared skills |
| `nlp/` | `writing_analyzer.py` (NLTK, build + browser), `spacy_concepts.py` (spaCy, build), `build_nlp.py` |
| `data/` | EntityRuler patterns, labelled review-comment tone sets (dev + held-out), writing samples |
| `nltk_data/` | Vendored NLTK data (Punkt, stopwords, VADER lexicon) |
| `knowledge/<agent>/` | Each agent's reference notes, with sources |
| `challenges/` | 30 daily challenges with answer keys (keys never reach the browser) |
| `web/` | The Netlify app: zero dependencies, one Netlify Function. See [web/README.md](web/README.md) |
| `CLAUDE.md` | How to use the team in Claude Code |

## Deploy

Import the repo in Netlify, add `ANTHROPIC_API_KEY` (and `APP_PASSWORD`), and deploy. Netlify installs `requirements.txt` (NLTK, spaCy, en_core_web_sm) and runs `netlify.toml`'s three steps: `python nlp/build_nlp.py` → `node web/scripts/build.mjs` → `python web/scripts/fetch_pyodide.py`. Step by step: [web/README.md](web/README.md#deploy-on-netlify).

Built following Dr. Lee's guide *Build a team of synthetic employees with Claude Code* ([Experts21](https://github.com/fenago/Experts21)).
