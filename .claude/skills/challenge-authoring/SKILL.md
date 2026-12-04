---
name: challenge-authoring
description: Write a daily or bonus challenge with one planted lesson, an answer key, hints and a rubric. Use when creating challenges.
---

# Challenge authoring

## Shape of a good challenge

- **One lesson.** Plant one main bug, flaw or ambiguity. A second, smaller issue is allowed on difficulty 3.
- **Fits 15-25 minutes** without running the code. 10-35 lines of code, or a spec of 5-12 lines.
- **Realistic.** Names and domains from real work (invoices, sensors, sessions, inventory, logs, rate limits), not `foo`/`bar`.
- **Self-contained.** Everything needed is in the prompt and code.
- **Clear deliverable.** The prompt says exactly what a complete answer contains.

## Tracks

| Track | Learner gets | Complete answer |
|---|---|---|
| debug | Code plus a symptom or failing example | Root cause, line, triggering input, fix, regression test |
| review | A pull request (description + diff-like code) | Severity-labelled comments, the blocking issue first, verdict |
| qa | A spec (and sometimes an implementation) | Test cases by technique, inputs and expected results, spec questions |
| build | A requirement with examples | Working code, edge cases, complexity, tests |
| audit | A vague prompt (`ai_prompt`) and the AI-generated code it produced | Ranked issues tied to lines and to the prompt, hallucinations named, prompt-vs-model blame, rewritten prompt |

## Difficulty

1 = one obvious-once-seen issue; 2 = needs tracing or a concept (closures, aliasing, boundaries); 3 = subtle (concurrency, time zones, security) or two interacting issues.

## Answer key

- `solution`: the full answer a senior engineer would give.
- `rubric`: 4-6 checkable items, roughly equal weight, phrased as "Identifies ...", "Explains ...", "Proposes ...".
- `hints`: three strings following the ladder in `socratic-hinting`; the third is a strategy, never the fix.
- `lesson`: one sentence the learner should remember.

Output format: see the puzzle-setter agent file.
