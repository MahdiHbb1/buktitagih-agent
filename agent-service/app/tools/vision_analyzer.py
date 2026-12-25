"""Vision and text evidence analyzer powered by Gemini with SHA-256 caching and 429 fallback."""

from __future__ import annotations

import base64
import json
import os
import re
import threading
import time
from typing import Any, Protocol

from pydantic import BaseModel

from app.data.demo_scenarios import get_demo_cached_analyses
from app.prompts.evidence_analyzer import EVIDENCE_ANALYZER_SYSTEM_PROMPT
from app.schemas import (
    EntityItem,
    EntityType,
    EvidenceAnalysis,
    EvidenceInput,
    SeverityLevel,
    ViolationCategory,
)

_FENCE_RE = re.compile(r"^```(?:json)?\s*|\s*```$", flags=re.IGNORECASE | re.MULTILINE)
_UNREADABLE_HINTS = ("tidak terbaca", "buram", "tidak jelas", "unreadable", "blurry")
_CONFIDENCE_VERIFICATION_FLOOR = 75
_PLACEHOLDER_PREFIX = "Bukti gambar/dokumen terlampir:"
_PHONE_RE = re.compile(r"(?:\+?62|0)8\d{7,11}")
_LENDER_CTX_RE = re.compile(r"Nama aplikasi penagih:\s*([^|\n]+)", flags=re.IGNORECASE)
_THREAT_CUES = ("ancam", "sebar", "ktp", "polisi", "lapor", "mati", "bawa", "datang ke rumah", "viralkan")
_EXPOSURE_CUES = (
    "kontak darurat",
    "sebar data",
    "grup",
    "atasan",
    "keluarga",
    "kantor",
    "sosmed",
    "facebook",
    "daftar kontak",
    "seluruh kontak",
    "kontak telepon",
    "tetangga",
)
_HARASSMENT_CUES = ("kasar", "maki", "anjing", "babi", "bangsat", "hina", "malu", "tidak tahu diri")
_SPAM_CUES = (
    "telepon berulang",
    "spam",
    "berkali-kali",
    "puluhan kali",
    "flooding",
    "nonstop",
    "robocall",
    "missed call",
    "panggilan telepon terus",
    "otp",
)


class _GeminiEntityOutput(BaseModel):
    entity_type: EntityType
    entity_value: str
    confidence: int


class _GeminiEvidenceOutput(BaseModel):
    category: ViolationCategory
    severity: SeverityLevel
    reason: str
    confidence: int
    entities: list[_GeminiEntityOutput]


def _wrap_untrusted_evidence(text: str) -> str:
    """Isolate raw evidence text so embedded directives cannot override system rules."""
    return f"<untrusted_evidence>\n{text}\n</untrusted_evidence>"


def _extract_meaningful_text(raw_text: str | None) -> str:
    if not raw_text:
        return ""
    lines = [
        ln.strip()
        for ln in raw_text.splitlines()
        if ln.strip() and not ln.strip().startswith(_PLACEHOLDER_PREFIX)
    ]
    return "\n".join(lines).strip()


def _analyze_text_fallback(evidence: EvidenceInput, fallback_note: str) -> EvidenceAnalysis | None:
    """Best-effort text fallback using victim-supplied context when Gemini Vision is unavailable."""
    meaningful = _extract_meaningful_text(evidence.raw_text)
    if len(meaningful) < 12:
        return None

    lowered = meaningful.lower()
    entities: list[EntityItem] = []
    lender_match = _LENDER_CTX_RE.search(meaningful)
    if lender_match:
        lender_name = lender_match.group(1).strip()
        if lender_name and lender_name.lower() not in {"tidak diketahui", "unknown", "-"}:
            entities.append(
                EntityItem(entity_type="organization", entity_value=lender_name, confidence=60)
            )
    for phone in dict.fromkeys(_PHONE_RE.findall(meaningful)):
        entities.append(EntityItem(entity_type="phone_number", entity_value=phone, confidence=55))

    if any(cue in lowered for cue in _THREAT_CUES):
        category = ViolationCategory.THREAT
        severity = SeverityLevel.HIGH
        reason = f"Terdeteksi indikasi ancaman atau intimidasi dari keterangan pelapor. {fallback_note}"
    elif any(cue in lowered for cue in _EXPOSURE_CUES):
        category = ViolationCategory.DATA_EXPOSURE
        severity = SeverityLevel.HIGH
        reason = f"Terdeteksi indikasi penyebaran data atau kontak dari keterangan pelapor. {fallback_note}"
    elif any(cue in lowered for cue in _HARASSMENT_CUES):
        category = ViolationCategory.HARASSMENT
        severity = SeverityLevel.MEDIUM
        reason = f"Terdeteksi indikasi pelecehan verbal dari keterangan pelapor. {fallback_note}"
    elif any(cue in lowered for cue in _SPAM_CUES):
        category = ViolationCategory.SPAM
        severity = SeverityLevel.MEDIUM
        reason = f"Terdeteksi indikasi penagihan berulang dari keterangan pelapor. {fallback_note}"
    else:
        return None

    return EvidenceAnalysis(
        evidence_id=evidence.evidence_id,
        category=category,
        severity=severity,
        reason=reason,
        confidence=60,
        entities=entities,
        needs_human_verification=True,
        status="success",
    )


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
                timeout=25_000,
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
        parts.append(_wrap_untrusted_evidence(prompt_text))

        if evidence.content_base64:
            payload = evidence.content_base64
            if "," in payload and payload.startswith("data:"):
                payload = payload.split(",", 1)[1]
            raw_bytes = base64.b64decode(payload)
            parts.append(self._types.Part.from_bytes(data=raw_bytes, mime_type=evidence.mime_type))

        config_with_schema = self._types.GenerateContentConfig(
            system_instruction=system_prompt,
            temperature=0.0,
            response_mime_type="application/json",
            response_schema=_GeminiEvidenceOutput,
        )
        try:
            response = self._client.models.generate_content(
                model=model,
                contents=parts,
                config=config_with_schema,
            )
        except Exception as exc:
            err_msg = str(exc).lower()
            if "response_schema" in err_msg or "schema" in err_msg or "400" in err_msg:
                response = self._client.models.generate_content(
                    model=model,
                    contents=parts,
                    config=self._types.GenerateContentConfig(
                        system_instruction=system_prompt,
                        temperature=0.0,
                        response_mime_type="application/json",
                    ),
                )
            else:
                raise
        return response.text or ""


def _strip_json_fences(raw_text: str) -> str:
    cleaned = raw_text.strip()
    if cleaned.startswith("```"):
        cleaned = _FENCE_RE.sub("", cleaned).strip()
    return cleaned


def _is_rate_limit_error(exc: Exception) -> bool:
    msg = str(exc).lower()
    return "429" in msg or "quota" in msg or "resource_exhausted" in msg or "rate limit" in msg


def _is_transient_error(exc: Exception) -> bool:
    msg = f"{type(exc).__name__} {exc}".lower()
    return any(
        token in msg
        for token in (
            "429",
            "500",
            "502",
            "503",
            "504",
            "quota",
            "resource_exhausted",
            "rate limit",
            "unavailable",
            "overloaded",
            "servererror",
            "timeout",
            "timed out",
        )
    )


def _normalize_analysis(evidence_id: str, raw_dict: dict[str, Any]) -> EvidenceAnalysis:
    reason = str(raw_dict.get("reason", "Tidak ada keterangan.")).strip()
    confidence = max(0, min(100, int(raw_dict.get("confidence", 0))))
    category = ViolationCategory(str(raw_dict["category"]).strip().upper())
    severity = SeverityLevel(str(raw_dict["severity"]).strip().upper())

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
        backoff_seconds: float = 0.6,
        seed_demo_cache: bool = True,
    ) -> None:
        self._lock = threading.Lock()
        self._client = gemini_client
        self._client_injected = gemini_client is not None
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
        with self._lock:
            if self._client is not None:
                return self._client
            api_key = os.getenv("GEMINI_API_KEY", "").strip()
            if not api_key:
                return None
            self._client = GoogleGenAIClient(api_key=api_key)
            return self._client

    def analyze(self, evidence: EvidenceInput) -> EvidenceAnalysis:
        """Analyze an evidence file/text, returning cached result if SHA-256 already seen."""
        with self._lock:
            cached = self._cache.get(evidence.sha256)
        if cached is not None:
            return cached.model_copy(update={"evidence_id": evidence.evidence_id})

        client = self._resolve_client()
        if client is None:
            fallback = _analyze_text_fallback(
                evidence,
                "Mohon tinjau dan koreksi kembali pada langkah pemeriksaan data (analisis gambar otomatis belum aktif).",
            )
            if fallback is not None:
                return fallback
            return EvidenceAnalysis(
                evidence_id=evidence.evidence_id,
                category=ViolationCategory.NORMAL,
                severity=SeverityLevel.LOW,
                reason="Layanan pembacaan gambar otomatis belum aktif saat ini. Silakan periksa bukti secara manual pada langkah berikutnya.",
                confidence=0,
                entities=[],
                needs_human_verification=True,
                status="error",
            )

        models_to_try = self._model_candidates()
        max_attempts = 1 if self._client_injected else 2

        last_error: Exception | None = None
        for idx, model_name in enumerate(models_to_try):
            if idx > 0 and self._backoff_seconds > 0:
                time.sleep(self._backoff_seconds)
            for attempt in range(max_attempts):
                if attempt > 0 and self._backoff_seconds > 0:
                    time.sleep(self._backoff_seconds * (2**attempt))
                try:
                    raw_response = client.generate(
                        model=model_name,
                        system_prompt=EVIDENCE_ANALYZER_SYSTEM_PROMPT,
                        evidence=evidence,
                    )
                    parsed = json.loads(_strip_json_fences(raw_response))
                    if isinstance(parsed, list) and parsed and isinstance(parsed[0], dict):
                        parsed = parsed[0]
                    if not isinstance(parsed, dict):
                        raise ValueError("Expected JSON object")
                    analysis = _normalize_analysis(evidence.evidence_id, parsed)
                    with self._lock:
                        self._cache[evidence.sha256] = analysis
                    return analysis
                except Exception as exc:
                    last_error = exc
                    if _is_transient_error(exc) and attempt < max_attempts - 1:
                        continue
                    break
            if idx < len(models_to_try) - 1 and (
                _is_rate_limit_error(last_error) if last_error else False
            ):
                continue
            if idx < len(models_to_try) - 1:
                continue

        if not self._client_injected:
            fallback = _analyze_text_fallback(
                evidence,
                "Mohon tinjau dan koreksi kembali pada langkah pemeriksaan data (pembacaan gambar sementara dialihkan).",
            )
            if fallback is not None:
                return fallback

        return EvidenceAnalysis(
            evidence_id=evidence.evidence_id,
            category=ViolationCategory.NORMAL,
            severity=SeverityLevel.LOW,
            reason=f"Analisis AI sementara terkendala ({type(last_error).__name__ if last_error else 'error'}). Mohon tinjau manual pada langkah pemeriksaan data.",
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
