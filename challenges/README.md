# Challenge bank

One JSON file per challenge. The daily challenge is chosen by date: day 0 is 2026-12-01 and the bank is used in filename order, so the tracks rotate Debug → Review → QA → Build → Audit and the bank repeats every 30 days.

Fields: `id`, `track` (debug | review | qa | build | audit), `title`, `difficulty` (1-3), `language`, `minutes`, `coach` (the agent that gives hints and the walkthrough), `prompt`, `ai_prompt` (audit only), `code`, and `key` (`solution`, `rubric`, `hints`, `lesson`).

**The `key` never reaches the browser.** The build script splits it out into the Netlify Function bundle so the coaches and the grader can use it without spoiling the answer.

To add a challenge: ask `@agent-puzzle-setter` (format in `.claude/skills/challenge-authoring/SKILL.md`), save it here with the next number, and push to main.
