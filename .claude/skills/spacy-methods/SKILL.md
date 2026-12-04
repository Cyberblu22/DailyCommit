---
name: spacy-methods
description: How this repo uses spaCy. Use when changing nlp/spacy_concepts.py or concept patterns, or answering spaCy questions.
---

# spaCy methods

File: `nlp/spacy_concepts.py` (build time only; spaCy has no WebAssembly build).

- `spacy.load("en_core_web_sm")` (pinned 3.8.0 wheel in `requirements.txt`).
- **EntityRuler** added with `nlp.add_pipe("entity_ruler", before="ner", config={"phrase_matcher_attr": "LOWER"})` so rule spans win and the statistical NER respects them; patterns in `data/concept_patterns.jsonl` with labels `TOOL` and `CONCEPT` and an `id` (read back as `ent.ent_id_`) that normalises variants.
- **Tasks** from the dependency parse: a `VERB` with tag `VB`, no subject, dep `ROOT`/`conj` (imperative), or a verb whose `nsubj` lemma is "answer"; paired with its `dobj` (+ conjuncts) and the object's compound/amod modifiers.
- **Aspects**: `doc.noun_chunks`, dropping determiners/pronouns, lemmatised.
- **Spoiler rule**: concepts from the answer key are server-only and revealed with the grade; only tools and tasks from the public prompt are shown before solving.
- To add a concept: add lines to the JSONL (one per surface form, same `id`), push, and read the coverage lines in `reports/nlp-evaluation.md`.
