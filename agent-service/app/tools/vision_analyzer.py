"""Vision and text evidence analyzer powered by Gemini with SHA-256 caching and 429 fallback."""

from __future__ import annotations

import base64
import json
import os
import re
import time
from pathlib import Path
from typing import Any, Protocol

from app.data.demo_scenarios import get_demo_cached_analyses
from app.prompts.evidence_analyzer import EVIDENCE_ANALYZER_SYSTEM_PROMPT
from app.schemas import (
    EntityItem,
    EvidenceAnalysis,
    EvidenceInput,
    SeverityLevel,
    ViolationCategory,
)

_FENCE_RE = re.compile(r"^```(?:json)?\s*|\s*```$", flags=re.IGNORECASE | re.MULTILINE)
_UNREADABLE_HINTS = ("tidak terbaca", "buram", "tidak jelas", "unreadable", "blurry")
_CONFIDENCE_VERIFICATION_FLOOR = 75


class GeminiClientProtocol(Protocol):
    """Minimal protocol for calling Gemini vision/text generation."""

    def generate(self, *, model: str, system_prompt: str, evidence: EvidenceInput) -> str:
        """Generate structured JSON text for the given evidence item."""


class GoogleGenAIClient:
    """Default adapter around the official google-genai SDK."""

    def __init__(self, api_key: str) -> None:
        from google import genai
        from google.genai import types

        self._client = genai.Client(
            api_key=api_key,
            http_options=types.HttpOptions(
                timeout=15_000,
                retry_options=types.HttpRetryOptions(attempts=1),
            ),
        )
        self._types = types

    def generate(self, *, model: str, system_prompt: str, evidence: EvidenceInput) -> str:
        parts: list[Any] = []
        prompt_text = (
            evidence.raw_text
            or f"Analisis bukti terlampir ({evidence.file_name}, mime: {evidence.mime_type}) secara teliti."
        )
        parts.append(prompt_text)

        if evidence.content_base64:
            payload = evidence.content_base64
            if "," in payload and payload.startswith("data:"):
                payload = payload.split(",", 1)[1]
            raw_bytes = base64.b64decode(payload)
            parts.append(self._types.Part.from_bytes(data=raw_bytes, mime_type=evidence.mime_type))
        elif evidence.file_path and Path(evidence.file_path).exists():
            raw_bytes = Path(evidence.file_path).read_bytes()
            parts.append(self._types.Part.from_bytes(data=raw_bytes, mime_type=evidence.mime_type))

        response = self._client.models.generate_content(
            model=model,
            contents=parts,
            config=self._types.GenerateContentConfig(
                system_instruction=system_prompt,
                response_mime_type="application/json",
            ),
        )
        return response.text or ""


def _strip_json_fences(raw_text: str) -> str:
    cleaned = raw_text.strip()
    if cleaned.startswith("```"):
        cleaned = _FENCE_RE.sub("", cleaned).strip()
    return cleaned


def _is_rate_limit_error(exc: Exception) -> bool:
    msg = str(exc).lower()
    return "429" in msg or "quota" in msg or "resource_exhausted" in msg or "rate limit" in msg


def _normalize_analysis(evidence_id: str, raw_dict: dict[str, Any]) -> EvidenceAnalysis:
    reason = str(raw_dict.get("reason", "Tidak ada keterangan.")).strip()
    confidence = max(0, min(100, int(raw_dict.get("confidence", 0))))
    category = ViolationCategory(raw_dict["category"])
    severity = SeverityLevel(raw_dict["severity"])

    # Enforce prompt guardrail: unreadable screenshots are capped at NORMAL/LOW/confidence <= 20
    lowered_reason = reason.lower()
    if any(hint in lowered_reason for hint in _UNREADABLE_HINTS) and confidence < _CONFIDENCE_VERIFICATION_FLOOR:
        if "buram" in lowered_reason or "tidak terbaca" in lowered_reason or "unreadable" in lowered_reason:
            if confidence <= 20 or "tidak terbaca" in lowered_reason or "sangat buram" in lowered_reason:
                category = ViolationCategory.NORMAL
                severity = SeverityLevel.LOW
                confidence = min(confidence, 20)

    entities: list[EntityItem] = []
    for raw_ent in raw_dict.get("entities", []) or []:
        if not isinstance(raw_ent, dict):
            continue
        val = str(raw_ent.get("entity_value", "")).strip()
        if not val:
            continue
        try:
            entities.append(
                EntityItem(
                    entity_type=raw_ent["entity_type"],
                    entity_value=val,
                    confidence=max(0, min(100, int(raw_ent.get("confidence", confidence)))),
                )
            )
        except Exception:
            continue

    return EvidenceAnalysis(
        evidence_id=evidence_id,
        category=category,
        severity=severity,
        reason=reason,
        confidence=confidence,
        entities=entities,
        needs_human_verification=confidence < _CONFIDENCE_VERIFICATION_FLOOR,
        status="success",
    )


class VisionAnalyzer:
    """Evidence analyzer with SHA-256 cache, schema validation, and 429 fallback."""

    def __init__(
        self,
        gemini_client: GeminiClientProtocol | None = None,
        cache: dict[str, EvidenceAnalysis] | None = None,
        primary_model: str | None = None,
        fallback_model: str | None = None,
        backoff_seconds: float = 0.25,
        seed_demo_cache: bool = True,
    ) -> None:
        self._client = gemini_client
        self._cache: dict[str, EvidenceAnalysis] = cache if cache is not None else {}
        if seed_demo_cache and cache is None:
            self._cache.update(get_demo_cached_analyses())
        self._explicit_models = primary_model is not None or fallback_model is not None
        self._primary_model = primary_model or os.getenv("GEMINI_PRIMARY_MODEL", "gemini-3.5-flash-lite")
        self._fallback_model = fallback_model or os.getenv("GEMINI_FALLBACK_MODEL", "gemini-3.6-flash")
        self._backoff_seconds = backoff_seconds

    def _model_candidates(self) -> list[str]:
        candidates = [self._primary_model]
        if self._fallback_model and self._fallback_model not in candidates:
            candidates.append(self._fallback_model)
        if self._explicit_models or self._client is not None:
            return candidates
        extra_env = os.getenv(
            "GEMINI_MODEL_CASCADE",
            "gemini-3.5-flash,gemini-3.8-flash",
        )
        for item in extra_env.split(","):
            name = item.strip()
            if name and name not in candidates:
                candidates.append(name)
        return candidates

    def _resolve_client(self) -> GeminiClientProtocol | None:
        if self._client is not None:
            return self._client
        api_key = os.getenv("GEMINI_API_KEY", "").strip()
        if not api_key:
            return None
        self._client = GoogleGenAIClient(api_key=api_key)
        return self._client

    def analyze(self, evidence: EvidenceInput) -> EvidenceAnalysis:
        """Analyze an evidence file/text, returning cached result if SHA-256 already seen."""
        if evidence.sha256 in self._cache:
            cached = self._cache[evidence.sha256]
            return cached.model_copy(update={"evidence_id": evidence.evidence_id})

        client = self._resolve_client()
        if client is None:
            return EvidenceAnalysis(
                evidence_id=evidence.evidence_id,
                category=ViolationCategory.NORMAL,
                severity=SeverityLevel.LOW,
                reason="GEMINI_API_KEY belum diisi pada agent-service/.env sehingga bukti unggahan baru belum bisa dibaca otomatis oleh Gemini Vision. Silakan lengkapi di Langkah 2 atau uji alur penuh lewat Simulasi 1-Klik.",
                confidence=0,
                entities=[],
                needs_human_verification=True,
                status="error",
            )

        models_to_try = self._model_candidates()

        last_error: Exception | None = None
        for idx, model_name in enumerate(models_to_try):
            if idx > 0 and self._backoff_seconds > 0:
                time.sleep(self._backoff_seconds)
            try:
                raw_response = client.generate(
                    model=model_name,
                    system_prompt=EVIDENCE_ANALYZER_SYSTEM_PROMPT,
                    evidence=evidence,
                )
                parsed = json.loads(_strip_json_fences(raw_response))
                analysis = _normalize_analysis(evidence.evidence_id, parsed)
                self._cache[evidence.sha256] = analysis
                return analysis
            except Exception as exc:
                last_error = exc
                if _is_rate_limit_error(exc) and idx < len(models_to_try) - 1:
                    continue
                if not _is_rate_limit_error(exc) and idx < len(models_to_try) - 1:
                    continue

        return EvidenceAnalysis(
            evidence_id=evidence.evidence_id,
            category=ViolationCategory.NORMAL,
            severity=SeverityLevel.LOW,
            reason=f"Analisis AI sementara terkendala ({type(last_error).__name__ if last_error else 'error'}). Mohon tinjau manual di Langkah 2.",
            confidence=0,
            entities=[],
            needs_human_verification=True,
            status="error",
        )


def analyze_evidence_vision(
    evidence: EvidenceInput,
    gemini_client: GeminiClientProtocol | None = None,
    cache: dict[str, EvidenceAnalysis] | None = None,
) -> EvidenceAnalysis:
    """Convenience function wrapper for tool-calling invocation."""
    analyzer = VisionAnalyzer(gemini_client=gemini_client, cache=cache)
    return analyzer.analyze(evidence)
