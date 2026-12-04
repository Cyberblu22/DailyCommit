# 12 · NLP in DailyCommit: NLTK + spaCy on Netlify

*Research for the NLP final: the use case, what each library does best for it, and what Netlify can actually run.*

## The use case

DailyCommit's learner writes in English every day: bug explanations, code review comments, test plans, AI-code audits. Two NLP questions make the app more useful:

1. **"How does my writing come across?"** Before submitting, is a review comment harsh or kind, does the answer explain *why*, does it hedge? → **NLTK**, live in the browser, on the learner's own text.
2. **"What is this challenge about, and what have I practised?"** Which tools and concepts each challenge involves, what the prompt actually asks for, and which concepts the learner has covered over time. → **spaCy**, at build time, over the challenge bank and the coaches' knowledge.

## What NLTK does best here

| NLTK piece | Used for |
|---|---|
| `sent_tokenize` / `word_tokenize` (Punkt, Treebank) | Splitting answers into sentences (or review comments into lines) and words |
| Stopwords corpus + `FreqDist` | Top content words in an answer; top words across the coaches' knowledge |
| `BigramCollocationFinder` + PMI | Recurring phrases in the team's knowledge ("git bisect", "edge cases", "hint ladder") |
| VADER `SentimentIntensityAnalyzer` | Tone of each review comment; **domain-adapted** so technical words (crash, injection, kill) don't read as anger |

NLTK is pure Python, so it also runs in the browser through Pyodide: the learner's draft never leaves their machine.

## What spaCy does best here

| spaCy piece | Used for |
|---|---|
| `en_core_web_sm` pipeline (tagger, parser, lemmatizer, NER) | Parsing challenge prompts and documents |
| **EntityRuler** before `ner`, `TOOL` and `CONCEPT` labels (`data/concept_patterns.jsonl`) | Finding tools (pytest, Flask, pandas…) and concepts (SQL injection, off-by-one, race condition…) reliably in technical text |
| Dependency parse (`dep_`, `tag_`, children) | Turning a prompt into a checklist: imperative verb → object ("find → root cause", "give → regression test") |
| Noun chunks + lemmas | Topic phrases for each challenge |
| Statistical NER (ORG/PRODUCT) | Named things the rules don't cover, shown separately on the Lab page |

spaCy cannot run in the browser (it depends on compiled extensions with no WebAssembly build), and Netlify Functions can't run Python, so spaCy runs **once per deploy** in the build.

## What Netlify can and can't run

| Need | Netlify? |
|---|---|
| Python during the build (`PYTHON_VERSION`, auto-installed `requirements.txt`) | **Yes** |
| Python per request (Functions) | **No**: Functions are JavaScript/TypeScript or Go |
| Static files (JSON results, Pyodide runtime, NLTK data) | **Yes** |
| JavaScript Functions calling the Claude API (the coaches) | **Yes** (streaming, ~60 s limit) |
| Python in the browser | **Yes, via Pyodide** (WebAssembly), served as static files |

## The architecture

```
Netlify build
  1. pip install -r requirements.txt            nltk 3.10.4, spacy 3.8.18, en_core_web_sm 3.8.0
  2. python nlp/build_nlp.py                    spaCy: tools, concepts, tasks per challenge; corpus entities
                                                NLTK: corpus words, collocations, tone evaluation, sample outputs
                                                → web/generated/nlp-public.json (site) + nlp-private.json (server only)
  3. node web/scripts/build.mjs                 site + agents + challenges; answer-key concepts stay server-side
  4. python web/scripts/fetch_pyodide.py        pinned Pyodide + NLTK wheel → web/dist/pyodide/

Browser
  "Check my writing" → Web Worker → Pyodide → nlp/writing_analyzer.py (the SAME file as step 2) → tips
  Challenge card     → spaCy tasks + tools (from step 2)
  After grading      → spaCy concepts for that challenge (from the server) → Progress concept map
  Language Lab       → corpus stats + evaluation (from step 2) + live NLTK box
```

## Dataset

The corpus is the app's own content, which is exactly what the features run on: 30 challenges (prompts, code, answer keys), 11 research documents, and the coaches' knowledge notes. For evaluation we wrote two small labelled sets of code-review comments (kind / neutral / harsh): a dev set used for tuning and a held-out set never used for tuning. No public dataset of labelled review-comment *tone* fits this use case closely enough, so the limits of a small, single-author set are stated in `reports/nlp-evaluation.md`.

## Sources
- NLTK: https://www.nltk.org/api/nltk.sentiment.vader.html · https://www.nltk.org/data.html · https://www.nltk.org/howto/collocations.html
- spaCy: https://spacy.io/usage/rule-based-matching · https://spacy.io/api/entityruler · https://spacy.io/usage/linguistic-features
- Pyodide: https://pyodide.org/en/stable/usage/packages-in-pyodide.html · https://pyodide.org/en/stable/usage/api/js-api.html
- Netlify: https://docs.netlify.com/build/configure-builds/available-software-at-build-time/ · https://answers.netlify.com/t/not-able-to-deploy-python-script-on-netlify-functions/89550
- Reference app for this assignment: https://github.com/fenago/NLPFinal
