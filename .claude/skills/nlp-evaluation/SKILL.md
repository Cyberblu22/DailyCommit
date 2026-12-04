---
name: nlp-evaluation
description: Measure NLP quality honestly. Use when reporting or improving the tone check or tagging.
---

# NLP evaluation

1. Keep two labelled sets: **dev** (`data/review-comment-tone.csv`, used while tuning) and **held-out** (`data/review-comment-tone-heldout.csv`, never used for tuning). Report both; trust held-out.
2. Report accuracy plus **precision and recall for "harsh"**: a false harsh flag teaches the learner the wrong lesson, so precision matters most.
3. Always list real errors with their text, label and prediction.
4. Compare against the baseline (plain VADER) so every change shows its effect.
5. For spaCy tagging, report coverage (challenges with ≥1 concept / task) and spot-check examples; name the limits (small model, hand-written patterns).
6. The build regenerates `reports/nlp-evaluation.md` on every deploy; the Language Lab page shows the same numbers.
