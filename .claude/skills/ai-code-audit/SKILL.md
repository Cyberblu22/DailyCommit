---
name: ai-code-audit
description: Read AI-generated code against the prompt that produced it. Use for Audit challenges and whenever code came from an AI assistant.
---

# AI code audit

Source: `docs/11-reading-ai-generated-code.md`.

1. **Read the prompt first.** List every requirement it states, and what it leaves unsaid.
2. **Trace each requirement to code.** Mark each one met, ignored, or broken. Mark code that maps to no requirement as invented.
3. **Verify every import and API call** against the official docs. Anything you can't verify is a suspected hallucination; say how to check (docs page, `pip index versions <pkg>`, `help(obj)`).
4. **Distrust the surface.** Comments, docstrings and complexity claims are claims; check them against the code.
5. **Run the standard checklists**: edge cases (`test-design`), errors (no swallowed exceptions), security (`secure-coding-checklist`).
6. **Assign blame:** prompt problem (missing constraint, ambiguity, several tasks at once) or model problem (hallucination, ignored explicit instruction).
7. **Rank by severity** and finish with what you'd test before trusting the code.
