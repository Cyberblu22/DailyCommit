---
name: clean-code-heuristics
description: Naming, small functions, error handling, common code smells, complexity. Use when building or reviewing code.
---

# Clean code heuristics

- **Names say what, not how:** `active_users`, not `list2`. Booleans read as questions: `is_expired`.
- **Functions do one thing**; if describing it needs "and", split it.
- **Validate at the boundary, trust inside.** Raise specific exceptions; never `except:` bare; never swallow errors silently.
- **Avoid shared mutable state:** no mutable default arguments; copy before mutating inputs.
- **Common smells** (Fowler): long function, duplicated code, long parameter list, feature envy, primitive obsession, magic numbers.
- **State complexity** in one line: time and space, and the input size where it matters.
- **Simple first, optimise after measuring.**
