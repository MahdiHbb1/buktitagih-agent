"""FastAPI entrypoint for BuktiTagih AI v2 Agent Service."""

from __future__ import annotations

import importlib.util
import json
import os
from pathlib import Path
from typing import Any

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field

from app.agent.copilot import CaseCopilot
from app.agent.orchestrator import HitlGuardError, InvestigationOrchestrator
from app.data.demo_scenarios import get_demo_evidence_inputs, list_demo_scenarios
from app.schemas import EvidenceInput, HitlApprovalPayload
from app.services.case_store import CaseStore
from app.services.email_dispatcher import SandboxEmailDispatcher
from app.tools.regulation_rag import get_corpus_size

_ENV_PATH = Path(__file__).resolve().parents[1] / ".env"
load_dotenv(dotenv_path=_ENV_PATH, override=False)


class InvestigateRequest(BaseModel):
    """Payload to start autonomous investigation for a case or demo scenario."""

    evidences: list[EvidenceInput] = Field(default_factory=list)
    demo_scenario_id: str | None = None
    stream: bool = True


class CopilotRequest(BaseModel):
    """Message sent by user to Case Co-Pilot."""

    message: str = Field(min_length=1)


def create_app(
    case_store: CaseStore | None = None,
    email_dispatcher: SandboxEmailDispatcher | None = None,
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

    application.add_middleware(
        CORSMiddleware,
        allow_origins=allowed_origins,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    store = case_store or CaseStore()
    dispatcher = email_dispatcher or SandboxEmailDispatcher()
    orchestrator = InvestigationOrchestrator(store=store, dispatcher=dispatcher)
    copilot = CaseCopilot(store=store)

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
        }

    @application.get("/agent/demo-scenarios")
    def demo_scenarios() -> list[dict[str, Any]]:
        return list_demo_scenarios()

    @application.post("/agent/cases/{case_id}/investigate")
    def investigate_case(case_id: str, body: InvestigateRequest) -> Any:
        evidences = list(body.evidences)
        if body.demo_scenario_id:
            evidences = get_demo_evidence_inputs(body.demo_scenario_id)
            if not evidences:
                raise HTTPException(status_code=404, detail=f"Demo scenario '{body.demo_scenario_id}' not found")

        if not evidences:
            raise HTTPException(status_code=422, detail="Provide at least one evidence item or demo_scenario_id")

        if not body.stream:
            return orchestrator.run_investigation(case_id, evidences)

        def _sse_generator():
            for event in orchestrator.stream_investigation(case_id, evidences):
                event_name = event.get("event", "message")
                yield f"event: {event_name}\ndata: {json.dumps(event, ensure_ascii=False)}\n\n"

        return StreamingResponse(_sse_generator(), media_type="text/event-stream")

    @application.get("/agent/cases/{case_id}")
    def get_case(case_id: str) -> dict[str, Any]:
        record = store.get(case_id)
        if not record:
            raise HTTPException(status_code=404, detail=f"Case '{case_id}' not found")
        return record

    @application.post("/agent/cases/{case_id}/copilot")
    def ask_copilot(case_id: str, body: CopilotRequest) -> dict[str, Any]:
        try:
            return copilot.handle_message(case_id, body.message)
        except ValueError as exc:
            raise HTTPException(status_code=404, detail=str(exc)) from exc

    @application.post("/agent/cases/{case_id}/execute")
    def execute_case(case_id: str, body: HitlApprovalPayload) -> dict[str, Any]:
        try:
            return orchestrator.execute_after_approval(case_id, body)
        except HitlGuardError as exc:
            raise HTTPException(status_code=409, detail=str(exc)) from exc

    return application


app = create_app()
