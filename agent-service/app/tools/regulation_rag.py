"""Hybrid TF-IDF + metadata Regulation RAG retriever over curated Indonesian fintech law."""

from __future__ import annotations

import json
from functools import lru_cache
from pathlib import Path

import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

from app.schemas import LegalityStatus, RegulationChunk, ViolationCategory

_CORPUS_PATH = Path(__file__).resolve().parents[1] / "data" / "regulations_corpus.json"


@lru_cache(maxsize=1)
def _load_corpus() -> list[RegulationChunk]:
    with _CORPUS_PATH.open("r", encoding="utf-8") as fh:
        raw_items = json.load(fh)
    return [RegulationChunk(**item) for item in raw_items]


def get_corpus_size() -> int:
    """Return total number of curated legal chunks indexed in the RAG corpus."""
    return len(_load_corpus())


@lru_cache(maxsize=1)
def _build_tfidf_index() -> tuple[TfidfVectorizer, np.ndarray]:
    corpus = _load_corpus()
    docs = [
        " ".join(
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
        for chunk in corpus
    ]
    vectorizer = TfidfVectorizer(ngram_range=(1, 2), lowercase=True)
    matrix = vectorizer.fit_transform(docs)
    return vectorizer, matrix


def _compute_tfidf_scores(query: str) -> np.ndarray:
    clean = query.strip()
    corpus_len = len(_load_corpus())
    if not clean:
        return np.zeros(corpus_len, dtype=float)
    vectorizer, matrix = _build_tfidf_index()
    q_vec = vectorizer.transform([clean])
    sims = cosine_similarity(q_vec, matrix).ravel()
    return np.clip(sims, 0.0, 1.0)


def retrieve_regulations(
    categories: list[str],
    legality_status: LegalityStatus,
    has_flooding: bool = False,
    query: str = "",
) -> list[RegulationChunk]:
    """Retrieve grounded regulation chunks combining metadata filtering and TF-IDF similarity.

    Args:
        categories: ViolationCategory values detected in evidence.
        legality_status: OJK legality status of the suspected lender.
        has_flooding: True when cross-evidence timeline detects >3 contacts/day.
        query: Evidence reasons or free-text context to compute semantic-lexical similarity.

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

    if not active_categories:
        return []

    corpus = _load_corpus()
    tfidf_scores = _compute_tfidf_scores(query)
    scored: list[tuple[float, RegulationChunk]] = []

    for idx, chunk in enumerate(corpus):
        cat_overlap = active_categories.intersection(chunk.applicable_categories)
        if not cat_overlap:
            continue
        if chunk.applies_to_legality and legality_status not in chunk.applies_to_legality:
            continue

        meta_ratio = len(cat_overlap) / len(active_categories)
        lexical_sim = float(tfidf_scores[idx])
        keyword_hits = sum(
            1 for kw in chunk.keywords if query and kw.lower() in query.lower()
        )
        kw_boost = min(0.15, keyword_hits * 0.04)

        if query.strip():
            raw_score = 0.50 * meta_ratio + 0.35 * min(1.0, lexical_sim * 2.2) + kw_boost + 0.12
        else:
            raw_score = 0.65 * meta_ratio + 0.25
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
    """Free-text Hybrid RAG retrieval for Case Co-Pilot legal question answering."""
    corpus = _load_corpus()
    clean = query.strip()
    if not clean:
        return []

    tfidf_scores = _compute_tfidf_scores(clean)
    lowered = clean.lower()
    scored: list[tuple[float, RegulationChunk]] = []

    for idx, chunk in enumerate(corpus):
        if legality_status and chunk.applies_to_legality and legality_status not in chunk.applies_to_legality:
            continue

        sim = float(tfidf_scores[idx])
        kw_hits = sum(1 for kw in chunk.keywords if kw.lower() in lowered)
        raw_score = min(0.99, sim * 1.8 + kw_hits * 0.14)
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
