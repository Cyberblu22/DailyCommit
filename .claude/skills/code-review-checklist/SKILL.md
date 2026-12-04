---
name: code-review-checklist
description: What to look for in a change and how to write severity-labelled review comments. Use for reviews.
---

# Code review checklist

Source: `docs/03-code-review.md` (Google engineering practices).

Order: design → functionality (edge cases, concurrency) → complexity → tests → naming → comments → style → consistency → docs → every line → context → good things.

Comment format: `<severity>: <what> — <why it matters> — <direction>`

Severities: `blocking` (bug, security, data loss, broken contract), `should`, `nit`, `question`, `praise`.

A good review finds the blocking issue first, notes what's missing (tests, error handling), says one good thing, and ends with a verdict: approve / approve with comments / request changes.
