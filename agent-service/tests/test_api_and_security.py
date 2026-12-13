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
