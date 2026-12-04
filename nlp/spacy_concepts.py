"""spaCy analysis for the Netlify build (never runs in the browser: spaCy has no WebAssembly build).

Owner: spacy-expert. Reviewers: nlp-pipeline-engineer, nlp-evaluator.

What it extracts from a challenge or a document:
- **Tools** (``TOOL``) and **concepts** (``CONCEPT``) with an EntityRuler loaded from
  ``data/concept_patterns.jsonl``. The ruler sits **before** ``ner`` so the statistical model
  respects its spans; patterns match on ``LOWER`` so "SQL Injection" and "sql injection" agree.
- **Named things** the statistical model finds (``ORG``/``PRODUCT``), lightly filtered.
- **Tasks**: what a challenge prompt asks for, read from the dependency parse. An imperative verb
  (tag ``VB`` with no subject) or a verb whose subject is "answer" ("A complete answer names the
  line") paired with its direct object: "find → root cause", "name → line".
- **Aspects**: noun chunks reduced to lemmas without determiners or pronouns.
"""
from __future__ import annotations

import json
from collections import Counter
from pathlib import Path

import spacy
from spacy.language import Language
from spacy.tokens import Doc, Span, Token

MODEL = "en_core_web_sm"
_SKIP_DEPS = {"det", "poss", "predet", "nummod", "punct", "prep", "relcl", "acl"}
_BAD_ASPECTS = {"answer", "thing", "way", "lot", "one", "line", "code", "example", "case"}


def load_patterns(path: str | Path) -> list[dict]:
    return [json.loads(l) for l in Path(path).read_text(encoding="utf-8").splitlines() if l.strip()]


def build_nlp(patterns_path: str | Path, model: str = MODEL) -> Language:
    nlp = spacy.load(model)
    ruler = nlp.add_pipe("entity_ruler", before="ner", config={"phrase_matcher_attr": "LOWER", "validate": True})
    with nlp.select_pipes(enable=[]):  # LOWER phrase patterns only need the tokenizer
        ruler.add_patterns(load_patterns(patterns_path))
    return nlp


def _ent_key(ent: Span) -> str:
    return ent.ent_id_ or ent.text.lower()


def ruler_entities(doc: Doc, label: str) -> list[str]:
    seen, out = set(), []
    for ent in doc.ents:
        if ent.label_ == label and _ent_key(ent) not in seen:
            seen.add(_ent_key(ent))
            out.append(_ent_key(ent))
    return out


def model_entities(doc: Doc) -> list[str]:
    """ORG/PRODUCT spans from the statistical model, skipping ruler spans and obvious noise."""
    out, seen = [], set()
    for ent in doc.ents:
        if ent.ent_id_ or ent.label_ not in ("ORG", "PRODUCT"):
            continue
        t = ent.text.strip()
        if len(t) < 3 or "\n" in t or not any(c.isalpha() for c in t) or t.lower() in seen:
            continue
        if not t[0].isupper():
            continue
        seen.add(t.lower())
        out.append(t)
    return out


def _phrase(tok: Token) -> str:
    """Compact object phrase: the token's left modifiers (compounds/adjectives) plus the token."""
    words = [c for c in tok.lefts if c.dep_ in ("compound", "amod") and c.pos_ in ("NOUN", "ADJ", "PROPN")]
    return " ".join([w.lower_ for w in words] + [tok.lemma_.lower() if tok.pos_ == "NOUN" else tok.lower_])


def tasks(doc: Doc) -> list[str]:
    out = []
    for tok in doc:
        if tok.pos_ != "VERB":
            continue
        subj = [c for c in tok.children if c.dep_ in ("nsubj", "nsubjpass")]
        imperative = tok.tag_ == "VB" and not subj and tok.dep_ in ("ROOT", "conj") and not any(c.dep_ == "aux" for c in tok.children)
        answer_verb = any(s.lemma_.lower() == "answer" for s in subj)
        if not (imperative or answer_verb):
            continue
        objs = [c for c in tok.children if c.dep_ in ("dobj", "obj")]
        for o in objs:
            out.append(f"{tok.lemma_.lower()} → {_phrase(o)}")
            out.extend(f"{tok.lemma_.lower()} → {_phrase(c)}" for c in o.conjuncts if c.pos_ in ("NOUN", "PROPN"))
    seen, uniq = set(), []
    for t in out:
        if t not in seen:
            seen.add(t)
            uniq.append(t)
    return uniq[:8]


def aspects(doc: Doc) -> list[str]:
    out = []
    for chunk in doc.noun_chunks:
        toks = [t for t in chunk if t.dep_ not in _SKIP_DEPS and t.pos_ not in ("PRON", "DET", "NUM")]
        if not toks:
            continue
        lemma = " ".join(t.lemma_.lower() for t in toks).strip()
        if lemma and lemma not in _BAD_ASPECTS and any(c.isalpha() for c in lemma) and len(lemma) > 2:
            out.append(lemma)
    return out


def analyze_challenge(nlp: Language, ch: dict) -> dict:
    """Public tags (safe to show before solving) and private concepts (shown after submission)."""
    prompt_doc = nlp(" ".join(filter(None, [ch.get("title", ""), ch.get("prompt", ""), ch.get("ai_prompt", "")])))
    code_doc = nlp(ch.get("code", ""))
    key = ch.get("key", {})
    key_doc = nlp(" ".join([key.get("solution", ""), key.get("lesson", ""), " ".join(key.get("rubric", []))]))
    tools = []
    for d in (prompt_doc, code_doc):
        tools += [t for t in ruler_entities(d, "TOOL") if t not in tools]
    concepts_after = [c for c in ruler_entities(key_doc, "CONCEPT")]
    for t in ruler_entities(key_doc, "TOOL"):
        if t not in tools:
            concepts_after.append(t)
    return {
        "public": {
            "tools": tools,
            "tasks": tasks(prompt_doc),
            "aspects": [a for a, _ in Counter(aspects(prompt_doc)).most_common(6)],
            "named": model_entities(prompt_doc)[:6],
        },
        "private": {"concepts": concepts_after},
    }


def corpus_entities(nlp: Language, texts: list[str]) -> dict:
    tools, concepts, labels, named = Counter(), Counter(), Counter(), Counter()
    for doc in nlp.pipe(texts, batch_size=16):
        for ent in doc.ents:
            labels[ent.label_] += 1
        tools.update(ruler_entities(doc, "TOOL"))
        concepts.update(ruler_entities(doc, "CONCEPT"))
        named.update(model_entities(doc))
    return {
        "tools": tools.most_common(20),
        "concepts": concepts.most_common(30),
        "named_by_model": named.most_common(12),
        "label_counts": labels.most_common(),
    }
