"""Netlify build step 1: run NLTK and spaCy over the DailyCommit corpus and write static JSON.

Owner: nlp-pipeline-engineer. Reviewers: nltk-expert, spacy-expert, nlp-evaluator.

Run from the repository root:  python nlp/build_nlp.py
Outputs (gitignored, rebuilt on every deploy):
  web/generated/nlp-public.json   per-challenge spaCy tags + tasks, corpus stats, evaluation (shipped to the browser)
  web/generated/nlp-private.json  per-challenge concepts read from the answer keys (server only, shown after submit)
  reports/nlp-evaluation.md       human-readable evaluation report (also committed by CI)
"""
from __future__ import annotations

import csv
import json
import os
import sys
import time
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from nlp import writing_analyzer as wa  # noqa: E402

OUT = ROOT / "web" / "generated"
NLTK_DATA = ROOT / "nltk_data"


def read_corpus() -> dict:
    challenges = [json.loads(p.read_text(encoding="utf-8")) for p in sorted((ROOT / "challenges").glob("*.json"))]
    skip = {"expert-roster.md", "agent-brains.md", "how-to-talk-to-your-coaches.md", "decision-log.md", "10-sources.md"}
    docs = {p.name: p.read_text(encoding="utf-8") for p in sorted((ROOT / "docs").glob("*.md")) if p.name not in skip}
    knowledge = {str(p.relative_to(ROOT)): p.read_text(encoding="utf-8")
                 for p in sorted((ROOT / "knowledge").rglob("*.md")) if p.name != "README.md"}
    with open(ROOT / "data" / "review-comment-tone.csv", encoding="utf-8") as f:
        tone_rows = list(csv.DictReader(f))
    with open(ROOT / "data" / "review-comment-tone-heldout.csv", encoding="utf-8") as f:
        heldout_rows = list(csv.DictReader(f))
    samples = json.loads((ROOT / "data" / "writing-samples.json").read_text(encoding="utf-8"))
    return {"challenges": challenges, "docs": docs, "knowledge": knowledge, "tone_rows": tone_rows, "heldout_rows": heldout_rows, "samples": samples}


def main() -> int:
    t0 = time.perf_counter()
    wa.configure(str(NLTK_DATA))
    os.environ.setdefault("NLTK_DATA", str(NLTK_DATA))
    corpus = read_corpus()
    print(f"[nlp] corpus: {len(corpus['challenges'])} challenges, {len(corpus['docs'])} docs, "
          f"{len(corpus['knowledge'])} knowledge notes, {len(corpus['tone_rows'])} labelled comments")

    # ---------------- NLTK
    import nltk
    knowledge_stats = wa.corpus_stats(list(corpus["knowledge"].values()) + list(corpus["docs"].values()))
    evaluation = wa.evaluate_tone(corpus["tone_rows"])
    heldout = wa.evaluate_tone(corpus["heldout_rows"])
    samples = {s["id"]: wa.analyze(s["text"], s["track"]) for s in corpus["samples"]}
    challenge_nltk = {}
    for ch in corpus["challenges"]:
        toks = wa.tokens(" ".join([ch["prompt"], ch.get("ai_prompt", "")]))
        words = [t for t in toks if any(c.isalnum() for c in t)]
        challenge_nltk[ch["id"]] = {"prompt_words": len(words)}
    print(f"[nlp] NLTK {nltk.__version__}: vocabulary {knowledge_stats['vocabulary']}, "
          f"tone accuracy default {evaluation['vader_default']['accuracy']} → adapted {evaluation['domain_adapted']['accuracy']}")

    # ---------------- spaCy
    import spacy
    from nlp import spacy_concepts as sc
    nlp = sc.build_nlp(ROOT / "data" / "concept_patterns.jsonl")
    public, private = {}, {}
    for ch in corpus["challenges"]:
        res = sc.analyze_challenge(nlp, ch)
        public[ch["id"]] = {**res["public"], **challenge_nltk[ch["id"]]}
        private[ch["id"]] = res["private"]
    corpus_ents = sc.corpus_entities(nlp, list(corpus["knowledge"].values()) + list(corpus["docs"].values()))
    meta = nlp.meta
    print(f"[nlp] spaCy {spacy.__version__} + {meta['name']} {meta['version']}: "
          f"{sum(len(v['tools']) for v in public.values())} tool tags, "
          f"{sum(len(v['tasks']) for v in public.values())} tasks, {sum(len(v['concepts']) for v in private.values())} concepts")

    built = {
        "available": True,
        "built_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "versions": {"python": sys.version.split()[0], "nltk": nltk.__version__, "spacy": spacy.__version__,
                     "model": f"{meta['lang']}_{meta['name']}-{meta['version']}"},
        "challenges": public,
        "corpus": {"nltk": knowledge_stats, "spacy": corpus_ents,
                   "files": len(corpus["knowledge"]) + len(corpus["docs"])},
        "evaluation": {"tone": evaluation, "tone_heldout": heldout},
        "samples": samples,
        "pipeline": [n for n, _ in nlp.pipeline],
        "seconds": round(time.perf_counter() - t0, 1),
    }
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / "nlp-public.json").write_text(json.dumps(built, indent=1, ensure_ascii=False), encoding="utf-8")
    (OUT / "nlp-private.json").write_text(json.dumps({"challenges": private}, indent=1, ensure_ascii=False), encoding="utf-8")
    write_report(built, private)
    print(f"[nlp] wrote web/generated/nlp-public.json, nlp-private.json, reports/nlp-evaluation.md in {built['seconds']}s")
    return 0


def write_report(built: dict, private: dict) -> None:
    ev = built["evaluation"]["tone"]
    d, a = ev["vader_default"], ev["domain_adapted"]
    lines = [
        "# NLP evaluation (generated by nlp/build_nlp.py on every build)", "",
        f"Built {built['built_at']} with Python {built['versions']['python']}, NLTK {built['versions']['nltk']}, "
        f"spaCy {built['versions']['spacy']} ({built['versions']['model']}). Pipeline: {', '.join(built['pipeline'])}.", "",
        "## 1. Review-comment tone (NLTK VADER)", "",
        f"Hand-labelled set: `data/review-comment-tone.csv`, {ev['n']} comments (15 kind, 15 neutral, 15 harsh), written for this project.", "",
        "| Version | Accuracy | Harsh precision | Harsh recall |", "|---|---|---|---|",
        f"| VADER default lexicon | {d['accuracy']} | {d['harsh_precision']} | {d['harsh_recall']} |",
        f"| Domain-adapted (technical words neutral, review words added) | {a['accuracy']} | {a['harsh_precision']} | {a['harsh_recall']} |", "",
        "The word lists were tuned by looking at errors on this set, so these numbers are optimistic. The held-out set below "
        f"(`data/review-comment-tone-heldout.csv`, {built['evaluation']['tone_heldout']['n']} comments written separately and never used for tuning) is the fairer estimate:", "",
        "| Version (held-out) | Accuracy | Harsh precision | Harsh recall |", "|---|---|---|---|",
        f"| VADER default lexicon | {built['evaluation']['tone_heldout']['vader_default']['accuracy']} | {built['evaluation']['tone_heldout']['vader_default']['harsh_precision']} | {built['evaluation']['tone_heldout']['vader_default']['harsh_recall']} |",
        f"| Domain-adapted | {built['evaluation']['tone_heldout']['domain_adapted']['accuracy']} | {built['evaluation']['tone_heldout']['domain_adapted']['harsh_precision']} | {built['evaluation']['tone_heldout']['domain_adapted']['harsh_recall']} |", "",
        "Why it matters: plain VADER reads technical words (crash, injection, attacker, kill) as negative feelings, so neutral, "
        "useful review comments get flagged as harsh. Harsh precision is the number to watch: a false \"harsh\" flag teaches the learner the wrong lesson.", "",
        "Remaining errors (domain-adapted):", "",
    ]
    lines += [f"- \"{e['text']}\": labelled **{e['label']}**, predicted **{e['predicted']}**" for e in a["errors"]] or ["- none"]
    lines += ["", "Confusion matrix (rows = label, columns = prediction), domain-adapted:", "",
              "| | kind | neutral | harsh |", "|---|---|---|---|"]
    for g in ("kind", "neutral", "harsh"):
        lines.append(f"| {g} | " + " | ".join(str(a["confusion"][g][p]) for p in ("kind", "neutral", "harsh")) + " |")
    n_ch = len(built["challenges"])
    with_concepts = sum(1 for v in private.values() if v["concepts"])
    with_tasks = sum(1 for v in built["challenges"].values() if v["tasks"])
    lines += ["", "## 2. Challenge tagging (spaCy)", "",
              f"- Challenges with at least one concept from the answer key: {with_concepts}/{n_ch}",
              f"- Challenges with at least one task read from the prompt's dependency parse: {with_tasks}/{n_ch}",
              f"- Tools found across the knowledge corpus: {', '.join(f'{t} ({c})' for t, c in built['corpus']['spacy']['tools'][:10])}", "",
              "Known limits: `en_core_web_sm` is a small statistical model trained on web and news text, so code identifiers "
              "are sometimes parsed as nouns or verbs and short prompts can yield no tasks. Concepts come from a hand-written "
              "EntityRuler pattern list (`data/concept_patterns.jsonl`), so a concept missing from the list is never found.", ""]
    (ROOT / "reports").mkdir(exist_ok=True)
    (ROOT / "reports" / "nlp-evaluation.md").write_text("\n".join(lines) + "\n", encoding="utf-8")


if __name__ == "__main__":
    sys.exit(main())
