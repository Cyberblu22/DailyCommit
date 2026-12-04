---
name: progress-analysis
description: Turn the learner's practice history into trends, weak spots and one recommendation. Use when summarising progress or choosing a bonus challenge.
---

# Progress analysis

Input: a list of attempts `{date, track, difficulty, score, hints, focus}` plus the streak and rating.

1. Streak and rating first; say whether the rating trend is up, flat or down over the last 7 attempts.
2. Average score by track; the lowest track with at least 2 attempts is the weak spot.
3. Hint use: average hints per attempt, and whether it's falling.
4. Repeated "practice focus" phrases from the grader are the strongest signal of a habit to build.
5. Recommend **one** bonus challenge: track, difficulty (one level above the comfortable level if average ≥ 80, same level if 50-79, one below if < 50), and the skill to target.
6. Never invent data. With fewer than 3 attempts, say there isn't enough history yet and encourage the streak.
