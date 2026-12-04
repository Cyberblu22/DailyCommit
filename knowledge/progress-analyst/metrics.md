# Metrics the app tracks

Stored per attempt in the browser: `date`, `challengeId`, `track`, `difficulty`, `score` (after hint cap), `hints` (0-3), `focus` (the grader's practice focus).

- **Streak:** consecutive days (local time) with at least one submitted daily attempt. Today not yet attempted does not break the streak until the day ends.
- **Commit Rating:** starts at 800. After each graded daily: `rating += round((score - 60) / 4 * (1 + (difficulty - 1) * 0.25))`, floor 100.
- **Track averages:** mean score per track over the last 10 attempts in that track.
