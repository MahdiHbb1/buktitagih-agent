import asyncio
from pathlib import Path

import httpx
import pytest

from app.main import create_app
from app.services.case_store import CaseStore, PostgresCaseStore
from app.services.email_dispatcher import SandboxEmailDispatcher


@pytest.fixture(autouse=True)
def _isolate_unit_tests(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("GEMINI_API_KEY", "")
    monkeypatch.setenv("DATABASE_URL", "")


def _call_app(
    app,
    method: str,
    url: str,
    json_body: dict | None = None,
    headers: dict[str, str] | None = None,
) -> httpx.Response:
    async def _run() -> httpx.Response:
        transport = httpx.ASGITransport(app=app)
        async with httpx.AsyncClient(transport=transport, base_url="http://testserver") as client:
            return await client.request(method, url, json=json_body, headers=headers)

    return asyncio.run(_run())


def test_health_exposes_pii_transparency_storage_and_rate_limit(tmp_path) -> None:
    store = CaseStore(db_path=str(tmp_path / "health.db"))
    app = create_app(case_store=store, rate_limit_max_requests=45, rate_limit_window_seconds=60)

    res = _call_app(app, "GET", "/health")
    assert res.status_code == 200
    data = res.json()
    assert data["storage_backend"] == "sqlite"
    assert data["rate_limit"]["max_requests"] == 45
    assert data["rate_limit"]["proxy_header"] == "X-Forwarded-For"
    assert data["pii_redaction"]["stage"] == "post-extraction-pre-export"
    assert data["pii_redaction"]["token"] == "[DISENSOR]"


def test_rate_limiter_enforces_429_per_forwarded_ip_and_exempts_health(tmp_path) -> None:
    store = CaseStore(db_path=str(tmp_path / "rl.db"))
    app = create_app(case_store=store, rate_limit_max_requests=2, rate_limit_window_seconds=60)

    # First 2 requests from IP A pass
    r1 = _call_app(app, "GET", "/agent/demo-scenarios", headers={"X-Forwarded-For": "203.0.113.10, 10.0.0.1"})
    r2 = _call_app(app, "GET", "/agent/demo-scenarios", headers={"X-Forwarded-For": "203.0.113.10, 10.0.0.1"})
    assert r1.status_code == 200
    assert r2.status_code == 200

    # 3rd request from IP A is blocked with friendly HTTP 429
    r3 = _call_app(app, "GET", "/agent/demo-scenarios", headers={"X-Forwarded-For": "203.0.113.10"})
    assert r3.status_code == 429
    assert r3.json()["error"] == "rate_limit_exceeded"
    assert int(r3.headers["Retry-After"]) >= 1

    # Different IP B still has fresh quota
    r_other = _call_app(app, "GET", "/agent/demo-scenarios", headers={"X-Forwarded-For": "198.51.100.7"})
    assert r_other.status_code == 200

    # /health remains exempt even when IP A is rate-limited
    r_health = _call_app(app, "GET", "/health", headers={"X-Forwarded-For": "203.0.113.10"})
    assert r_health.status_code == 200


def test_execute_persists_redacted_draft_package_in_store_and_lists_cases(tmp_path) -> None:
    db_path = str(tmp_path / "adr004.db")
    store = CaseStore(db_path=db_path)
    app = create_app(case_store=store, email_dispatcher=SandboxEmailDispatcher())

    _call_app(
        app,
        "POST",
        "/agent/cases/case-adr004/investigate",
        {"demo_scenario_id": "demo-illegal-satgas", "stream": False},
    )

    # Optional Gate 1 verification saves edits without executing
    res_verify = _call_app(
        app,
        "POST",
        "/agent/cases/case-adr004/verify",
        {
            "redacted_entity_values": ["Sinta Dewi", "+62 811-0000-1122"],
            "held_evidence_ids": ["demo-a-ev-3"],
            "reviewer_note": "Bukti buram ditahan di Gate 1",
        },
    )
    assert res_verify.status_code == 200
    assert res_verify.json()["status"] == "AWAITING_APPROVAL"
    assert res_verify.json()["audit_logs"][-1]["gate_name"] == "HITL_GATE_1_VERIFICATION"

    # Gate 2 Approval
    res_exec = _call_app(
        app,
        "POST",
        "/agent/cases/case-adr004/execute",
        {
            "decision": "APPROVED",
            "confirm_facts": True,
            "confirm_privacy": True,
            "confirm_sandbox": True,
            "redacted_entity_values": ["Sinta Dewi", "Jl. Kenanga No. 45 Surabaya", "+62 811-0000-1122"],
            "reviewer_note": "Disetujui akhir",
        },
    )
    assert res_exec.status_code == 200

    # Reload from DB and inspect persisted draft_package (ADR-004)
    reloaded = _call_app(app, "GET", "/agent/cases/case-adr004").json()
    draft_blob = str(reloaded["draft_package"])
    for secret in ("Sinta Dewi", "Jl. Kenanga No. 45 Surabaya", "811-0000-1122"):
        assert secret not in draft_blob
    assert "[DISENSOR]" in draft_blob

    # List cases summary endpoint
    listing = _call_app(app, "GET", "/agent/cases").json()
    assert len(listing) == 1
    assert listing[0]["case_id"] == "case-adr004"
    assert listing[0]["status"] == "EXECUTED"


def test_supabase_schema_sql_contains_prd_tables_and_numeric_5_2() -> None:
    schema_path = Path(__file__).resolve().parents[1] / "supabase" / "schema.sql"
    sql = schema_path.read_text(encoding="utf-8")
    for table_name in (
        "cases",
        "evidence",
        "extracted_entities",
        "agent_runs",
        "agent_steps",
        "analyses",
        "drafts",
        "approval_logs",
        "regulations",
        "legality_registry",
    ):
        assert f"CREATE TABLE IF NOT EXISTS {table_name}" in sql
    assert "NUMERIC(5, 2)" in sql
    for audit_column in ("actor", "action", "result", "document_hash"):
        assert audit_column in sql
    assert hasattr(PostgresCaseStore, "save")


def test_gate_one_edit_redaction_persists_and_gate_two_audit_has_hash(tmp_path) -> None:
    db_path = str(tmp_path / "gate1.db")
    store = CaseStore(db_path=db_path)
    app = create_app(case_store=store, email_dispatcher=SandboxEmailDispatcher())

    _call_app(
        app,
        "POST",
        "/agent/cases/case-gate1/investigate",
        {"demo_scenario_id": "demo-illegal-satgas", "stream": False},
    )

    res_verify = _call_app(
        app,
        "POST",
        "/agent/cases/case-gate1/verify",
        {
            "redacted_entity_values": ["+62 811-0000-1122"],
            "edited_entities": [
                {
                    "entity_type": "victim",
                    "entity_value": "Sinta D. (diedit)",
                    "confidence": 94,
                    "verified_by_human": True,
                    "is_pii_redacted": True,
                    "original_value": "Sinta Dewi",
                    "evidence_id": "demo-a-ev-1",
                },
                {
                    "entity_type": "actor",
                    "entity_value": "Rudi Hartono",
                    "confidence": 91,
                    "verified_by_human": True,
                    "is_pii_redacted": False,
                    "original_value": "Rudi",
                    "evidence_id": "demo-a-ev-2",
                },
            ],
            "held_evidence_ids": ["demo-a-ev-3"],
            "reviewer_note": "Edit nama & sensor PII",
        },
    )
    assert res_verify.status_code == 200
    verified = res_verify.json()
    assert verified["status"] == "AWAITING_APPROVAL"
    assert verified["timeline"]["held_evidence_ids"] == ["demo-a-ev-3"]

    ev1_entities = verified["analyses"][0]["entities"]
    victim = next(e for e in ev1_entities if e["entity_type"] == "victim")
    assert victim["entity_value"] == "Sinta D. (diedit)"
    assert victim["verified_by_human"] is True
    assert victim["is_pii_redacted"] is True
    assert "original_value" not in victim
    assert "evidence_id" not in victim

    ev2_entities = verified["analyses"][1]["entities"]
    actor = next(e for e in ev2_entities if e["entity_type"] == "actor")
    assert actor["entity_value"] == "Rudi Hartono"

    gate1_audit = verified["audit_logs"][-1]
    assert gate1_audit["actor"] == "human:pelapor-anonim"
    assert gate1_audit["action"] == "VERIFY_FACTS_AND_REDACT_PII"
    assert gate1_audit["result"] == "GATE_1_SAVED"
    assert set(verified["gate_one_redaction"]["redacted_entity_values"]) == {
        "+62 811-0000-1122",
        "Sinta D. (diedit)",
        "Sinta Dewi",
    }

    # Execute with empty client redaction list: Gate 1 persisted redactions must still apply (fail-safe)
    res_exec = _call_app(
        app,
        "POST",
        "/agent/cases/case-gate1/execute",
        {
            "decision": "APPROVED",
            "confirm_facts": True,
            "confirm_privacy": True,
            "confirm_sandbox": True,
            "redacted_entity_values": [],
            "reviewer_note": "Setujui",
        },
    )
    assert res_exec.status_code == 200
    executed = res_exec.json()
    assert executed["status"] == "EXECUTED"

    email_body = executed["execution_receipt"]["body"]
    pdf_blob = str(executed["final_pdf_data"])
    for secret in ("Sinta D. (diedit)", "811-0000-1122", "Sinta Dewi"):
        assert secret not in email_body
        assert secret not in pdf_blob
    assert "Rudi Hartono" in str(executed["analyses"])

    gate2_audit = executed["audit_logs"][-1]
    assert gate2_audit["gate_name"] == "HITL_GATE_2_EXECUTION"
    assert gate2_audit["actor"] == "human:pelapor-anonim"
    assert gate2_audit["action"] == "APPROVE_AND_DISPATCH_SANDBOX"
    assert gate2_audit["result"] == "EXECUTED_SANDBOX"
    doc_hash = gate2_audit["document_hash"]
    assert isinstance(doc_hash, str) and len(doc_hash) == 64
    assert executed["final_pdf_data"]["hitl_stamp"]["document_hash"] == doc_hash

    reloaded = CaseStore(db_path=db_path).get("case-gate1")
    assert reloaded is not None
    reloaded_victim = next(
        e for e in reloaded["analyses"][0]["entities"] if e["entity_type"] == "victim"
    )
    assert reloaded_victim["entity_value"] == "Sinta D. (diedit)"
    assert reloaded["audit_logs"][-1]["document_hash"] == doc_hash


def test_copilot_cannot_revive_terminal_rejected_case(tmp_path) -> None:
    store = CaseStore(db_path=str(tmp_path / "terminal.db"))
    app = create_app(case_store=store, email_dispatcher=SandboxEmailDispatcher())

    _call_app(
        app,
        "POST",
        "/agent/cases/case-terminal/investigate",
        {"demo_scenario_id": "demo-legal-flooding", "stream": False},
    )
    res_reject = _call_app(
        app,
        "POST",
        "/agent/cases/case-terminal/execute",
        {"decision": "REJECTED", "reviewer_note": "Dibatalkan pengguna"},
    )
    assert res_reject.status_code == 200
    assert res_reject.json()["status"] == "REJECTED"

    res_copilot = _call_app(
        app,
        "POST",
        "/agent/cases/case-terminal/copilot",
        {"message": "Tambahkan catatan bahwa saya ingin mengirim ulang."},
    )
    assert res_copilot.status_code == 409
    assert _call_app(app, "GET", "/agent/cases/case-terminal").json()["status"] == "REJECTED"
