# DailyCommit

**A daily software-engineering workout, coached by a team of AI agents.** Like chess.com's daily puzzle, but for engineering: one short challenge a day, rotating through five tracks:

| Track | You get | You practise |
|---|---|---|
| **Debug** | Code and a symptom | Finding the root cause and writing the regression test |
| **Review** | A pull request | Severity-labelled review comments a senior engineer would agree with |
| **QA** | A spec | Test design: partitions, boundaries, invalid input, properties |
| **Build** | A requirement | Small, readable, tested code and its trade-offs |
| **Audit** | A vague prompt + the AI-generated code it produced | Reading AI code critically (hallucinated APIs, ignored requirements, insecure defaults) and rewriting the prompt |

The coaches give **hints, not answers**: three graduated hints (each lowers the day's maximum score), then grading, then a full walkthrough once you submit. Your streak, Commit Rating and commit graph track the habit.

## The team (13 Claude Code agents)

Ada (head coach / orchestrator) · Rook (challenge designer) · Dex (debugging) · Priya (code review) · Quinn (QA) · Marcus (building) · Echo (AI code audit) · Iris (systems design) · Vera (security) · Sol (grader) · Tally (progress) · Jordan (interviews and career) · Forge (agent builder / meta agent)

In the web app you can talk to one coach, put several in the **Team Room** and have Ada combine their answers, or have Forge **create a new coach**.

## Repository

| Path | What's there |
|---|---|
| `docs/` | Research pack (learning science, debugging, review, QA, design, security, AI-generated code, Netlify architecture), roster, brains, decision log |
| `.claude/agents/` | The 13 agents (Claude Code subagents) |
| `.claude/skills/` | 19 shared skills |
| `knowledge/<agent>/` | Each agent's reference notes, with sources |
| `challenges/` | 30 daily challenges with answer keys (keys never reach the browser) |
| `web/` | The Netlify app: zero dependencies, one Netlify Function. See [web/README.md](web/README.md) |
| `CLAUDE.md` | How to use the team in Claude Code |

## Deploy

Import the repo in Netlify, add `ANTHROPIC_API_KEY` (and `APP_PASSWORD`), and deploy. Step by step: [web/README.md](web/README.md#deploy-on-netlify).

Built following Dr. Lee's guide *Build a team of synthetic employees with Claude Code* ([Experts21](https://github.com/fenago/Experts21)).
