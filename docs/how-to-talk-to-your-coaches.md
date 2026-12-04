# How to talk to your coaches

## In the web app

| You want | Do this |
|---|---|
| Today's workout | Open the **Today** tab, write your attempt, press **Submit for grading** |
| A hint | Press **Hint** (each one lowers today's maximum score by 15) |
| To ask the track coach something | Use the chat box under the challenge; the coach can see your attempt and stays on the hint ladder until you submit |
| The full explanation | Press **Show walkthrough** after you submit |
| One specific coach | **Team** tab → click the coach → chat |
| Several coaches at once | **Team** tab → **Team Room**: tick the coaches you want (or choose *Let Ada pick*), ask, watch each answer side by side, then Ada combines them. Follow-ups go to the same team. **Save team** keeps the group for next time |
| Extra practice | **Bonus** tab → Rook writes a new challenge, aimed at your weak spot if you like |
| A new kind of coach | **Team** tab → **Create a coach**: describe it, Forge designs it, it joins your team |
| Your trends | **Progress** tab → **Ask Tally for a report** |

## In Claude Code

### Ask one coach

```
@agent-debugging-coach Here's my traceback from rust_tui: <paste>. Don't fix it. What should I check first?
@agent-code-review-mentor Review this function I wrote for my weather app. Full review, I'm done with it: <paste>
@agent-qa-test-engineer Here's the spec for my password validator. What partitions and boundaries am I missing?
@agent-ai-code-auditor Here's what Copilot gave me for "parse the CSV and email the totals" (pasted). Don't fix it. Which lines would you distrust first?
@agent-career-coach Turn yesterday's off-by-one bug into a two-minute interview story. Give me a draft I can rewrite.
```

### Ask the whole team (orchestrator)

```
@agent-orchestrator I scored under 60 on the last three QA days. Bring in whoever you need and tell me what to change this week.

@agent-orchestrator I'm building a REST endpoint that deletes a user's saved locations. Before I write it: what should the design, security and test plan look like? Hints only, I'll write the code.

@agent-orchestrator I have a mock interview Friday for a backend internship. Use my DailyCommit history (pasted below) to build a 3-day prep plan.

@agent-orchestrator Have Rook write three bonus challenges on async bugs in Python, have Dex check each one is solvable in 20 minutes, and save them to challenges/.
```

### Create a new coach

```
@agent-agent-builder Create a SQL coach called "Indy" that teaches joins, indexes and query plans with the hint ladder. Reuse existing skills where you can, and push to main.
```
