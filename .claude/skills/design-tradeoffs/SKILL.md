---
name: design-tradeoffs
description: Small-system design checklist and how to reason about trade-offs. Use for design questions and interview prep.
---

# Design trade-offs

Source: `docs/05-engineering-and-design.md`.

Checklist: users and 2-3 core operations → data and lookup keys → rough numbers (requests/s, data size, read:write) → simplest design that works → what breaks first → next step (index, cache, queue, replica) → failure modes (timeouts, retries, idempotency, double submit).

Trade-off pairs to name: simple vs flexible (YAGNI), speed vs memory, consistency vs availability, sync vs async, build vs buy, duplication vs coupling.

Always say what you chose, what you gave up, and when you would change your mind.
