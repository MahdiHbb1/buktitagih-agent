"""FastAPI entrypoint for BuktiTagih AI v2 Agent Service."""

from __future__ import annotations

import importlib.util
import json
import os
import re
from pathlib import Path
from typing import Any

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException, Query, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field

from app.agent.copilot import CaseCopilot, CaseLockedError
from app.agent.orchestrator import HitlGuardError, InvestigationOrchestrator
from app.data.demo_scenarios import get_demo_evidence_inputs, list_demo_scenarios
from app.middleware.rate_limit import RateLimitMiddleware, SlidingWindowRateLimiter
from app.schemas import EvidenceInput, HitlApprovalPayload, HitlVerifyPayload
from app.services.case_store import CaseStoreProtocol, create_case_store
from app.services.email_dispatcher import SandboxEmailDispatcher
from app.tools.regulation_rag import get_corpus_size

_ENV_PATH = Path(__file__).resolve().parents[1] / ".env"
load_dotenv(dotenv_path=_ENV_PATH, override=False)

_CASE_ID_RE = re.compile(r"^[a-zA-Z0-9_-]{3,128}$")


def _validate_case_id(case_id: str) -> str:
    if not _CASE_ID_RE.fullmatch(case_id):
        raise HTTPException(
            status_code=422,
            detail="Format case_id tidak valid (gunakan 3 sampai 128 karakter alfanumerik, '-', atau '_').",
        )
    return case_id


class InvestigateRequest(BaseModel):
    """Payload to start autonomous investigation for a case or demo scenario."""

    evidences: list[EvidenceInput] = Field(default_factory=list, max_length=10)
    demo_scenario_id: str | None = Field(default=None, max_length=128)
    stream: bool = True


class CopilotRequest(BaseModel):
    """Message sent by user to Case Co-Pilot."""

    message: str = Field(min_length=1, max_length=2000)


def _parse_int(env_key: str, default: int, minimum: int = 0) -> int:
    raw = os.getenv(env_key, "").strip()
    if not raw:
        return default
    try:
        parsed = int(raw)
        return parsed if parsed >= minimum else default
    except ValueError:
        return default


def create_app(
    case_store: CaseStoreProtocol | None = None,
    email_dispatcher: SandboxEmailDispatcher | None = None,
    rate_limit_max_requests: int | None = None,
    rate_limit_window_seconds: int | None = None,
) -> FastAPI:
    """Create and configure the FastAPI application instance."""
    application = FastAPI(
        title="BuktiTagih AI v2 Agent Service",
        version="2.1.0",
        description="Autonomous debt-collection evidence investigation, Hybrid RAG & HITL execution service.",
    )

    raw_origins = os.getenv(
        "ALLOWED_ORIGINS",
        "http://localhost:3000,http://127.0.0.1:3000",
    )
    allowed_origins = [origin.strip() for origin in raw_origins.split(",") if origin.strip()]

    max_reqs = (
        rate_limit_max_requests
        if rate_limit_max_requests is not None
        else _parse_int("RATE_LIMIT_MAX_REQUESTS", 60)
    )
    window_secs = (
        rate_limit_window_seconds
        if rate_limit_window_seconds is not None
        else _parse_int("RATE_LIMIT_WINDOW_SECONDS", 60, minimum=1)
    )
    retention_hours = _parse_int("CASE_RETENTION_HOURS", 24, minimum=1)
    limiter = SlidingWindowRateLimiter(max_requests=max_reqs, window_seconds=window_secs)

    application.add_middleware(RateLimitMiddleware, limiter=limiter)
    application.add_middleware(
        CORSMiddleware,
        allow_origins=allowed_origins,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    store = case_store or create_case_store()
    prune_expired = getattr(store, "prune_expired", None)
    if callable(prune_expired):
        prune_expired(retention_hours)
    dispatcher = email_dispatcher or SandboxEmailDispatcher()
    orchestrator = InvestigationOrchestrator(store=store, dispatcher=dispatcher)
    copilot = CaseCopilot(store=store)

    @application.middleware("http")
    async def add_security_headers(request: Request, call_next: Any) -> Any:
        response = await call_next(request)
        response.headers.setdefault("X-Content-Type-Options", "nosniff")
        if request.url.path.startswith("/agent/cases"):
            response.headers["Cache-Control"] = "no-store"
        return response

    @application.get("/health")
    def health() -> dict[str, Any]:
        return {
            "status": "ok",
            "service": "buktitagih-agent-service",
            "engine": "google-genai-gemini",
            "gemini_api_configured": bool(os.getenv("GEMINI_API_KEY", "").strip()),
            "genai_sdk_installed": bool(importlib.util.find_spec("google.genai")),
            "primary_model": os.getenv("GEMINI_PRIMARY_MODEL", "gemini-3.5-flash-lite"),
            "fallback_model": os.getenv("GEMINI_FALLBACK_MODEL", "gemini-3.6-flash"),
            "rag_engine": "hybrid-tfidf-metadata",
            "rag_corpus_chunks": get_corpus_size(),
            "storage_backend": store.backend_name,
            "supabase_configured": bool(os.getenv("DATABASE_URL", "").strip()),
            "pii_redaction_stage": "post-extraction-pre-export",
            "rate_limit_rpm": max_reqs,
            "case_retention_hours": retention_hours,
            "rate_limit": {
                "max_requests": max_reqs,
                "window_seconds": window_secs,
                "proxy_header": "X-Forwarded-For",
            },
            "pii_redaction": {
                "stage": "post-extraction-pre-export",
                "token": "[DISENSOR]",
                "notice": (
                    "Vision AI membaca bukti untuk mengekstrak entitas, lalu redact_text() dan redact_dict() "
                    "menyensor seluruh PII terpilih menjadi [DISENSOR] sebelum final_pdf_data, draft_package "
                    "ter-redaksi, dan email sandbox disimpan atau dikirim."
                ),
            },
        }

    @application.get("/agent/demo-scenarios")
    def demo_scenarios() -> list[dict[str, Any]]:
        return list_demo_scenarios()

    @application.get("/agent/cases")
    def list_cases(limit: int = Query(default=20, ge=1, le=100)) -> list[dict[str, Any]]:
        return store.list_cases(limit=limit)

    @application.post("/agent/cases/{case_id}/investigate")
    def investigate_case(case_id: str, body: InvestigateRequest) -> Any:
        _validate_case_id(case_id)
        if callable(prune_expired):
            prune_expired(retention_hours)
        evidences = list(body.evidences)
        if body.demo_scenario_id:
            evidences = get_demo_evidence_inputs(body.demo_scenario_id)
            if not evidences:
                raise HTTPException(
                    status_code=404,
                    detail=f"Demo scenario '{body.demo_scenario_id}' not found",
                )

        if not evidences:
            raise HTTPException(
                status_code=422,
                detail="Provide at least one evidence item or demo_scenario_id",
            )

        if not body.stream:
            return orchestrator.run_investigation(case_id, evidences)

        def _sse_generator():
            for event in orchestrator.stream_investigation(case_id, evidences):
                event_name = event.get("event", "message")
                yield f"event: {event_name}\ndata: {json.dumps(event, ensure_ascii=False)}\n\n"

        return StreamingResponse(_sse_generator(), media_type="text/event-stream")

    @application.get("/agent/cases/{case_id}")
    def get_case(case_id: str) -> dict[str, Any]:
        _validate_case_id(case_id)
        record = store.get(case_id)
        if not record:
            raise HTTPException(status_code=404, detail=f"Case '{case_id}' not found")
        return record

    @application.post("/agent/cases/{case_id}/verify")
    def verify_case_gate_one(case_id: str, body: HitlVerifyPayload) -> dict[str, Any]:
        _validate_case_id(case_id)
        try:
            return orchestrator.verify_gate_one(case_id, body)
        except HitlGuardError as exc:
            raise HTTPException(status_code=409, detail=str(exc)) from exc

    @application.delete("/agent/cases/{case_id}")
    def delete_case(case_id: str) -> dict[str, Any]:
        _validate_case_id(case_id)
        if not store.delete(case_id):
            raise HTTPException(status_code=404, detail=f"Case '{case_id}' not found")
        return {"deleted": True, "case_id": case_id}

    @application.post("/agent/cases/{case_id}/copilot")
    def ask_copilot(case_id: str, body: CopilotRequest) -> dict[str, Any]:
        _validate_case_id(case_id)
        try:
            return copilot.handle_message(case_id, body.message)
        except CaseLockedError as exc:
            raise HTTPException(status_code=409, detail=str(exc)) from exc
        except ValueError as exc:
            raise HTTPException(status_code=404, detail=str(exc)) from exc

    @application.post("/agent/cases/{case_id}/execute")
    def execute_case(case_id: str, body: HitlApprovalPayload) -> dict[str, Any]:
        _validate_case_id(case_id)
        try:
            return orchestrator.execute_after_approval(case_id, body)
        except HitlGuardError as exc:
            raise HTTPException(status_code=409, detail=str(exc)) from exc

    return application


app = create_app()
