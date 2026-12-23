import asyncio

import httpx
import pytest

from app.main import create_app
from app.services.case_store import CaseStore
from app.services.email_dispatcher import SandboxEmailDispatcher


@pytest.fixture(autouse=True)
def _isolate_unit_tests_from_live_env(monkeypatch: pytest.MonkeyPatch) -> None:
    """Keep offline unit/integration tests deterministic even when .env has a live API key."""
    monkeypatch.setenv("GEMINI_API_KEY", "")


def _build_test_app(tmp_path):
    db_path = str(tmp_path / "test_cases.db")
    store = CaseStore(db_path=db_path)
    dispatcher = SandboxEmailDispatcher()
    app = create_app(case_store=store, email_dispatcher=dispatcher)
    return app, db_path, dispatcher


def _request(app, method: str, url: str, json_body: dict | None = None) -> httpx.Response:
    async def _call() -> httpx.Response:
        transport = httpx.ASGITransport(app=app)
        async with httpx.AsyncClient(transport=transport, base_url="http://testserver") as client:
            return await client.request(method, url, json=json_body)

    return asyncio.run(_call())


def test_investigate_demo_illegal_emits_adaptive_plan_5_tools_and_pauses_at_verification(tmp_path) -> None:
    app, _, dispatcher = _build_test_app(tmp_path)
    res = _request(
        app,
        "POST",
        "/agent/cases/case-illegal-1/investigate",
        {"demo_scenario_id": "demo-illegal-satgas", "stream": False},
    )
    assert res.status_code == 200
    body = res.json()

    assert body["status"] == "AWAITING_VERIFICATION"
    assert len(body["plan_steps"]) >= 4
    tool_names = [ev["tool_name"] for ev in body["trace_events"] if ev.get("event") == "tool_result"]
    assert tool_names == [
        "analyze_evidence_vision",
        "check_ojk_legality",
        "correlate_case_timeline",
        "retrieve_regulations",
        "synthesize_case_guidance",
        "prepare_complaint_plan",
    ]
    assert body["guidance"]["risk_level"] == "KRITIS"
    assert len(body["guidance"]["immediate_mitigation"]) >= 3
    assert len(body["guidance"]["next_steps"]) >= 3
    assert len(body["guidance"]["safety_boundaries"]) >= 3
    assert body["legality"]["status"] == "ILEGAL_TERIDENTIFIKASI"
    assert "Satgas PASTI OJK" in body["legality"]["recommended_channels"]
    assert body["timeline"]["needs_human_verification_ids"] == ["demo-a-ev-3"]
    assert len(dispatcher.sent_log) == 0


def test_investigate_demo_legal_flooding_detects_pojk_62_2d_and_routes_to_appk(tmp_path) -> None:
    app, _, _ = _build_test_app(tmp_path)
    res = _request(
        app,
        "POST",
        "/agent/cases/case-legal-1/investigate",
        {"demo_scenario_id": "demo-legal-flooding", "stream": False},
    )
    assert res.status_code == 200
    body = res.json()

    assert body["status"] == "AWAITING_APPROVAL"
    assert body["legality"]["status"] == "LEGAL_OJK"
    assert "APPK OJK (Kontak 157)" in body["legality"]["recommended_channels"]
    assert body["timeline"]["flooding_detected"] is True
    assert body["timeline"]["max_contacts_per_day"] == 4
    articles = {reg["article"] for reg in body["regulations"]}
    assert any("Pasal 62 ayat (2) huruf d" in art for art in articles)


def test_investigate_sse_streams_trace_events(tmp_path) -> None:
    app, _, _ = _build_test_app(tmp_path)
    res = _request(
        app,
        "POST",
        "/agent/cases/case-sse-1/investigate",
        {"demo_scenario_id": "demo-legal-flooding", "stream": True},
    )
    assert res.status_code == 200
    assert res.headers["content-type"].startswith("text/event-stream")
    text = res.text
    assert "event: plan_created" in text
    assert "event: tool_result" in text
    assert "event: hitl_required" in text


def test_execute_blocked_without_approval_and_handles_rejection(tmp_path) -> None:
    app, _, dispatcher = _build_test_app(tmp_path)

    # Case does not exist / not investigated yet
    res_missing = _request(
        app,
        "POST",
        "/agent/cases/unknown-case/execute",
        {"decision": "APPROVED"},
    )
    assert res_missing.status_code == 409

    # Investigate first, then REJECT
    _request(
        app,
        "POST",
        "/agent/cases/case-reject-1/investigate",
        {"demo_scenario_id": "demo-legal-flooding", "stream": False},
    )
    res_reject = _request(
        app,
        "POST",
        "/agent/cases/case-reject-1/execute",
        {"decision": "REJECTED", "reviewer_note": "Masih ingin menambah bukti lain"},
    )
    assert res_reject.status_code == 200
    assert res_reject.json()["status"] == "REJECTED"
    assert len(dispatcher.sent_log) == 0


def test_execute_redacts_pii_and_dispatches_sandbox_email_after_approval(tmp_path) -> None:
    app, db_path, dispatcher = _build_test_app(tmp_path)
    _request(
        app,
        "POST",
        "/agent/cases/case-approve-1/investigate",
        {"demo_scenario_id": "demo-illegal-satgas", "stream": False},
    )

    missing_confirmations = _request(
        app,
        "POST",
        "/agent/cases/case-approve-1/execute",
        {"decision": "APPROVED"},
    )
    assert missing_confirmations.status_code == 409
    assert _request(app, "GET", "/agent/cases/case-approve-1").json()["status"] == "AWAITING_VERIFICATION"
    assert len(dispatcher.sent_log) == 0

    partial_confirmations = _request(
        app,
        "POST",
        "/agent/cases/case-approve-1/execute",
        {
            "decision": "APPROVED",
            "confirm_facts": True,
            "confirm_privacy": True,
            "confirm_sandbox": False,
        },
    )
    assert partial_confirmations.status_code == 409
    assert len(dispatcher.sent_log) == 0

    # Attempt to send to official production OJK email must be safely diverted to sandbox
    res = _request(
        app,
        "POST",
        "/agent/cases/case-approve-1/execute",
        {
            "decision": "APPROVED",
            "confirm_facts": True,
            "confirm_privacy": True,
            "confirm_sandbox": True,
            "recipient_email": "konsumen@ojk.go.id",
            "redacted_entity_values": ["Sinta Dewi", "Jl. Kenanga No. 45 Surabaya", "+62 811-0000-1122"],
            "reviewer_note": "Entitas buram sudah dicek manual",
        },
    )
    assert res.status_code == 200
    payload = res.json()
    assert payload["status"] == "EXECUTED"
    assert payload["execution_receipt"]["http_status"] == 200
    assert payload["execution_receipt"]["sandbox_diverted"] is True
    assert "ojk.go.id" not in payload["execution_receipt"]["recipient"]

    pdf_blob = str(payload["final_pdf_data"])
    email_body = dispatcher.sent_log[0]["body"]
    for secret in ("Sinta Dewi", "Jl. Kenanga No. 45 Surabaya", "811-0000-1122"):
        assert secret not in pdf_blob
        assert secret not in email_body
    assert "[DISENSOR]" in pdf_blob
    assert "[DISENSOR]" in email_body

    # Verify persistence across fresh CaseStore instance and block duplicate execution
    reloaded_store = CaseStore(db_path=db_path)
    saved = reloaded_store.get("case-approve-1")
    assert saved is not None
    assert saved["status"] == "EXECUTED"
    assert saved["audit_logs"][-1]["decision"] == "APPROVED"

    res_dup = _request(
        app,
        "POST",
        "/agent/cases/case-approve-1/execute",
        {"decision": "APPROVED"},
    )
    assert res_dup.status_code == 409


def test_copilot_revises_draft_and_keeps_hitl_locked(tmp_path) -> None:
    app, _, dispatcher = _build_test_app(tmp_path)
    _request(
        app,
        "POST",
        "/agent/cases/case-copilot-1/investigate",
        {"demo_scenario_id": "demo-legal-flooding", "stream": False},
    )

    res = _request(
        app,
        "POST",
        "/agent/cases/case-copilot-1/copilot",
        {"message": "Tolong tambahkan catatan bahwa penagihan dilakukan hingga malam hari dan sebutkan pasalnya."},
    )
    assert res.status_code == 200
    body = res.json()
    assert body["status"] == "AWAITING_APPROVAL"
    assert body["draft_updated"] is True
    assert "malam hari" in body["draft_package"]["email_body"].lower()
    assert "POJK" in body["reply"]
    assert body["audit_logs"][-1]["decision"] == "REVISED"
    assert len(dispatcher.sent_log) == 0

    res_mit = _request(
        app,
        "POST",
        "/agent/cases/case-copilot-1/copilot",
        {"message": "Langkah mitigasi dan langkah selanjutnya apa yang harus saya lakukan?"},
    )
    assert res_mit.status_code == 200
    mit_body = res_mit.json()
    assert mit_body["draft_updated"] is False
    assert "Mitigasi" in mit_body["reply"]
    assert "APPK OJK" in mit_body["reply"]

    res_short = _request(
        app,
        "POST",
        "/agent/cases/case-copilot-1/copilot",
        {"message": "Persingkat kronologi agar siap disalin ke formulir APPK OJK."},
    )
    assert res_short.status_code == 200
    short_body = res_short.json()
    assert short_body["draft_updated"] is True


def test_parallel_vision_preserves_order_and_chronology_uses_indonesian_labels(tmp_path) -> None:
    import hashlib
    import time

    from app.agent.orchestrator import InvestigationOrchestrator
    from app.schemas import EvidenceAnalysis, EvidenceInput, SeverityLevel, ViolationCategory

    class _DelayedVision:
        def analyze(self, ev: EvidenceInput) -> EvidenceAnalysis:
            if ev.evidence_id == "ev-1":
                time.sleep(0.08)
            return EvidenceAnalysis(
                evidence_id=ev.evidence_id,
                category=ViolationCategory.THREAT if ev.evidence_id == "ev-1" else ViolationCategory.NORMAL,
                severity=SeverityLevel.HIGH if ev.evidence_id == "ev-1" else SeverityLevel.LOW,
                reason=f"Temuan {ev.evidence_id}",
                confidence=90,
                entities=[],
                needs_human_verification=False,
                status="success",
            )

    store = CaseStore(db_path=str(tmp_path / "par.db"))
    orch = InvestigationOrchestrator(
        store=store,
        dispatcher=SandboxEmailDispatcher(),
        vision_analyzer=_DelayedVision(),  # type: ignore[arg-type]
        guidance_use_llm=False,
    )
    evidences = [
        EvidenceInput(
            evidence_id="ev-1",
            file_name="1.png",
            mime_type="image/png",
            sha256=hashlib.sha256(b"one").hexdigest(),
        ),
        EvidenceInput(
            evidence_id="ev-2",
            file_name="2.png",
            mime_type="image/png",
            sha256=hashlib.sha256(b"two").hexdigest(),
        ),
    ]
    record = orch.run_investigation("case-parallel-01", evidences)
    assert [a["evidence_id"] for a in record["analyses"]] == ["ev-1", "ev-2"]

    chronology = record["draft_package"]["pdf_chronology"]
    assert "Ancaman & Intimidasi" in chronology
    assert "Catatan Bukti" in chronology
    for forbidden in ("THREAT /", "NORMAL /", "CRITICAL", "HIGH)", "LOW)", "keyakinan"):
        assert forbidden not in chronology


def test_execute_rejects_each_missing_gate2_checkbox_and_binds_confirmations_to_hash(
    tmp_path,
) -> None:
    app, _, dispatcher = _build_test_app(tmp_path)
    _request(
        app,
        "POST",
        "/agent/cases/case-gate2-flags/investigate",
        {"demo_scenario_id": "demo-legal-flooding", "stream": False},
    )
    verify_res = _request(
        app,
        "POST",
        "/agent/cases/case-gate2-flags/verify",
        {"redacted_entity_values": [], "edited_entities": [], "held_evidence_ids": []},
    )
    assert verify_res.status_code == 200

    missing_cases = [
        {"confirm_facts": False, "confirm_privacy": True, "confirm_sandbox": True},
        {"confirm_facts": True, "confirm_privacy": False, "confirm_sandbox": True},
        {"confirm_facts": True, "confirm_privacy": True, "confirm_sandbox": False},
    ]
    for flags in missing_cases:
        res = _request(
            app,
            "POST",
            "/agent/cases/case-gate2-flags/execute",
            {"decision": "APPROVED", **flags},
        )
        assert res.status_code == 409
        assert len(dispatcher.sent_log) == 0

    ok_res = _request(
        app,
        "POST",
        "/agent/cases/case-gate2-flags/execute",
        {
            "decision": "APPROVED",
            "confirm_facts": True,
            "confirm_privacy": True,
            "confirm_sandbox": True,
            "reviewer_note": "Semua konfirmasi lengkap",
        },
    )
    assert ok_res.status_code == 200
    payload = ok_res.json()
    expected_flags = {
        "confirm_facts": True,
        "confirm_privacy": True,
        "confirm_sandbox": True,
    }
    assert payload["gate_two_confirmations"] == expected_flags
    assert payload["final_pdf_data"]["hitl_stamp"]["confirmations"] == expected_flags
    assert len(payload["final_pdf_data"]["hitl_stamp"]["document_hash"]) == 64


def test_plain_indonesian_trace_and_unregistered_normal_risk_calibration(tmp_path) -> None:
    import hashlib

    from app.agent.orchestrator import InvestigationOrchestrator
    from app.schemas import EntityItem, EvidenceAnalysis, EvidenceInput, SeverityLevel, ViolationCategory

    class _NormalUnregisteredVision:
        def analyze(self, ev: EvidenceInput) -> EvidenceAnalysis:
            return EvidenceAnalysis(
                evidence_id=ev.evidence_id,
                category=ViolationCategory.NORMAL,
                severity=SeverityLevel.LOW,
                reason="Bukti gambar menampilkan promosi kamar kost, bukan penagihan pinjaman online.",
                confidence=95,
                entities=[
                    EntityItem(entity_type="organization", entity_value="PinjolBelumTerdaftar", confidence=90)
                ],
                needs_human_verification=False,
                status="success",
            )

    store = CaseStore(db_path=str(tmp_path / "plain.db"))
    orch = InvestigationOrchestrator(
        store=store,
        dispatcher=SandboxEmailDispatcher(),
        vision_analyzer=_NormalUnregisteredVision(),  # type: ignore[arg-type]
        guidance_use_llm=False,
    )
    ev = EvidenceInput(
        evidence_id="ev-norm-1",
        file_name="promo.png",
        mime_type="image/png",
        sha256=hashlib.sha256(b"promo").hexdigest(),
    )
    events = list(orch.stream_investigation("case-plain-01", [ev]))
    tool_summaries = [e["summary"] for e in events if e.get("event") == "tool_result"]
    for summary in tool_summaries:
        assert "TIDAK_TERDAFTAR" not in summary
        assert "Flooding: False" not in summary
        assert "ILEGAL_TERIDENTIFIKASI" not in summary

    saved = store.get("case-plain-01")
    assert saved is not None
    assert saved["guidance"]["risk_level"] == "SEDANG"
    assert "TIDAK_TERDAFTAR" not in saved["guidance"]["plain_summary"]
    assert "tahap Periksa (Langkah 3)" in " ".join(
        m["action_detail"] for m in saved["guidance"]["immediate_mitigation"]
    )

