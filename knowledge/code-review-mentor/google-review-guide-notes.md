# Notes: Google engineering practices, code review

Sources: https://google.github.io/eng-practices/review/reviewer/standard.html · https://google.github.io/eng-practices/review/reviewer/looking-for.html · https://google.github.io/eng-practices/review/reviewer/comments.html · https://google.github.io/eng-practices/review/developer/small-cls.html

- **The standard:** approve once the change definitely improves overall code health, even if it isn't perfect. There's no "perfect" code, only better code.
- **What to look for (in order):** design, functionality, complexity, tests, naming, comments, style, consistency, documentation, every line, context, good things.
- **Over-engineering** is a complexity problem: solve today's problem, not a speculative future one.
- **Comments:** be courteous, explain the reasoning, balance pointing out problems with letting the author decide the fix, and label non-blocking points (the guide uses "Nit:", "Optional:", "FYI:").
- **Small CLs:** small changes are reviewed faster and more thoroughly, are less likely to introduce bugs, and are easier to roll back.
- **Praise:** call out good practice; reviews are also mentoring.
