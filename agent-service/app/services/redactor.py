"""Deterministic PII redaction utilities applied after HITL selection."""

from __future__ import annotations

import copy
import re
from typing import Any

REDACTED_TOKEN = "[DISENSOR]"

_NIK_RE = re.compile(r"(?<!\d)\d{16}(?!\d)")
_MOBILE_PHONE_RE = re.compile(r"(?:\+?62|0)8[\d\s\-]{7,13}\d")
_EMAIL_RE = re.compile(r"[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}")


def detect_pii_patterns(text: str) -> list[str]:
    """Detect common Indonesian PII patterns (16-digit NIK, mobile phone, email)."""
    if not text:
        return []
    found: list[str] = []
    for pattern in (_NIK_RE, _MOBILE_PHONE_RE, _EMAIL_RE):
        for match in pattern.findall(text):
            cleaned = match.strip()
            if cleaned and cleaned not in found:
                found.append(cleaned)
    return found


def redact_unmatched_nik(text: str) -> str:
    """Mask any stray 16-digit Indonesian NIK sequence with [DISENSOR]."""
    if not text:
        return text
    return _NIK_RE.sub(REDACTED_TOKEN, text)


def _build_phone_patterns(value: str) -> list[re.Pattern[str]]:
    digits = re.sub(r"\D", "", value)
    if len(digits) < 7:
        return []

    local_body = digits[2:] if digits.startswith("62") else (digits[1:] if digits.startswith("0") else digits)
    if len(local_body) < 6:
        return []

    spaced_digits = r"[\s\-]*".join(re.escape(ch) for ch in local_body)
    pattern = re.compile(rf"(?:\+?62[\s\-]*|0){spaced_digits}")
    return [pattern]


def redact_text(text: str, redacted_values: list[str]) -> str:
    """Replace all selected PII values and Indonesian phone variants with [DISENSOR].

    Args:
        text: Input prose, PDF section, or email body.
        redacted_values: Exact PII values chosen by the human reviewer for masking.

    Returns:
        Redacted string with zero raw occurrences of any selected PII.
    """
    if not text or not redacted_values:
        return text

    result = text
    cleaned = sorted(
        {val.strip() for val in redacted_values if val and val.strip()},
        key=len,
        reverse=True,
    )

    for value in cleaned:
        for phone_re in _build_phone_patterns(value):
            result = phone_re.sub(REDACTED_TOKEN, result)
        literal_re = re.compile(re.escape(value), flags=re.IGNORECASE)
        result = literal_re.sub(REDACTED_TOKEN, result)

    return result


def redact_dict(payload: dict[str, Any], redacted_values: list[str]) -> dict[str, Any]:
    """Recursively redact selected PII values across a nested dictionary without mutation."""
    cloned = copy.deepcopy(payload)

    def _walk(node: Any) -> Any:
        if isinstance(node, str):
            return redact_text(node, redacted_values)
        if isinstance(node, list):
            return [_walk(item) for item in node]
        if isinstance(node, dict):
            return {k: _walk(v) for k, v in node.items()}
        return node

    return _walk(cloned)
