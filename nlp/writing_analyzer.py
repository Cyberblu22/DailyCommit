"""NLTK writing analysis, shared by the Netlify build and the in-browser Pyodide worker.

Owner: nltk-expert. Reviewers: pyodide-engineer, nlp-evaluator.

The SAME file runs in two places:
- Netlify build (CPython 3.12, nltk 3.10.4): ``nlp/build_nlp.py`` imports it for the corpus
  statistics and the tone evaluation.
- Browser (Pyodide, nltk 3.10.4 wheel): ``web/src/nltk-worker.mjs`` loads a copy from ``/py/`` and
  calls ``analyze_json(text, track)`` on the learner's answer ("Check my writing").

Rules that keep it Pyodide-safe: no downloads, no file or network IO (NLTK data must already be on
``nltk.data.path``; call ``configure(path)``), only long-standing NLTK APIs, pure data in and
JSON-serialisable dicts out, floats rounded to 3 decimals so build and browser output match.

NLTK pieces used: ``sent_tokenize`` and ``word_tokenize`` (Punkt / Treebank), the stopwords
corpus, ``FreqDist``, ``BigramCollocationFinder`` with PMI, and the VADER sentiment analyzer.
"""
from __future__ import annotations

import json
import re
from functools import lru_cache

import nltk
from nltk.collocations import BigramCollocationFinder
from nltk.corpus import stopwords as _stopwords
from nltk.metrics.association import BigramAssocMeasures
from nltk.probability import FreqDist
from nltk.sentiment.vader import SentimentIntensityAnalyzer
from nltk.tokenize import sent_tokenize, word_tokenize

#: VADER compound thresholds recommended by the VADER authors (Hutto & Gilbert 2014).
KIND_THRESHOLD = 0.05
HARSH_THRESHOLD = -0.05

#: Domain adaptation for code-review text. VADER was built for social media, where words like
#: "crash", "attack", "kill" or "error" signal negative feelings. In a code review they describe
#: the code, not the reviewer's attitude to the author, so we neutralise them (valence 0).
#: Measured in reports/nlp-evaluation.md (tone accuracy with and without this list).
TECHNICAL_NEUTRAL = (
    "error", "errors", "fail", "fails", "failed", "failing", "failure", "crash", "crashes", "crashed",
    "kill", "killed", "kills", "attack", "attacker", "attacks", "injection", "exploit", "exploits",
    "vulnerable", "vulnerability", "block", "blocking", "blocked", "bug", "bugs", "buggy", "problem",
    "problems", "issue", "issues", "dead", "fatal", "abort", "panic", "panics", "risk", "risky", "leak",
    "leaks", "leaked", "lost", "lose", "loses", "miss", "missing", "missed", "broken", "break", "breaks",
    "reject", "rejected", "rejects", "deny", "denied", "hang", "hangs", "warning", "critical", "threat",
    "malicious", "steal", "stolen", "poison", "conflict", "conflicts", "debt", "stuck", "hard",
    "harm", "empty", "avoid", "avoids", "stop", "stops", "stopped", "hide", "hides", "hidden", "exception",
    "exceptions", "expired", "expire", "deprecated", "unused", "delete", "deleted", "remove", "removed", "drop",
    "drops", "dropped", "lack", "lacks", "limit", "limited", "slow", "slower", "complex", "complicated",
)
# NOTE: negation words (no, not, never) are deliberately NOT neutralised: VADER's negation rule only
# fires for words that are absent from its lexicon, so adding them would break "not good" handling.
#: Dismissive words that VADER under-scores in review comments.
REVIEW_HARSH = {
    "sloppy": -1.8, "lazy": -1.8, "hacky": -1.3, "nonsense": -1.6, "pointless": -1.5, "obviously": -0.8,
    "clearly": -0.4, "amateur": -1.6, "junk": -1.8, "garbage": -2.0, "mess": -1.4, "messy": -1.3,
    "spaghetti": -1.2, "unreadable": -1.6, "incompetent": -2.3, "laughable": -1.9, "seriously": -0.6,
}
#: Polite review phrasing VADER misses.
REVIEW_KIND = {"thanks": 1.6, "nice": 1.8, "neat": 1.4, "suggest": 0.4, "consider": 0.4, "maybe": 0.0}

HEDGES = (
    ("i", "think"), ("i", "guess"), ("i", "believe"), ("not", "sure"), ("kind", "of"), ("sort", "of"),
    ("maybe",), ("perhaps",), ("probably",), ("possibly",), ("might",), ("seems",), ("somehow",),
)
REASONS = ("because", "since", "so", "therefore", "otherwise", "means", "causes", "caused", "due", "thus", "which")
SEVERITY_RE = re.compile(r"^\s*(?:[-*\d.)\s]*)?(blocking|should|nit|question|praise|suggestion)\s*[:\-]", re.I)
CODE_LINE_RE = re.compile(r"^(\s{4,}|\t|def |class |return |import |from |for .* in |if .*:\s*$|fn |let |const |#include|}|{)")
WORD_RE = re.compile(r"^[a-z][a-z'_-]*$")
DOMAIN_STOPWORDS = frozenset({"would", "could", "also", "get", "one", "use", "like", "line", "code", "e.g", "i.e"})
TOP_N = 8


def configure(data_path: str | None = None) -> None:
    """Put a vendored ``nltk_data`` directory first on NLTK's search path (never downloads)."""
    if data_path and data_path not in nltk.data.path:
        nltk.data.path.insert(0, data_path)


def _r(x: float) -> float:
    return round(float(x), 3) + 0.0


@lru_cache(maxsize=2)
def _analyzer(domain: bool = True) -> SentimentIntensityAnalyzer:
    sia = SentimentIntensityAnalyzer()
    if domain:
        for w in TECHNICAL_NEUTRAL:
            if w in sia.lexicon:
                sia.lexicon[w] = 0.0
        sia.lexicon.update(REVIEW_HARSH)
        sia.lexicon.update(REVIEW_KIND)
    return sia


@lru_cache(maxsize=1)
def _stop() -> frozenset:
    return frozenset(_stopwords.words("english")) | DOMAIN_STOPWORDS


def tone_for(compound: float) -> str:
    if compound >= KIND_THRESHOLD:
        return "kind"
    if compound <= HARSH_THRESHOLD:
        return "harsh"
    return "neutral"


def tone(text: str, domain: bool = True) -> dict:
    c = _analyzer(domain).polarity_scores(text)["compound"]
    return {"compound": _r(c), "tone": tone_for(c)}


def strip_code(text: str) -> str:
    """Drop fenced code blocks and lines that look like code: the check is about prose."""
    out, fenced = [], False
    for line in text.replace("\r\n", "\n").split("\n"):
        if line.strip().startswith("```"):
            fenced = not fenced
            continue
        if fenced or CODE_LINE_RE.match(line):
            continue
        out.append(line)
    return "\n".join(out)


def units(text: str, track: str) -> list[str]:
    """Review answers are judged comment by comment (one per line); everything else by sentence."""
    lines = [l.strip(" \t-*") for l in strip_code(text).split("\n")]
    lines = [l for l in lines if l and any(ch.isalpha() for ch in l)]
    if track == "review":
        return lines
    out: list[str] = []
    for line in lines:
        out.extend(s.strip() for s in sent_tokenize(line) if s.strip())
    return out


def tokens(text: str) -> list[str]:
    return [t.lower() for t in word_tokenize(text)]


def content_words(toks: list[str]) -> list[str]:
    stop = _stop()
    return [t for t in toks if WORD_RE.match(t) and t not in stop and len(t) > 2]


def _count_hedges(toks: list[str]) -> list[str]:
    found = []
    for i in range(len(toks)):
        for h in HEDGES:
            if tuple(toks[i:i + len(h)]) == h:
                found.append(" ".join(h))
    return found


def analyze(text: str, track: str = "debug") -> dict:
    """Analyse a learner's answer. Returns counts, per-unit tone, hedges, reasons and tips."""
    text = str(text or "")
    us = units(text, track)
    all_toks: list[str] = []
    rows = []
    for u in us:
        toks = tokens(u)
        all_toks.extend(toks)
        t = tone(u)
        sev = SEVERITY_RE.match(u)
        rows.append({
            "text": u[:220],
            "compound": t["compound"],
            "tone": t["tone"],
            "has_reason": any(r in toks for r in REASONS),
            "severity": sev.group(1).lower() if sev else None,
            "hedges": _count_hedges(toks),
        })
    words = [t for t in all_toks if any(ch.isalnum() for ch in t)]
    fd = FreqDist(content_words(all_toks))
    hedges = [h for r in rows for h in r["hedges"]]
    severity = {}
    for r in rows:
        if r["severity"]:
            severity[r["severity"]] = severity.get(r["severity"], 0) + 1
    tones = {"kind": 0, "neutral": 0, "harsh": 0}
    for r in rows:
        tones[r["tone"]] += 1
    reasons = sum(1 for r in rows if r["has_reason"])

    tips = []
    harsh = [r for r in rows if r["tone"] == "harsh"]
    if track == "review" and harsh:
        tips.append(f"{len(harsh)} comment{'s' if len(harsh) != 1 else ''} may read as harsh to the author. Describe the code's behaviour and its effect, not the person.")
    if track == "review" and rows and not severity:
        tips.append("No severity labels found. Start each comment with blocking:, should:, nit:, question: or praise:.")
    if track == "review" and rows and "praise" not in severity:
        tips.append("Consider one praise: comment. Good reviews say what was done well.")
    if rows and reasons / len(rows) < 0.34 and len(rows) >= 2:
        tips.append(f"Only {reasons} of {len(rows)} {'comments' if track == 'review' else 'sentences'} explain why. Add because/so/otherwise to show your reasoning.")
    if len(hedges) >= 3:
        tips.append(f"{len(hedges)} hedges ({', '.join(sorted(set(hedges))[:4])}). Commit to your diagnosis, or say exactly what you'd check to confirm it.")
    if 0 < len(words) < 25:
        tips.append("Very short answer. The grader looks for the cause, the evidence and how you'd prove it.")
    if not tips and rows:
        tips.append("Clear and direct. Nothing to flag.")

    return {
        "track": track,
        "n_units": len(rows),
        "n_words": len(words),
        "reading_seconds": int(round(len(words) / 200 * 60)),
        "units": rows,
        "tones": tones,
        "hedges": {"count": len(hedges), "terms": sorted(set(hedges))},
        "reasons": {"count": reasons, "ratio": _r(reasons / len(rows)) if rows else 0.0},
        "severity": severity,
        "top_words": [[w, c] for w, c in sorted(fd.items(), key=lambda kv: (-kv[1], kv[0]))[:TOP_N]],
        "tips": tips,
    }


def analyze_json(text: str, track: str = "debug") -> str:
    """Entry point for the browser worker: JSON string in, JSON string out."""
    return json.dumps(analyze(text, track))


# ---------------------------------------------------------------- build-time helpers

def corpus_stats(texts: list[str], top_n: int = 15) -> dict:
    """Top content words (FreqDist) and PMI bigram collocations across a corpus."""
    all_toks: list[str] = []
    for t in texts:
        all_toks.extend(tokens(strip_code(t)))
    words = content_words(all_toks)
    fd = FreqDist(words)
    finder = BigramCollocationFinder.from_words(words)
    finder.apply_freq_filter(3)
    measures = BigramAssocMeasures()
    scored = finder.score_ngrams(measures.pmi)
    colloc = sorted(scored, key=lambda x: (-x[1], x[0]))[:top_n]
    return {
        "n_tokens": len(all_toks),
        "n_content_words": len(words),
        "vocabulary": len(fd),
        "top_words": [[w, c] for w, c in sorted(fd.items(), key=lambda kv: (-kv[1], kv[0]))[:top_n]],
        "collocations": [[" ".join(b), _r(s), finder.ngram_fd[b]] for b, s in colloc],
    }


def evaluate_tone(rows: list[dict]) -> dict:  # noqa: C901
    """Accuracy of the tone check on hand-labelled review comments, plain VADER vs domain-adapted."""
    labels = ("kind", "neutral", "harsh")
    out = {}
    for name, domain in (("vader_default", False), ("domain_adapted", True)):
        confusion = {g: {p: 0 for p in labels} for g in labels}
        errors = []
        for r in rows:
            pred = tone(r["text"], domain)["tone"]
            confusion[r["label"]][pred] += 1
            if pred != r["label"] and len(errors) < 8:
                errors.append({"text": r["text"], "label": r["label"], "predicted": pred})
        correct = sum(confusion[g][g] for g in labels)
        harsh_tp = confusion["harsh"]["harsh"]
        harsh_pred = sum(confusion[g]["harsh"] for g in labels)
        harsh_true = sum(confusion["harsh"].values())
        out[name] = {
            "accuracy": _r(correct / len(rows)) if rows else 0.0,
            "harsh_precision": _r(harsh_tp / harsh_pred) if harsh_pred else 0.0,
            "harsh_recall": _r(harsh_tp / harsh_true) if harsh_true else 0.0,
            "confusion": confusion,
            "errors": errors,
        }
    out["n"] = len(rows)
    return out
