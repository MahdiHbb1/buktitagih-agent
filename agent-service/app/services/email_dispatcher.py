"""Safe sandbox email dispatcher (prevents demo spam to live government regulators)."""

from __future__ import annotations

import os
import uuid
from datetime import datetime, timezone
from typing import Any

import httpx

_BLOCKED_REGULATOR_DOMAINS = (
    "ojk.go.id",
    "polri.go.id",
    "komdigi.go.id",
    "kominfo.go.id",
    "afpi.or.id",
)
_DEFAULT_SANDBOX_RECIPIENT = "demo-sandbox@buktitagih.local"


class SandboxEmailDispatcher:
    """Dispatches complaint emails post-HITL approval, diverting official regulator domains in demo mode."""

    def __init__(self, resend_api_key: str | None = None, sandbox_recipient: str | None = None) -> None:
        self._resend_api_key = resend_api_key if resend_api_key is not None else os.getenv("RESEND_API_KEY", "").strip()
        self._sandbox_recipient = (
            sandbox_recipient
            or os.getenv("SANDBOX_ALLOWED_RECIPIENTS", _DEFAULT_SANDBOX_RECIPIENT).split(",")[0].strip()
            or _DEFAULT_SANDBOX_RECIPIENT
        )
        self.sent_log: list[dict[str, Any]] = []

    def _resolve_safe_recipient(self, requested_email: str | None) -> tuple[str, bool]:
        if not requested_email or "@" not in requested_email:
            return self._sandbox_recipient, True
        domain = requested_email.rsplit("@", 1)[-1].lower().strip()
        if any(domain == blocked or domain.endswith(f".{blocked}") for blocked in _BLOCKED_REGULATOR_DOMAINS):
            return self._sandbox_recipient, True
        return requested_email.strip(), False

    def send_complaint_email(
        self,
        *,
        requested_recipient: str | None,
        subject: str,
        body: str,
    ) -> dict[str, Any]:
        """Send an email via Resend (if configured for safe recipient) or record a sandbox dispatch."""
        recipient, diverted = self._resolve_safe_recipient(requested_recipient)
        message_id = f"msg_{uuid.uuid4().hex[:12]}"
        mode = "sandbox_simulated"
        http_status = 200

        if self._resend_api_key and not diverted:
            try:
                resp = httpx.post(
                    "https://api.resend.com/emails",
                    headers={
                        "Authorization": f"Bearer {self._resend_api_key}",
                        "Content-Type": "application/json",
                    },
                    json={
                        "from": "BuktiTagih AI <onboarding@resend.dev>",
                        "to": [recipient],
                        "subject": subject,
                        "text": body,
                    },
                    timeout=10.0,
                )
                http_status = resp.status_code
                if resp.is_success:
                    mode = "resend_live"
                    message_id = resp.json().get("id", message_id)
            except Exception:
                mode = "sandbox_fallback"
                http_status = 200

        receipt = {
            "http_status": http_status,
            "mode": mode,
            "message_id": message_id,
            "recipient": recipient,
            "requested_recipient": requested_recipient,
            "sandbox_diverted": diverted,
            "subject": subject,
            "body": body,
            "dispatched_at": datetime.now(timezone.utc).isoformat(),
        }
        self.sent_log.append(receipt)
        return receipt
