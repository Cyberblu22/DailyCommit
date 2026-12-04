# Vendored NLTK data

The exact NLTK data files the app needs, committed so neither the Netlify build nor the browser ever calls `nltk.download()`:

| File | Used for | Source |
|---|---|---|
| `tokenizers/punkt_tab/english/*` | `sent_tokenize` / `word_tokenize` | NLTK data (punkt_tab) |
| `corpora/stopwords/english` | stopword removal | NLTK data (stopwords) |
| `sentiment/vader_lexicon.zip` | VADER tone scores | VADER (Hutto & Gilbert 2014), via NLTK data |

Downloaded from https://www.nltk.org/nltk_data/ (same set as the course reference repo fenago/NLPFinal). The build copies them into `web/dist/nltk_data/` so the in-browser NLTK (Pyodide) reads them from the same origin.
