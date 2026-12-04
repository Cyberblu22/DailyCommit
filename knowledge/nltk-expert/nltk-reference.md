# NLTK reference notes

Sources: https://www.nltk.org/api/nltk.sentiment.vader.html · https://www.nltk.org/howto/sentiment.html · https://www.nltk.org/data.html · https://www.nltk.org/api/nltk.tokenize.html · https://www.nltk.org/howto/collocations.html · NLTK source `nltk/sentiment/vader.py` (read December 2026)

## Data
- NLTK data (tokenizer models, corpora, lexicons) is separate from the code. Normally installed with `nltk.download()`; this repo vendors the exact files in `nltk_data/` and puts that folder first on `nltk.data.path`, so nothing downloads at build time or in the browser.
- `punkt_tab` is the tab-separated Punkt model that `sent_tokenize`/`word_tokenize` use in current NLTK versions.

## Tokenizing
- `sent_tokenize(text)` uses the Punkt sentence tokenizer; `word_tokenize(text)` splits sentences then applies the Treebank-style word tokenizer (contractions become separate tokens like "n't").

## Frequency and collocations
- `FreqDist(tokens)` counts tokens; `.most_common(n)`.
- `BigramCollocationFinder.from_words(words)`, `.apply_freq_filter(k)` to drop rare pairs, `.score_ngrams(BigramAssocMeasures().pmi)` ranks pairs by pointwise mutual information. PMI over-rewards rare pairs, hence the frequency filter.

## VADER (`nltk.sentiment.vader.SentimentIntensityAnalyzer`)
- Lexicon- and rule-based sentiment model (Hutto & Gilbert, 2014) designed for social-media text.
- `polarity_scores(text)` returns `neg`, `neu`, `pos` and a normalised `compound` in [-1, 1]. The VADER authors suggest compound ≥ 0.05 positive, ≤ -0.05 negative, otherwise neutral.
- Rules on top of the lexicon: ALL-CAPS emphasis, booster words ("very"), "but" shifting weight to the second clause, and negation (e.g. "never", "not") scaling the following sentiment words by a negative constant.
- Implementation detail that matters here (from the source): the negation and booster checks look at preceding words **that are not in the lexicon**. So adding "not"/"never" to the lexicon (even with value 0) disables negation for them.
- The lexicon is a plain dict (`sia.lexicon`), so domain adaptation is a dictionary update. Our code-review adaptation: technical words → 0, dismissive words added. Results in reports/nlp-evaluation.md.
