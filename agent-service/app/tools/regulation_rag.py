"""Hybrid BM25 + TF-IDF + synonym expansion + metadata Regulation RAG retriever."""

from __future__ import annotations

import json
import math
import re
from collections import Counter
from functools import lru_cache
from pathlib import Path

import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

from app.schemas import LegalityStatus, RegulationChunk, ViolationCategory

_CORPUS_PATH = Path(__file__).resolve().parents[1] / "data" / "regulations_corpus.json"
_TOKEN_RE = re.compile(r"[a-z0-9]+")

_SYNONYM_MAP: dict[str, str] = {
    "dc": "debt collector penagih",
    "trf": "transfer pembayaran",
    "tf": "transfer pembayaran",
    "viralkan": "penyebaran publik broadcast",
    "viralin": "penyebaran publik broadcast",
    "blast": "penyebaran publik broadcast",
    "sebarin": "penyebaran publik broadcast",
    "misscall": "panggilan telepon berulang spam",
    "miscall": "panggilan telepon berulang spam",
    "robocall": "panggilan telepon berulang spam",
    "telpon": "panggilan telepon berulang spam",
    "kondar": "kontak darurat atasan pihak ketiga",
    "hrd": "kontak darurat atasan pihak ketiga",
    "bos": "kontak darurat atasan pihak ketiga",
    "galbay": "tunggakan utang",
    "nunggak": "tunggakan utang",
    "somasi": "surat panggilan palsu pemalsuan",
    "polisi": "surat panggilan palsu pemalsuan",
    "pengadilan": "surat panggilan palsu pemalsuan",
    "maki": "penghinaan pencemaran nama baik fitnah",
    "bacot": "penghinaan pencemaran nama baik fitnah",
    "penipu": "penghinaan pencemaran nama baik fitnah",
    "buronan": "penghinaan pencemaran nama baik fitnah",
}


def _expand_indonesian_legal_terms(text: str) -> str:
    """Normalize Indonesian debt-collection slang into canonical legal retrieval terms."""
    tokens = _TOKEN_RE.findall(text.lower())
    if not tokens:
        return ""
    expansions: list[str] = []
    for tok in tokens:
        if mapped := _SYNONYM_MAP.get(tok):
            expansions.append(mapped)
    if not expansions:
        return text
    return f"{text} {' '.join(expansions)}"


def _tokenize_for_bm25(text: str) -> list[str]:
    return _TOKEN_RE.findall(_expand_indonesian_legal_terms(text).lower())


@lru_cache(maxsize=1)
def _load_corpus() -> list[RegulationChunk]:
    with _CORPUS_PATH.open("r", encoding="utf-8") as fh:
        raw_items = json.load(fh)
    return [RegulationChunk(**item) for item in raw_items]


def get_corpus_size() -> int:
    """Return total number of curated legal chunks indexed in the RAG corpus."""
    return len(_load_corpus())


def _chunk_document_text(chunk: RegulationChunk) -> str:
    return " ".join(
        [
            chunk.law,
            chunk.article,
            chunk.note,
            chunk.citation_snippet,
            chunk.sanction_or_remedy,
            " ".join(chunk.keywords),
            " ".join(c.value.lower() for c in chunk.applicable_categories),
        ]
    )


@lru_cache(maxsize=1)
def _build_tfidf_index() -> tuple[TfidfVectorizer, np.ndarray]:
    corpus = _load_corpus()
    docs = [_expand_indonesian_legal_terms(_chunk_document_text(chunk)) for chunk in corpus]
    vectorizer = TfidfVectorizer(ngram_range=(1, 2), lowercase=True)
    matrix = vectorizer.fit_transform(docs)
    return vectorizer, matrix


@lru_cache(maxsize=1)
def _build_bm25_index() -> tuple[list[Counter[str]], list[int], float, dict[str, float]]:
    corpus = _load_corpus()
    doc_tfs: list[Counter[str]] = []
    doc_lens: list[int] = []
    df_counts: Counter[str] = Counter()

    for chunk in corpus:
        tokens = _tokenize_for_bm25(_chunk_document_text(chunk))
        tf = Counter(tokens)
        doc_tfs.append(tf)
        doc_lens.append(len(tokens))
        for term in tf:
            df_counts[term] += 1

    n_docs = len(corpus)
    avgdl = sum(doc_lens) / n_docs if n_docs > 0 else 1.0
    idf: dict[str, float] = {
        term: math.log(1.0 + (n_docs - df + 0.5) / (df + 0.5))
        for term, df in df_counts.items()
    }
    return doc_tfs, doc_lens, avgdl, idf


def _compute_tfidf_scores(query: str) -> np.ndarray:
    clean = query.strip()
    corpus_len = len(_load_corpus())
    if not clean:
        return np.zeros(corpus_len, dtype=float)
    vectorizer, matrix = _build_tfidf_index()
    q_expanded = _expand_indonesian_legal_terms(clean)
    q_vec = vectorizer.transform([q_expanded])
    sims = cosine_similarity(q_vec, matrix).ravel()
    return np.clip(sims, 0.0, 1.0)


def _compute_bm25_scores(query: str, *, k1: float = 1.5, b: float = 0.75) -> np.ndarray:
    clean = query.strip()
    corpus_len = len(_load_corpus())
    if not clean:
        return np.zeros(corpus_len, dtype=float)
    q_tokens = _tokenize_for_bm25(clean)
    if not q_tokens:
        return np.zeros(corpus_len, dtype=float)

    doc_tfs, doc_lens, avgdl, idf = _build_bm25_index()
    raw_scores = np.zeros(corpus_len, dtype=float)
    for idx, (tf, dl) in enumerate(zip(doc_tfs, doc_lens)):
        score = 0.0
        denom_norm = k1 * (1.0 - b + b * (dl / max(avgdl, 1.0)))
        for term in q_tokens:
            freq = tf.get(term, 0)
            if freq == 0:
                continue
            score += idf.get(term, 0.0) * (freq * (k1 + 1.0)) / (freq + denom_norm)
        raw_scores[idx] = score

    max_score = float(np.max(raw_scores))
    if max_score <= 0.0:
        return raw_scores
    return np.clip(raw_scores / max_score, 0.0, 1.0)


def retrieve_regulations(
    categories: list[str],
    legality_status: LegalityStatus,
    has_flooding: bool = False,
    query: str = "",
    has_out_of_hours: bool = False,
) -> list[RegulationChunk]:
    """Retrieve grounded regulation chunks combining metadata, BM25, TF-IDF, and synonyms.

    Args:
        categories: ViolationCategory values detected in evidence.
        legality_status: OJK legality status of the suspected lender.
        has_flooding: True when cross-evidence timeline detects >3 contacts/day.
        query: Evidence reasons or free-text context to compute semantic-lexical similarity.
        has_out_of_hours: True when collection timestamps fall outside 08:00-20:00.

    Returns:
        Ranked, deduplicated list of RegulationChunk items with relevance_score & match_reason.
    """
    active_categories: set[ViolationCategory] = set()
    for raw_cat in categories:
        try:
            cat = ViolationCategory(raw_cat)
        except ValueError:
            continue
        if cat != ViolationCategory.NORMAL:
            active_categories.add(cat)

    if has_flooding:
        active_categories.add(ViolationCategory.SPAM)
    if has_out_of_hours and not active_categories:
        active_categories.add(ViolationCategory.SPAM)

    if not active_categories:
        return []

    corpus = _load_corpus()
    tfidf_scores = _compute_tfidf_scores(query)
    bm25_scores = _compute_bm25_scores(query)
    expanded_query_lower = _expand_indonesian_legal_terms(query).lower()
    scored: list[tuple[float, RegulationChunk]] = []

    for idx, chunk in enumerate(corpus):
        cat_overlap = active_categories.intersection(chunk.applicable_categories)
        if not cat_overlap:
            continue
        if chunk.applies_to_legality and legality_status not in chunk.applies_to_legality:
            continue

        meta_ratio = len(cat_overlap) / len(active_categories)
        lexical_sim = float(tfidf_scores[idx])
        bm25_sim = float(bm25_scores[idx])
        keyword_hits = sum(
            1
            for kw in chunk.keywords
            if expanded_query_lower and kw.lower() in expanded_query_lower
        )
        kw_boost = min(0.15, keyword_hits * 0.04)
        out_of_hours_boost = (
            0.12 if has_out_of_hours and chunk.chunk_id == "pojk-22-2023-pasal-62-2e" else 0.0
        )

        if query.strip():
            raw_score = (
                0.42 * meta_ratio
                + 0.23 * min(1.0, lexical_sim * 2.2)
                + 0.20 * bm25_sim
                + kw_boost
                + out_of_hours_boost
                + 0.10
            )
        else:
            raw_score = 0.65 * meta_ratio + 0.25 + out_of_hours_boost
        final_score = round(min(0.99, max(0.35, raw_score)), 4)

        matched_labels = ", ".join(sorted(cat.value for cat in cat_overlap))
        reason = (
            f"Terpetakan pada kategori {matched_labels} & status {legality_status.value} "
            f"(skor relevansi Hybrid RAG {int(round(final_score * 100))}%)."
        )
        scored.append(
            (
                final_score,
                chunk.model_copy(
                    update={
                        "relevance_score": final_score,
                        "match_reason": reason,
                    }
                ),
            )
        )

    scored.sort(key=lambda pair: pair[0], reverse=True)
    return [chunk for _, chunk in scored]


def search_regulations_by_query(
    query: str,
    legality_status: LegalityStatus | None = None,
    top_k: int = 5,
) -> list[RegulationChunk]:
    """Free-text Hybrid BM25 + TF-IDF RAG retrieval for Case Co-Pilot legal question answering."""
    corpus = _load_corpus()
    clean = query.strip()
    if not clean:
        return []

    tfidf_scores = _compute_tfidf_scores(clean)
    bm25_scores = _compute_bm25_scores(clean)
    expanded_lower = _expand_indonesian_legal_terms(clean).lower()
    scored: list[tuple[float, RegulationChunk]] = []

    for idx, chunk in enumerate(corpus):
        if legality_status and chunk.applies_to_legality and legality_status not in chunk.applies_to_legality:
            continue

        sim = float(tfidf_scores[idx])
        bm25_sim = float(bm25_scores[idx])
        kw_hits = sum(1 for kw in chunk.keywords if kw.lower() in expanded_lower)
        raw_score = min(0.99, sim * 1.1 + bm25_sim * 0.45 + kw_hits * 0.14)
        if raw_score < 0.08:
            continue

        scored.append(
            (
                raw_score,
                chunk.model_copy(
                    update={
                        "relevance_score": round(raw_score, 4),
                        "match_reason": f"Kecocokan query Hybrid RAG ({int(round(raw_score * 100))}%)",
                    }
                ),
            )
        )

    scored.sort(key=lambda pair: pair[0], reverse=True)
    return [chunk for _, chunk in scored[:top_k]]
