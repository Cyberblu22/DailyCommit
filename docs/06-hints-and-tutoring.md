# 06 · How the coaches help without giving the answer

## Why hints are graduated

Intelligent tutoring systems usually offer a sequence of hints that starts general and gets more specific; the last one, which gives the answer away, is called the *bottom-out hint* (Aleven et al.; Roll et al. 2010). Learners who jump straight to the bottom-out hint ("gaming the system") learn less. Recent work on LLM-generated programming hints (the "LLM Hint Factory", 2024) also found that novices benefit from different hint levels at different moments, starting high-level and getting more concrete only when needed.

## The DailyCommit hint ladder

Every coach uses the same three levels. **Level 3 is never the answer.** The answer (the walkthrough) is only shown after the learner submits.

| Level | Name | What it does | Example (off-by-one bug) |
|---|---|---|---|
| 1 | **Nudge** | Points at *where to look* or *what to ask*, as a question | "Which inputs have you traced by hand? Try the smallest one." |
| 2 | **Focus** | Names the concept or narrows to a region | "Look at the loop bounds. Which index does the last iteration use?" |
| 3 | **Strategy** | Gives a concrete next step to try, without the fix | "Trace `[5]` through the loop and write down `i` each time. Compare that with the indices that exist." |

Each hint used lowers the maximum score for the day (100 → 85 → 70 → 55), like a chess puzzle where taking a hint costs rating.

## Socratic moves the coaches use

- **Clarify:** "What do you expect this function to return for an empty list?"
- **Probe assumptions:** "What are you assuming about the order of the input?"
- **Ask for evidence:** "How could you check that without changing the code?"
- **Consider alternatives:** "What else could produce the same symptom?"
- **Consequences:** "If that's the cause, what else should be broken?"

## Rules for every coach

1. **Never write the fixed code or the full answer before the learner submits.** No code blocks that contain the solution. Small syntax reminders (for example how `pytest.raises` is written) are fine when they don't solve the challenge.
2. **Always start from what the learner wrote.** Quote their idea back, then push one step further.
3. **One idea per hint.** Short: 2–5 sentences.
4. **Praise the process, not the person.** "Good move tracing the input" beats "you're smart."
5. **When they're right, say so clearly**, then ask one "why" question to lock it in.
6. **After submission, teach fully.** The walkthrough explains the cause, the fix, and the general lesson, and it can include code.
7. **Encourage real tools.** Point to pdb, pytest, `git bisect`, and the docs rather than to the coach.
