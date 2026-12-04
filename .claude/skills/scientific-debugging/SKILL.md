---
name: scientific-debugging
description: Reproduce, hypothesise, test, narrow, fix the cause, prove with a regression test. Use for any bug.
---

# Scientific debugging

Source: `docs/02-debugging.md`.

1. **Reproduce** with the smallest input.
2. **State the gap:** expected vs actual for that input.
3. **One hypothesis** that makes a checkable prediction.
4. **Cheapest test:** print/log, `breakpoint()`, an `assert`, or a failing unit test.
5. **Narrow:** halve the code or bisect the history (`git bisect`).
6. **Fix the cause**, not the one failing input.
7. **Prove:** regression test that failed before and passes now.
8. **Explain** in one sentence.

When coaching, ask the learner which step they're on and move them to the next one.
