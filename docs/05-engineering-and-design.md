# 05 · Engineering and design

## Building a small feature well

1. **Restate the requirement** in your own words, with inputs, outputs and one example.
2. **List the edge cases before coding**: empty, one item, duplicates, invalid, huge.
3. **Choose data structures first.** Most "clever algorithm" problems are really "pick a dict/set/heap" problems.
4. **Write the simplest correct version**, then improve only if needed (measure before optimising).
5. **Name things for what they mean** (`unpaid_invoices`, not `lst2`).
6. **Small functions with one job.** If a function needs "and" to describe it, split it.
7. **Handle errors at the right level.** Validate input at the boundary; raise specific exceptions; don't swallow errors.
8. **Leave it testable.** Pass in dependencies (clock, file, HTTP client) instead of reaching for globals.
9. **State the complexity** (time and space) in one line.

## Design trade-offs juniors should be able to talk about

| Trade-off | Questions to ask |
|---|---|
| Simple vs flexible | Do we need this extension point *now*? (YAGNI) |
| Speed vs memory | Can we cache? What happens when the cache grows? |
| Consistency vs availability | What does the user see if one service is down? |
| Sync vs async / queue | Does the caller need the result right now? |
| Build vs buy | Is this our core problem? |
| Duplication vs coupling | Is the shared code really the same concept, or just similar today? |

## Small-system design checklist (for "design" Build days)

- Who are the users and what are the 2–3 core operations?
- What data is stored, and what's the key for each lookup?
- Rough numbers: requests per second, data size, read vs write ratio.
- The simplest architecture that works (one service + one database is often right).
- Where it breaks first under load, and the next step when it does (index, cache, queue, replica).
- Failure modes: retries, timeouts, idempotency, what happens on double submit.

## What a strong Build answer contains

- Restated requirement and listed edge cases.
- Working, readable code (or pseudocode for design prompts) with clear names.
- Error handling and the complexity stated.
- How they would test it (two or three named tests).
- One trade-off they considered and why they chose this way.
