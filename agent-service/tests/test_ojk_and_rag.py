from app.schemas import LegalityStatus
from app.tools.ojk_legality import check_ojk_legality
from app.tools.regulation_rag import get_corpus_size, retrieve_regulations, search_regulations_by_query


def test_legal_ojk_entity_and_fuzzy_typo_route_to_appk_and_afpi() -> None:
    exact = check_ojk_legality(["AdaKami"])
    assert exact.status == LegalityStatus.LEGAL_OJK
    assert exact.matched_name == "AdaKami"
    assert "APPK OJK (Kontak 157)" in exact.recommended_channels
    assert "AFPI" in exact.recommended_channels

    fuzzy = check_ojk_legality(["Ada Kamii"])
    assert fuzzy.status == LegalityStatus.LEGAL_OJK
    assert fuzzy.matched_name == "AdaKami"


def test_synthetic_illegal_entity_routes_to_satgas_pasti() -> None:
    result = check_ojk_legality(["PinjamKilat Abadi"])
    assert result.status == LegalityStatus.ILEGAL_TERIDENTIFIKASI
    assert result.is_synthetic_demo is True
    assert "Satgas PASTI OJK" in result.recommended_channels
    assert "Patroli Siber / Komdigi" in result.recommended_channels
    assert "LBH" in result.recommended_channels


def test_unknown_entity_returns_unregistered_caution() -> None:
    result = check_ojk_legality(["PinjolMisterius XYZ"])
    assert result.status == LegalityStatus.TIDAK_TERDAFTAR
    assert "Satgas PASTI OJK" in result.recommended_channels


def test_rag_returns_grounded_pojk_2023_and_uu_pdp_never_legacy_2020() -> None:
    chunks = retrieve_regulations(
        categories=["HARASSMENT", "DATA_EXPOSURE"],
        legality_status=LegalityStatus.LEGAL_OJK,
    )
    laws = {chunk.law for chunk in chunks}
    assert any("POJK No. 22 Tahun 2023" in law for law in laws)
    assert any("UU No. 27" in law or "Pelindungan Data Pribadi" in law for law in laws)
    assert all("22/POJK.07/2020" not in law for law in laws)
    assert all("1/POJK.07/2013" not in law for law in laws)


def test_rag_adds_flooding_article_only_when_flooding_present() -> None:
    normal_clean = retrieve_regulations(
        categories=["NORMAL"],
        legality_status=LegalityStatus.LEGAL_OJK,
        has_flooding=False,
    )
    assert normal_clean == []

    flooded = retrieve_regulations(
        categories=["NORMAL"],
        legality_status=LegalityStatus.LEGAL_OJK,
        has_flooding=True,
    )
    articles = {chunk.article for chunk in flooded}
    assert any("Pasal 62 ayat (2) huruf d" in article for article in articles)


def test_hybrid_rag_scores_and_free_text_query_search() -> None:
    assert get_corpus_size() >= 16

    ranked = retrieve_regulations(
        categories=["THREAT", "DATA_EXPOSURE"],
        legality_status=LegalityStatus.ILEGAL_TERIDENTIFIKASI,
        query="ancaman sebar foto KTP ke atasan dan aplikasi pinjol ilegal tanpa izin",
    )
    assert len(ranked) >= 3
    assert all(0.0 < chunk.relevance_score <= 1.0 for chunk in ranked)
    assert all(chunk.sanction_or_remedy for chunk in ranked)
    assert all(chunk.match_reason for chunk in ranked)

    hits = search_regulations_by_query(
        "penagihan malam hari lewat jam 20.00 dan akses kontak darurat",
        legality_status=LegalityStatus.LEGAL_OJK,
        top_k=4,
    )
    assert len(hits) >= 1
    assert any("Pasal 62" in hit.article for hit in hits)


def test_rag_uses_pojk_40_2024_and_kuhp_nasional_2023_never_repealed_laws() -> None:
    import json
    from pathlib import Path

    assert get_corpus_size() == 17
    corpus_path = Path(__file__).resolve().parents[1] / "app" / "data" / "regulations_corpus.json"
    raw_items = json.loads(corpus_path.read_text(encoding="utf-8"))
    assert all("POJK No. 10/POJK.05/2022" not in item["law"] for item in raw_items)
    assert all(item["law"] != "KUHP" for item in raw_items)

    legal_chunks = retrieve_regulations(
        categories=["DATA_EXPOSURE"],
        legality_status=LegalityStatus.LEGAL_OJK,
    )
    assert any(
        "POJK No. 40 Tahun 2024" in chunk.law and "Pasal 161" in chunk.article
        for chunk in legal_chunks
    )

    illegal_chunks = retrieve_regulations(
        categories=["THREAT", "DATA_EXPOSURE"],
        legality_status=LegalityStatus.ILEGAL_TERIDENTIFIKASI,
    )
    assert any(
        "UU No. 1 Tahun 2023" in chunk.law and "Pasal 448" in chunk.article
        for chunk in illegal_chunks
    )
    assert any(
        "UU No. 1 Tahun 2023" in chunk.law and "Pasal 482" in chunk.article
        for chunk in illegal_chunks
    )
    assert any(
        "UU No. 1 Tahun 2023" in chunk.law and "Pasal 391" in chunk.article
        for chunk in illegal_chunks
    )


def test_ojk_matching_handles_corporate_and_noisy_names() -> None:
    pt_match = check_ojk_legality(["PT Kredit Pintar Indonesia"])
    assert pt_match.status == LegalityStatus.LEGAL_OJK
    assert pt_match.matched_name == "Kredit Pintar"

    cs_match = check_ojk_legality(["CS AdaKami Official"])
    assert cs_match.status == LegalityStatus.LEGAL_OJK
    assert cs_match.matched_name == "AdaKami"

    desk_match = check_ojk_legality(["PinjamKilat Abadi Desk Collection"])
    assert desk_match.status == LegalityStatus.ILEGAL_TERIDENTIFIKASI
    assert desk_match.matched_name == "PinjamKilat Abadi"


def test_rag_slang_expansion_and_out_of_hours_boost() -> None:
    hits = search_regulations_by_query(
        "dc galbay blast kondar dan surat panggilan polisi palsu",
        legality_status=LegalityStatus.ILEGAL_TERIDENTIFIKASI,
        top_k=6,
    )
    chunk_ids = {hit.chunk_id for hit in hits}
    assert "kuhp-2023-pasal-391" in chunk_ids
    assert any(cid in chunk_ids for cid in ("uu-pdp-pasal-65-2", "uu-ite-pasal-27a"))

    ooh_chunks = retrieve_regulations(
        categories=["NORMAL"],
        legality_status=LegalityStatus.LEGAL_OJK,
        has_out_of_hours=True,
        query="panggilan telepon masuk pukul 22:15",
    )
    assert ooh_chunks
    assert ooh_chunks[0].chunk_id == "pojk-22-2023-pasal-62-2e"
