# spaCy reference notes

Sources: https://spacy.io/usage/rule-based-matching · https://spacy.io/api/entityruler · https://spacy.io/usage/linguistic-features · https://spacy.io/models/en · https://spacy.io/usage/processing-pipelines

## Pipelines and models
- `spacy.load("en_core_web_sm")` loads a small English pipeline trained on web text: `tok2vec, tagger, parser, attribute_ruler, lemmatizer, ner` (confirmed in our CI log with spaCy 3.8.18 and en_core_web_sm 3.8.0).
- `nlp.pipe(texts, batch_size=…)` processes many texts efficiently.

## EntityRuler
- Rule-based named entities from token patterns or phrase patterns: `{"label": "TOOL", "pattern": "pytest", "id": "pytest"}`.
- Add with `nlp.add_pipe("entity_ruler", before="ner")`: placed **before** `ner`, the model sees the rule spans as fixed and labels around them; placed after, it only fills gaps the model left.
- `phrase_matcher_attr: "LOWER"` makes phrase patterns case-insensitive. `id` groups variants; read it back with `ent.ent_id_`.

## Linguistic features
- `token.pos_` (coarse part of speech), `token.tag_` (fine-grained; `VB` = base-form verb, typical of imperatives), `token.dep_` (dependency label: `ROOT`, `nsubj`, `dobj`, `conj`, `compound`, `amod`, …), `token.children`, `token.conjuncts`, `token.lemma_`.
- `doc.noun_chunks`: base noun phrases ("the short battery life").
- `doc.ents`: named entities with `label_` (ORG, PRODUCT, PERSON, GPE…).

## Limits to explain in a report
- Small models make parsing mistakes on technical text (code identifiers as nouns or verbs).
- Statistical NER misses domain terms, which is why a rule layer (EntityRuler) is used for tools and concepts.
