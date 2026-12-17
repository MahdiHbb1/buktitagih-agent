"""Tests for /health metadata, REJECTED HITL audit path, and public API rate limiting."""

from __future__ import annotations

import asyncio

import httpx
import pytest

from app.main import create_app
from app.services.case_store import CaseStore


@pytest.fixture(autouse=True)
def _isolate_live_key(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("GEMINI_API_KEY", "")


def _request(app, method: str, url: str, json_body: dict | None = None) -> httpx.Response:
    async def _call() -> httpx.Response:
        transport = httpx.ASGITransport(app=app)
        async with httpx.AsyncClient(transport=transport, base_url="http://testserver") as client:
            return await client.request(method, url, json=json_body)

    return asyncio.run(_call())


def test_health_exposes_rag_and_pii_disclosure(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("RATE_LIMIT_MAX_REQUESTS", "0")
    app = create_app(case_store=CaseStore(":memory:"))

    res = _request(app, "GET", "/health")
    assert res.status_code == 200
    body = res.json()
    assert body["status"] == "ok"
    assert body["rag_engine"] == "hybrid-tfidf-metadata"
    assert body["rag_corpus_chunks"] >= 16
    assert body["pii_redaction_stage"] == "post-extraction-pre-export"
    assert body["rate_limit_rpm"] == 0


def test_execute_rejected_logs_audit_and_locks_further_execution(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("RATE_LIMIT_MAX_REQUESTS", "0")
    app = create_app(case_store=CaseStore(":memory:"))

    inv = _request(
        app,
        "POST",
        "/agent/cases/case-reject-check/investigate",
        {"demo_scenario_id": "demo-illegal-satgas", "stream": False},
    )
    assert inv.status_code == 200

    rej = _request(
        app,
        "POST",
        "/agent/cases/case-reject-check/execute",
        {"decision": "REJECTED", "reviewer_note": "Dibatalkan oleh pengguna uji."},
    )
    assert rej.status_code == 200
    rej_body = rej.json()
    assert rej_body["status"] == "REJECTED"
    assert rej_body["execution_receipt"] is None
    assert len(rej_body["audit_logs"]) == 1
    assert rej_body["audit_logs"][0]["decision"] == "REJECTED"
    assert rej_body["audit_logs"][0]["reviewer_note"] == "Dibatalkan oleh pengguna uji."

    retry = _request(
        app,
        "POST",
        "/agent/cases/case-reject-check/execute",
        {"decision": "APPROVED"},
    )
    assert retry.status_code == 409


def test_rate_limiter_blocks_burst_requests(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("RATE_LIMIT_MAX_REQUESTS", "2")
    monkeypatch.setenv("RATE_LIMIT_WINDOW_SECONDS", "60")
    app = create_app(case_store=CaseStore(":memory:"))

    r1 = _request(
        app,
        "POST",
        "/agent/cases/case-rl-1/investigate",
        {"demo_scenario_id": "demo-legal-flooding", "stream": False},
    )
    r2 = _request(
        app,
        "POST",
        "/agent/cases/case-rl-2/investigate",
        {"demo_scenario_id": "demo-legal-flooding", "stream": False},
    )
    r3 = _request(
        app,
        "POST",
        "/agent/cases/case-rl-3/investigate",
        {"demo_scenario_id": "demo-legal-flooding", "stream": False},
    )

    assert r1.status_code == 200
    assert r2.status_code == 200
    assert r3.status_code == 429
    assert "Terlalu banyak permintaan" in r3.json()["detail"]


def test_evidence_input_disallows_server_file_path_read(tmp_path) -> None:
    from app.schemas import EvidenceInput
    from app.tools.vision_analyzer import GoogleGenAIClient

    assert "file_path" not in EvidenceInput.model_fields
    secret_file = tmp_path / "secret.txt"
    secret_file.write_text("TOP_SECRET_TOKEN_VALUE", encoding="utf-8")

    # Passing file_path gets ignored safely by Pydantic / analyzer without reading disk
    ev = EvidenceInput(
        evidence_id="ev-safe-1",
        file_name="chat.png",
        mime_type="image/png",
        sha256="a" * 64,
        raw_text="Bayar hari ini atau kami sebar!",
        file_path=str(secret_file),  # type: ignore[call-arg]
    )
    assert not hasattr(ev, "file_path")

    class _FakeTypes:
        class Part:
            @staticmethod
            def from_bytes(data: bytes, mime_type: str):
                return (data, mime_type)

        class GenerateContentConfig:
            def __init__(self, **kwargs):
                self.kwargs = kwargs

    captured_parts: list = []

    class _FakeModels:
        def generate_content(self, *, model: str, contents: list, config):
            captured_parts.extend(contents)
            return type("Resp", (), {"text": "{}"})()

    dummy_client = GoogleGenAIClient.__new__(GoogleGenAIClient)
    dummy_client._types = _FakeTypes
    dummy_client._client = type("C", (), {"models": _FakeModels()})()
    dummy_client.generate(model="m", system_prompt="sys", evidence=ev)
    assert all("TOP_SECRET_TOKEN_VALUE" not in str(p) for p in captured_parts)


def test_investigate_and_copilot_enforce_input_bounds_and_case_id(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("RATE_LIMIT_MAX_REQUESTS", "0")
    app = create_app(case_store=CaseStore(":memory:"))

    bad_id = _request(
        app,
        "POST",
        "/agent/cases/bad$id/investigate",
        {"demo_scenario_id": "demo-illegal-satgas", "stream": False},
    )
    assert bad_id.status_code == 422

    too_many = _request(
        app,
        "POST",
        "/agent/cases/case-too-many-ev/investigate",
        {
            "evidences": [
                {
                    "evidence_id": f"ev-{i}",
                    "file_name": "chat.txt",
                    "mime_type": "text/plain",
                    "sha256": f"{i:064x}",
                    "raw_text": "contoh bukti",
                }
                for i in range(11)
            ],
            "stream": False,
        },
    )
    assert too_many.status_code == 422

    long_msg = _request(
        app,
        "POST",
        "/agent/cases/case-long-msg/copilot",
        {"message": "x" * 2001},
    )
    assert long_msg.status_code == 422


def test_delete_case_erasure_and_security_headers(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("RATE_LIMIT_MAX_REQUESTS", "0")
    store = CaseStore(":memory:")
    app = create_app(case_store=store)

    inv = _request(
        app,
        "POST",
        "/agent/cases/case-erase-01/investigate",
        {"demo_scenario_id": "demo-illegal-satgas", "stream": False},
    )
    assert inv.status_code == 200
    assert inv.headers.get("x-content-type-options") == "nosniff"
    assert inv.headers.get("cache-control") == "no-store"

    deleted = _request(app, "DELETE", "/agent/cases/case-erase-01")
    assert deleted.status_code == 200
    assert deleted.json()["deleted"] is True

    after_get = _request(app, "GET", "/agent/cases/case-erase-01")
    assert after_get.status_code == 404

    store.save("fresh-case", {"status": "INVESTIGATING"})
    store._conn.execute(
        "UPDATE agent_cases SET updated_at = '2020-01-01T00:00:00+00:00' WHERE case_id = 'fresh-case'"
    )
    store._conn.commit()
    pruned = store.prune_expired(24)
    assert pruned == 1
    assert store.get("fresh-case") is None


def test_resolve_default_db_path_for_local_vercel_and_override(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    import tempfile
    from pathlib import Path
    from app.services.case_store import _DEFAULT_DB_PATH, _resolve_default_db_path

    monkeypatch.delenv("CASE_DB_PATH", raising=False)
    monkeypatch.delenv("VERCEL", raising=False)
    assert _resolve_default_db_path() == str(_DEFAULT_DB_PATH)

    monkeypatch.setenv("VERCEL", "1")
    vercel_path = Path(_resolve_default_db_path())
    assert vercel_path.parent == Path(tempfile.gettempdir())
    assert vercel_path.name == "buktitagih_cases.db"

    monkeypatch.setenv("CASE_DB_PATH", "/custom/cases.db")
    assert _resolve_default_db_path() == "/custom/cases.db"

