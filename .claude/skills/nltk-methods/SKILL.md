---
name: nltk-methods
description: How this repo uses NLTK. Use when changing nlp/writing_analyzer.py or answering NLTK questions.
---

# NLTK methods

File: `nlp/writing_analyzer.py` (runs in the Netlify build AND in the browser via Pyodide; keep it Pyodide-safe).

- **Data never downloads**: `configure(path)` puts the vendored `nltk_data/` first on `nltk.data.path` (Punkt `punkt_tab`, `stopwords`, `vader_lexicon.zip`).
- **Tokenizing**: `sent_tokenize` (Punkt) per line, `word_tokenize` (Treebank) per unit, lowercased. Code lines and fenced blocks are stripped first.
- **Stopwords + FreqDist**: content words = alphabetic tokens not in English stopwords + a small domain list.
- **Collocations**: `BigramCollocationFinder.from_words` + `apply_freq_filter(3)` + PMI.
- **VADER**: `SentimentIntensityAnalyzer().polarity_scores(text)["compound"]`; ≥ 0.05 kind, ≤ -0.05 harsh, else neutral (the VADER authors' thresholds).
- **Domain adaptation**: technical words (crash, injection, kill, error, empty, avoid…) set to 0 in `sia.lexicon`; dismissive review words added. **Never add negation words (no, not, never) to the lexicon**: VADER's negation rule only fires for words *absent* from the lexicon.
- **Parity**: floats rounded to 3 decimals; `web/scripts/test-pyodide.mjs` asserts the browser output equals the build output for `data/writing-samples.json`.
- After any change, check `reports/nlp-evaluation.md` (dev and held-out tone accuracy).
