# Evaluation method

Sources: Hutto & Gilbert (2014), VADER: A Parsimonious Rule-based Model for Sentiment Analysis of Social Media Text, ICWSM · https://www.nltk.org/api/nltk.sentiment.vader.html · scikit-learn precision/recall definitions https://scikit-learn.org/stable/modules/model_evaluation.html#precision-recall-and-f-measures

- **Dev vs held-out**: we tuned the review lexicon by reading errors on `data/review-comment-tone.csv`; numbers on that file are optimistic. `data/review-comment-tone-heldout.csv` was written separately and is never used for tuning.
- **Labels**: kind / neutral / harsh. Neutral = factual review comments, including ones that describe serious problems ("blocking: SQL injection"). This is the hard class for VADER because technical words carry negative valence in its lexicon.
- **Metrics**: accuracy; precision and recall for harsh (precision = of the comments flagged harsh, how many really are; recall = of the harsh comments, how many were flagged).
- **First build result (CI, Dec 2026, dev set)**: plain VADER 62% accuracy, harsh precision 45%; domain-adapted 80%, harsh precision 72%, before adding the held-out set and the second round of technical words.
- **Limits**: 65 hand-written comments is a small sample by one author; real review comments vary more.
