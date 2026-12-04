---
name: prompt-writing
description: Write precise prompts for code generation. Use when rewriting a vague prompt, writing challenges, or designing agents.
---

# Prompt writing (for code)

A prompt that produces trustworthy code states:

1. **Goal** in one sentence.
2. **Inputs and outputs** with types and one concrete example.
3. **Environment:** language and version, allowed libraries (or "standard library only").
4. **Edge cases and error behaviour:** what to do with empty, invalid, missing, huge input.
5. **Constraints:** performance, style, security (for example "parameterised queries only").
6. **Out of scope:** what *not* to add (no CLI, no caching, no retries).
7. **Definition of done:** tests to include or pass.

Keep one task per prompt. Prefer examples over adjectives ("case-insensitive: 'Bob' matches 'bob'" beats "handle case properly").
