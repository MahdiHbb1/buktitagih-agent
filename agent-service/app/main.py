"""FastAPI entrypoint for Vaultmark v2 Agent Service."""

from __future__ import annotations

import base64
import hashlib
import importlib.util
import json
import os
import re
from pathlib import Path
from typing import Any

from dotenv import load_dotenv
from fastapi import FastAPI, File, Form, HTTPException, Query, Request, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field, TypeAdapter, ValidationError

from app.agent.copilot import CaseCopilot, CaseLockedError
from app.agent.orchestrator import HitlGuardError, InvestigationOrchestrator
from app.data.demo_scenarios import get_demo_evidence_inputs, list_demo_scenarios
from app.middleware.rate_limit import RateLimitMiddleware, SlidingWindowRateLimiter
from app.schemas import (
    EvidenceInput,
    EvidenceUploadMeta,
    HitlApprovalPayload,
    HitlVerifyPayload,
)
from app.services.case_store import CaseStoreProtocol, create_case_store
from app.services.email_dispatcher import SandboxEmailDispatcher
from app.tools.regulation_rag import get_corpus_size

_ENV_PATH = Path(__file__).resolve().parents[1] / ".env"
load_dotenv(dotenv_path=_ENV_PATH, override=False)

_CASE_ID_RE = re.compile(r"^[a-zA-Z0-9_-]{3,128}$")
_MIN_UPLOAD_FILES = 3
_MAX_UPLOAD_FILES = 10
_MAX_UPLOAD_BYTES = 5 * 1024 * 1024
_UPLOAD_MIME_BY_EXTENSION = {
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".png": "image/png",
    ".pdf": "application/pdf",
    ".txt": "text/plain",
}
_UPLOAD_META_ADAPTER = TypeAdapter(list[EvidenceUploadMeta])


def _validate_case_id(case_id: str) -> str:
    if not _CASE_ID_RE.fullmatch(case_id):
        raise HTTPException(
            status_code=422,
            detail="Format case_id tidak valid (gunakan 3 sampai 128 karakter alfanumerik, '-', atau '_').",
        )
    return case_id


def _parse_upload_metadata(raw_metadata: str) -> list[EvidenceUploadMeta]:
    try:
        return _UPLOAD_META_ADAPTER.validate_json(raw_metadata)
    except ValidationError as exc:
        raise HTTPException(status_code=422, detail="Metadata unggahan tidak valid.") from exc


def _build_upload_evidence(
    meta: EvidenceUploadMeta,
    upload: UploadFile,
    *,
    context_header: str,
    is_first: bool,
) -> EvidenceInput:
    """Validate one multipart file server-side, verify SHA-256, and build EvidenceInput."""
    safe_name = Path(upload.filename or meta.file_name or "bukti").name.strip()
    suffix = Path(safe_name).suffix.lower()
    if suffix not in _UPLOAD_MIME_BY_EXTENSION:
        raise HTTPException(
            status_code=415,
            detail=f"Format berkas '{safe_name}' tidak didukung. Gunakan JPG, PNG, PDF, atau TXT.",
        )

    try:
        data = upload.file.read(_MAX_UPLOAD_BYTES + 1)
    finally:
        upload.file.close()

    if len(data) > _MAX_UPLOAD_BYTES:
        raise HTTPException(
            status_code=413,
            detail=f"Berkas '{safe_name}' melebihi batas 5 MB per berkas.",
        )
    if not data:
        raise HTTPException(status_code=422, detail=f"Berkas '{safe_name}' kosong.")

    digest = hashlib.sha256(data).hexdigest()
    if meta.sha256 and meta.sha256.lower() != digest:
        raise HTTPException(
            status_code=422,
            detail=f"SHA-256 berkas '{safe_name}' tidak cocok dengan hash yang dikirim klien.",
        )

    mime_type = _UPLOAD_MIME_BY_EXTENSION[suffix]
    if suffix == ".txt":
        raw_text = data.decode("utf-8", errors="replace").strip()[:6000]
        content_base64 = None
    else:
        raw_text = f"Bukti gambar/dokumen terlampir: {safe_name} ({mime_type})"
        content_base64 = base64.b64encode(data).decode("ascii")

    clean_context = context_header.strip()[:4000]
    if is_first and clean_context:
        raw_text = f"{raw_text}\n{clean_context}" if raw_text else clean_context
    raw_text = raw_text[:12_000] or None

    return EvidenceInput(
        evidence_id=meta.evidence_id,
        file_name=safe_name,
        mime_type=mime_type,
        sha256=digest,
        raw_text=raw_text,
        content_base64=content_base64,
    )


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
        title="Vaultmark v2 Agent Service",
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

    def _investigation_response(case_id: str, evidences: list[EvidenceInput], stream: bool) -> Any:
        if not stream:
            return orchestrator.run_investigation(case_id, evidences)

        def _sse_generator():
            investigation = orchestrator.stream_investigation(case_id, evidences)
            while True:
                try:
                    event = next(investigation)
                except StopIteration as result:
                    case_record = result.value
                    if isinstance(case_record, dict):
                        completed_event = {
                            "event": "case_completed",
                            "case_id": case_id,
                            "case_record": case_record,
                        }
                        yield (
                            "event: case_completed\n"
                            f"data: {json.dumps(completed_event, ensure_ascii=False)}\n\n"
                        )
                    break
                event_name = event.get("event", "message")
                yield f"event: {event_name}\ndata: {json.dumps(event, ensure_ascii=False)}\n\n"

        return StreamingResponse(_sse_generator(), media_type="text/event-stream")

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
            "service": "vaultmark-agent-service",
            "engine": "google-genai-gemini",
            "gemini_api_configured": bool(os.getenv("GEMINI_API_KEY", "").strip()),
            "genai_sdk_installed": bool(importlib.util.find_spec("google.genai")),
            "primary_model": os.getenv("GEMINI_PRIMARY_MODEL", "gemini-3.5-flash-lite"),
            "fallback_model": os.getenv("GEMINI_FALLBACK_MODEL", "gemini-3.6-flash"),
            "rag_engine": "hybrid-tfidf-metadata",
            "rag_scoring": "bm25+tfidf+synonym-expansion+metadata",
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

        return _investigation_response(case_id, evidences, body.stream)

    @application.post("/agent/cases/{case_id}/investigate-upload")
    def investigate_case_upload(
        case_id: str,
        files: list[UploadFile] = File(...),
        metadata: str = Form(...),
        context_header: str = Form(default=""),
        stream: bool = Form(default=True),
    ) -> Any:
        """Multipart evidence intake: validate files & SHA-256 server-side, then run SSE/JSON."""
        _validate_case_id(case_id)
        if callable(prune_expired):
            prune_expired(retention_hours)

        if len(files) < _MIN_UPLOAD_FILES or len(files) > _MAX_UPLOAD_FILES:
            raise HTTPException(
                status_code=422,
                detail=(
                    f"Unggah {_MIN_UPLOAD_FILES}–{_MAX_UPLOAD_FILES} berkas bukti per kasus "
                    f"(diterima {len(files)} berkas)."
                ),
            )

        meta_items = _parse_upload_metadata(metadata)
        if len(meta_items) != len(files):
            raise HTTPException(
                status_code=422,
                detail="Jumlah metadata harus sama dengan jumlah berkas yang diunggah.",
            )
        evidence_ids = [item.evidence_id for item in meta_items]
        if len(set(evidence_ids)) != len(evidence_ids):
            raise HTTPException(status_code=422, detail="evidence_id tidak boleh duplikat.")

        evidences = [
            _build_upload_evidence(
                meta,
                upload,
                context_header=context_header,
                is_first=index == 0,
            )
            for index, (meta, upload) in enumerate(zip(meta_items, files))
        ]
        return _investigation_response(case_id, evidences, stream)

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
