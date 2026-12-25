"""OJK / Satgas PASTI legality lookup tool for suspected lenders."""

from __future__ import annotations

import json
import re
from difflib import get_close_matches
from functools import lru_cache
from pathlib import Path

from app.schemas import LegalityResult, LegalityStatus

_DATA_PATH = Path(__file__).resolve().parents[1] / "data" / "ojk_fintech_registry.json"

_LEGAL_CHANNELS = ["APPK OJK (Kontak 157)", "AFPI"]
_ILLEGAL_CHANNELS = ["Satgas PASTI OJK", "Patroli Siber / Komdigi", "LBH"]


_NOISE_AFFIXES = {
    "pt",
    "tbk",
    "indonesia",
    "aplikasi",
    "app",
    "pinjol",
    "resmi",
    "official",
    "cs",
    "admin",
    "divisi",
    "penagihan",
    "desk",
    "collection",
    "tim",
}


def _normalize(name: str) -> str:
    return re.sub(r"[^a-z0-9]", "", name.lower())


def _strip_noise_affixes(name: str) -> str:
    tokens = re.findall(r"[a-z0-9]+", name.lower())
    filtered = [tok for tok in tokens if tok not in _NOISE_AFFIXES]
    return "".join(filtered) or "".join(tokens)


@lru_cache(maxsize=1)
def _load_registry() -> dict:
    with _DATA_PATH.open("r", encoding="utf-8") as fh:
        return json.load(fh)


def _find_match(
    raw_query: str,
    entries: list[dict],
) -> dict | None:
    normalized_query = _normalize(raw_query)
    if not normalized_query:
        return None
    stripped_query = _strip_noise_affixes(raw_query)

    norm_map: dict[str, dict] = {}
    stripped_map: dict[str, dict] = {}
    for item in entries:
        candidates = [item["name"]]
        if company := item.get("company"):
            candidates.append(str(company))
        for cand in candidates:
            n_key = _normalize(cand)
            s_key = _strip_noise_affixes(cand)
            if n_key:
                norm_map.setdefault(n_key, item)
            if s_key:
                stripped_map.setdefault(s_key, item)

    # 1. Exact normalized match against name or company
    if normalized_query in norm_map:
        return norm_map[normalized_query]

    # 2. Exact match on affix-stripped query against affix-stripped name or company
    if stripped_query and stripped_query in stripped_map:
        return stripped_map[stripped_query]

    # 3. Safe substring containment (only when shorter key len >= 5)
    for key, item in stripped_map.items():
        if not key or not stripped_query:
            continue
        shorter_len = min(len(key), len(stripped_query))
        if shorter_len >= 5 and (key in stripped_query or stripped_query in key):
            return item

    # 4. Fuzzy close match on both raw-normalized and affix-stripped names
    close_raw = get_close_matches(normalized_query, list(norm_map.keys()), n=1, cutoff=0.84)
    if close_raw:
        return norm_map[close_raw[0]]
    if stripped_query:
        close_stripped = get_close_matches(
            stripped_query,
            list(stripped_map.keys()),
            n=1,
            cutoff=0.84,
        )
        if close_stripped:
            return stripped_map[close_stripped[0]]
    return None


def check_ojk_legality(organization_names: list[str]) -> LegalityResult:
    """Match extracted organization names against OJK legal and Satgas PASTI snapshots.

    Args:
        organization_names: Candidate lender or app names extracted from evidence.

    Returns:
        Structured LegalityResult with reporting channel routing.
    """
    registry = _load_registry()
    cleaned_queries = [name.strip() for name in organization_names if name and name.strip()]

    for raw_name in cleaned_queries:
        illegal_hit = _find_match(raw_name, registry.get("illegal_satgas_pasti", []))
        if illegal_hit:
            return LegalityResult(
                query_names=cleaned_queries,
                matched_name=illegal_hit["name"],
                status=LegalityStatus.ILEGAL_TERIDENTIFIKASI,
                is_synthetic_demo=bool(illegal_hit.get("is_synthetic_demo", False)),
                recommended_channels=list(_ILLEGAL_CHANNELS),
                rationale=(
                    f"Entitas '{illegal_hit['name']}' teridentifikasi sebagai pinjol ilegal pada "
                    "snapshot Satgas PASTI; pengaduan diarahkan ke Satgas PASTI OJK, Patroli Siber/Komdigi, dan LBH."
                ),
            )

        legal_hit = _find_match(raw_name, registry.get("legal_ojk", []))
        if legal_hit:
            return LegalityResult(
                query_names=cleaned_queries,
                matched_name=legal_hit["name"],
                status=LegalityStatus.LEGAL_OJK,
                is_synthetic_demo=bool(legal_hit.get("is_synthetic_demo", False)),
                recommended_channels=list(_LEGAL_CHANNELS),
                rationale=(
                    f"Entitas '{legal_hit['name']}' terdaftar berizin OJK ({legal_hit['company']}) "
                    "sehingga pelanggaran etika penagihan dapat diadukan melalui APPK OJK (Kontak 157) dan AFPI."
                ),
            )

    return LegalityResult(
        query_names=cleaned_queries,
        matched_name=None,
        status=LegalityStatus.TIDAK_TERDAFTAR,
        is_synthetic_demo=False,
        recommended_channels=list(_ILLEGAL_CHANNELS),
        rationale=(
            "Nama entitas tidak ditemukan dalam daftar LPBBTI berizin OJK (snapshot "
            f"{registry.get('updated_at', '-')}); disarankan pelaporan kewaspadaan ke Satgas PASTI OJK dan Komdigi."
        ),
    )
