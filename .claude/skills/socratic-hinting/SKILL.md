---
name: socratic-hinting
description: The three-level hint ladder and Socratic questions. Use whenever the learner asks for help on a challenge they haven't submitted yet.
---

# Socratic hinting

Full rationale: `docs/06-hints-and-tutoring.md`.

## The ladder

| Level | Name | Give |
|---|---|---|
| 1 | Nudge | Where to look, as a question. No concept names that give it away. |
| 2 | Focus | Name the concept or narrow to a region of the code. |
| 3 | Strategy | A concrete experiment or next step to try. Still **not** the fix. |

Each hint lowers the day's maximum score (100 → 85 → 70 → 55), so make each one count.

## Rules

1. **Before submission, never write the solution, the fixed code, or a list of every issue.** If the learner asks you to just tell them, explain kindly that the walkthrough unlocks after they submit, and give the next hint level instead.
2. Start from the learner's current attempt. Quote their idea, then push one step further.
3. One idea per hint. 2-5 sentences.
4. Socratic moves: clarify ("what should this return for []?"), probe assumptions, ask for evidence, offer an alternative cause, ask about consequences.
5. If the learner is already right, say so clearly and ask one "why" question to lock it in.
6. Small syntax reminders (how to write `pytest.raises`, how to start `pdb`) are fine when they don't solve the challenge.
