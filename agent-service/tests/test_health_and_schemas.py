import asyncio

import httpx
import pytest
from pydantic import ValidationError

from app.main import app
from app.schemas import (
    CaseStatus,
    EntityItem,
    EvidenceAnalysis,
    SeverityLevel,
    ViolationCategory,
)


def test_health_endpoint_returns_google_adk_status() -> None:
    async def _call() -> httpx.Response:
        transport = httpx.ASGITransport(app=app)
        async with httpx.AsyncClient(transport=transport, base_url="http://testserver") as client:
            return await client.get("/health")

    response = asyncio.run(_call())
    assert response.status_code == 200
    payload = response.json()
    assert payload["status"] == "ok"
    assert payload["service"] == "buktitagih-agent-service"
    assert payload["engine"] == "google-genai-gemini"
    assert payload["genai_sdk_installed"] is True
    assert payload["rag_engine"] == "hybrid-tfidf-metadata"
    assert payload["rag_corpus_chunks"] >= 16
    assert isinstance(payload["gemini_api_configured"], bool)


def test_entity_item_validates_confidence_bounds() -> None:
    valid = EntityItem(
        entity_type="phone_number",
        entity_value="081234567890",
        confidence=95,
    )
    assert valid.confidence == 95

    with pytest.raises(ValidationError):
        EntityItem(entity_type="phone_number", entity_value="081234567890", confidence=150)

    with pytest.raises(ValidationError):
        EntityItem(entity_type="phone_number", entity_value="081234567890", confidence=-1)


def test_evidence_analysis_enforces_enums_and_confidence() -> None:
    analysis = EvidenceAnalysis(
        evidence_id="ev-1",
        category=ViolationCategory.THREAT,
        severity=SeverityLevel.HIGH,
        reason="Penagih mengancam menyebarkan data jika tidak dibayar hari ini.",
        confidence=92,
        entities=[],
    )
    assert analysis.category == ViolationCategory.THREAT
    assert analysis.severity == SeverityLevel.HIGH

    with pytest.raises(ValidationError):
        EvidenceAnalysis(
            evidence_id="ev-2",
            category="INVALID_CAT",  # type: ignore[arg-type]
            severity=SeverityLevel.LOW,
            reason="Test",
            confidence=50,
            entities=[],
        )


def test_case_status_enum_contains_hitl_states() -> None:
    expected = {
        "INVESTIGATING",
        "AWAITING_VERIFICATION",
        "AWAITING_APPROVAL",
        "REVISION_REQUESTED",
        "EXECUTED",
        "REJECTED",
    }
    assert {status.value for status in CaseStatus} == expected
