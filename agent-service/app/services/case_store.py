"""Persistence layer for BuktiTagih AI v2 supporting SQLite (local) and Supabase PostgreSQL."""

from __future__ import annotations

import json
import os
import sqlite3
import tempfile
import threading
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any, Protocol

_DEFAULT_DB_PATH = Path(__file__).resolve().parents[2] / "data" / "cases.db"
_SCHEMA_SQL_PATH = Path(__file__).resolve().parents[2] / "supabase" / "schema.sql"


class CaseStoreProtocol(Protocol):
    """Common persistence interface implemented by SQLite and PostgreSQL stores."""

    backend_name: str

    def save(self, case_id: str, record: dict[str, Any]) -> dict[str, Any]:
        """Persist or update a complete case record."""

    def get(self, case_id: str) -> dict[str, Any] | None:
        """Load a persisted case record by case_id."""

    def list_cases(self, limit: int = 20) -> list[dict[str, Any]]:
        """List recent case summaries without exposing raw PII entities."""

    def delete(self, case_id: str) -> bool:
        """Erase a persisted case record (UU PDP 27/2022 right to erasure)."""

    def prune_expired(self, ttl_hours: int) -> int:
        """Purge expired case records older than ttl_hours for data minimization."""


def _resolve_default_db_path() -> str:
    """Resolve SQLite path, falling back to /tmp when running in Vercel's read-only filesystem."""
    explicit_path = os.getenv("CASE_DB_PATH", "").strip()
    if explicit_path:
        return explicit_path
    if os.getenv("VERCEL", "").strip():
        return str(Path(tempfile.gettempdir()) / "buktitagih_cases.db")
    return str(_DEFAULT_DB_PATH)


def _summarize_case_row(case_id: str, status: str, payload: dict[str, Any], updated_at: str) -> dict[str, Any]:
    legality = payload.get("legality") or {}
    return {
        "case_id": case_id,
        "status": status,
        "suspected_org": legality.get("matched_name") or None,
        "ojk_legality_status": legality.get("status"),
        "recommended_channels": legality.get("recommended_channels") or [],
        "evidence_count": len(payload.get("evidences") or []),
        "updated_at": updated_at,
    }


class CaseStore:
    """Thread-safe SQLite store persisting full case records across restarts."""

    backend_name = "sqlite"

    def __init__(self, db_path: str | None = None) -> None:
        self._db_path = db_path or _resolve_default_db_path()
        if self._db_path != ":memory:":
            Path(self._db_path).parent.mkdir(parents=True, exist_ok=True)
        self._lock = threading.Lock()
        self._conn = sqlite3.connect(self._db_path, check_same_thread=False)
        self._init_schema()

    def _init_schema(self) -> None:
        with self._lock:
            self._conn.execute(
                """
                CREATE TABLE IF NOT EXISTS agent_cases (
                    case_id TEXT PRIMARY KEY,
                    status TEXT NOT NULL,
                    payload_json TEXT NOT NULL,
                    updated_at TEXT NOT NULL
                )
                """
            )
            self._conn.commit()

    def save(self, case_id: str, record: dict[str, Any]) -> dict[str, Any]:
        """Persist or update a complete case record."""
        now_iso = datetime.now(timezone.utc).isoformat()
        payload_json = json.dumps(record, ensure_ascii=False, default=str)
        with self._lock:
            self._conn.execute(
                """
                INSERT INTO agent_cases (case_id, status, payload_json, updated_at)
                VALUES (?, ?, ?, ?)
                ON CONFLICT(case_id) DO UPDATE SET
                    status = excluded.status,
                    payload_json = excluded.payload_json,
                    updated_at = excluded.updated_at
                """,
                (case_id, str(record.get("status", "INVESTIGATING")), payload_json, now_iso),
            )
            self._conn.commit()
        return record

    def get(self, case_id: str) -> dict[str, Any] | None:
        """Load a persisted case record by case_id."""
        with self._lock:
            cur = self._conn.execute(
                "SELECT payload_json FROM agent_cases WHERE case_id = ?",
                (case_id,),
            )
            row = cur.fetchone()
        if not row:
            return None
        return json.loads(row[0])

    def delete(self, case_id: str) -> bool:
        """Erase a persisted case record cleanly (UU PDP 27/2022 right to erasure)."""
        with self._lock:
            cur = self._conn.execute(
                "DELETE FROM agent_cases WHERE case_id = ?",
                (case_id,),
            )
            self._conn.commit()
            return cur.rowcount > 0

    def prune_expired(self, ttl_hours: int) -> int:
        """Purge expired case records older than ttl_hours for data minimization."""
        if ttl_hours <= 0:
            return 0
        cutoff_iso = (datetime.now(timezone.utc) - timedelta(hours=ttl_hours)).isoformat()
        with self._lock:
            cur = self._conn.execute(
                "DELETE FROM agent_cases WHERE updated_at < ?",
                (cutoff_iso,),
            )
            self._conn.commit()
            return int(cur.rowcount or 0)

    def list_cases(self, limit: int = 20) -> list[dict[str, Any]]:
        """List recent case summaries without exposing raw PII entities."""
        with self._lock:
            cur = self._conn.execute(
                "SELECT case_id, status, payload_json, updated_at FROM agent_cases ORDER BY updated_at DESC LIMIT ?",
                (max(1, min(limit, 100)),),
            )
            rows = cur.fetchall()
        items: list[dict[str, Any]] = []
        for case_id, status, payload_json, updated_at in rows:
            payload = json.loads(payload_json)
            items.append(_summarize_case_row(case_id, status, payload, updated_at))
        return items


class PostgresCaseStore:
    """Supabase / PostgreSQL store persisting cases and normalized relational tables."""

    backend_name = "postgresql"

    def __init__(self, database_url: str) -> None:
        self._database_url = database_url
        self._init_schema()

    def _connect(self):
        import psycopg

        # Disable server-side prepared statements so Supabase's transaction
        # pooler (PgBouncer/Supavisor) can reuse connections safely in serverless.
        return psycopg.connect(self._database_url, autocommit=False, prepare_threshold=None)

    def _init_schema(self) -> None:
        if not _SCHEMA_SQL_PATH.exists():
            return
        ddl = _SCHEMA_SQL_PATH.read_text(encoding="utf-8")
        with self._connect() as conn:
            with conn.cursor() as cur:
                cur.execute(ddl)
            conn.commit()

    def save(self, case_id: str, record: dict[str, Any]) -> dict[str, Any]:
        """Persist case payload and sync normalized relational tables for PRD/Supabase."""
        now = datetime.now(timezone.utc)
        status = str(record.get("status", "INVESTIGATING"))
        legality = record.get("legality") or {}
        suspected_org = legality.get("matched_name") or (
            (record.get("timeline") or {}).get("unique_organizations") or [None]
        )[0]
        ojk_status = legality.get("status")
        channels = legality.get("recommended_channels") or []
        recommended_channel = ", ".join(channels) if channels else None
        payload_str = json.dumps(record, ensure_ascii=False, default=str)

        with self._connect() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    """
                    INSERT INTO cases (
                        case_id, status, suspected_org, ojk_legality_status,
                        recommended_channel, payload_json, created_at, updated_at
                    )
                    VALUES (%s, %s, %s, %s, %s, %s::jsonb, %s, %s)
                    ON CONFLICT (case_id) DO UPDATE SET
                        status = EXCLUDED.status,
                        suspected_org = EXCLUDED.suspected_org,
                        ojk_legality_status = EXCLUDED.ojk_legality_status,
                        recommended_channel = EXCLUDED.recommended_channel,
                        payload_json = EXCLUDED.payload_json,
                        updated_at = EXCLUDED.updated_at
                    """,
                    (
                        case_id,
                        status,
                        suspected_org,
                        ojk_status,
                        recommended_channel,
                        payload_str,
                        now,
                        now,
                    ),
                )

                # Sync evidence rows
                cur.execute("DELETE FROM evidence WHERE case_id = %s", (case_id,))
                for ev in record.get("evidences") or []:
                    cur.execute(
                        """
                        INSERT INTO evidence (
                            evidence_id, case_id, file_name, mime_type, sha256, file_path, raw_text
                        )
                        VALUES (%s, %s, %s, %s, %s, %s, %s)
                        """,
                        (
                            ev["evidence_id"],
                            case_id,
                            ev["file_name"],
                            ev["mime_type"],
                            ev["sha256"],
                            ev.get("file_path"),
                            ev.get("raw_text"),
                        ),
                    )

                # Sync analyses & extracted_entities
                cur.execute("DELETE FROM analyses WHERE case_id = %s", (case_id,))
                cur.execute("DELETE FROM extracted_entities WHERE case_id = %s", (case_id,))
                for analysis in record.get("analyses") or []:
                    cur.execute(
                        """
                        INSERT INTO analyses (
                            case_id, evidence_id, category, severity, reason,
                            confidence, needs_human_verification, status
                        )
                        VALUES (%s, %s, %s, %s, %s, %s, %s, %s)
                        """,
                        (
                            case_id,
                            analysis["evidence_id"],
                            analysis["category"],
                            analysis["severity"],
                            analysis["reason"],
                            analysis["confidence"],
                            bool(analysis.get("needs_human_verification", False)),
                            analysis.get("status", "success"),
                        ),
                    )
                    for ent in analysis.get("entities") or []:
                        cur.execute(
                            """
                            INSERT INTO extracted_entities (
                                case_id, evidence_id, entity_type, entity_value,
                                confidence, is_pii_redacted, verified_by_human
                            )
                            VALUES (%s, %s, %s, %s, %s, %s, %s)
                            """,
                            (
                                case_id,
                                analysis["evidence_id"],
                                ent["entity_type"],
                                ent["entity_value"],
                                ent["confidence"],
                                bool(ent.get("is_pii_redacted", False)),
                                bool(ent.get("verified_by_human", False)),
                            ),
                        )

                # Sync agent_runs & agent_steps
                cur.execute("DELETE FROM agent_runs WHERE case_id = %s", (case_id,))
                cur.execute(
                    """
                    INSERT INTO agent_runs (case_id, plan_steps, status)
                    VALUES (%s, %s::jsonb, %s)
                    """,
                    (
                        case_id,
                        json.dumps(record.get("plan_steps") or [], ensure_ascii=False),
                        status,
                    ),
                )

                cur.execute("DELETE FROM agent_steps WHERE case_id = %s", (case_id,))
                for idx, step_ev in enumerate(record.get("trace_events") or [], start=1):
                    cur.execute(
                        """
                        INSERT INTO agent_steps (
                            case_id, step_order, event_type, tool_name, detail, summary, duration_ms
                        )
                        VALUES (%s, %s, %s, %s, %s, %s, %s)
                        """,
                        (
                            case_id,
                            idx,
                            step_ev.get("event", "trace"),
                            step_ev.get("tool_name"),
                            step_ev.get("detail"),
                            step_ev.get("summary"),
                            step_ev.get("duration_ms"),
                        ),
                    )

                # Sync drafts
                draft_pkg = record.get("draft_package")
                if draft_pkg:
                    cur.execute(
                        """
                        INSERT INTO drafts (
                            case_id, pdf_summary_title, pdf_chronology, email_recipient_channel,
                            email_subject, email_body, reply_draft_to_collector, updated_at
                        )
                        VALUES (%s, %s, %s, %s, %s, %s, %s, %s)
                        ON CONFLICT (case_id) DO UPDATE SET
                            pdf_summary_title = EXCLUDED.pdf_summary_title,
                            pdf_chronology = EXCLUDED.pdf_chronology,
                            email_recipient_channel = EXCLUDED.email_recipient_channel,
                            email_subject = EXCLUDED.email_subject,
                            email_body = EXCLUDED.email_body,
                            reply_draft_to_collector = EXCLUDED.reply_draft_to_collector,
                            updated_at = EXCLUDED.updated_at
                        """,
                        (
                            case_id,
                            draft_pkg["pdf_summary_title"],
                            draft_pkg["pdf_chronology"],
                            draft_pkg["email_recipient_channel"],
                            draft_pkg["email_subject"],
                            draft_pkg["email_body"],
                            draft_pkg["reply_draft_to_collector"],
                            now,
                        ),
                    )

                # Sync approval_logs
                cur.execute("DELETE FROM approval_logs WHERE case_id = %s", (case_id,))
                for log in record.get("audit_logs") or []:
                    cur.execute(
                        """
                        INSERT INTO approval_logs (
                            case_id, gate_name, decision, redacted_count, reviewer_note,
                            actor, action, result, document_hash, decided_at
                        )
                        VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
                        """,
                        (
                            case_id,
                            log["gate_name"],
                            log["decision"],
                            int(log.get("redacted_count", 0)),
                            log.get("reviewer_note"),
                            log.get("actor") or "human:pelapor-anonim",
                            log.get("action") or "",
                            log.get("result") or "",
                            log.get("document_hash"),
                            log.get("decided_at") or now,
                        ),
                    )

            conn.commit()
        return record

    def get(self, case_id: str) -> dict[str, Any] | None:
        """Load persisted CaseRecord JSON from PostgreSQL."""
        with self._connect() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    "SELECT payload_json FROM cases WHERE case_id = %s",
                    (case_id,),
                )
                row = cur.fetchone()
                if not row:
                    return None
                raw = row[0]
                return json.loads(raw) if isinstance(raw, str) else raw

    def list_cases(self, limit: int = 20) -> list[dict[str, Any]]:
        """List recent cases ordered by update timestamp."""
        with self._connect() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    """
                    SELECT case_id, status, payload_json, updated_at
                    FROM cases
                    ORDER BY updated_at DESC
                    LIMIT %s
                    """,
                    (max(1, min(limit, 100)),),
                )
                items: list[dict[str, Any]] = []
                for case_id, status, payload_raw, updated_at in cur.fetchall():
                    payload = json.loads(payload_raw) if isinstance(payload_raw, str) else payload_raw
                    items.append(
                        _summarize_case_row(
                            case_id,
                            status,
                            payload,
                            updated_at.isoformat() if hasattr(updated_at, "isoformat") else str(updated_at),
                        )
                    )
                return items

    def delete(self, case_id: str) -> bool:
        """Erase a persisted case record and cascaded child rows."""
        with self._connect() as conn:
            with conn.cursor() as cur:
                cur.execute("DELETE FROM cases WHERE case_id = %s", (case_id,))
                deleted = cur.rowcount > 0
            conn.commit()
        return deleted

    def prune_expired(self, ttl_hours: int) -> int:
        """Purge expired case records older than ttl_hours."""
        if ttl_hours <= 0:
            return 0
        cutoff = datetime.now(timezone.utc) - timedelta(hours=ttl_hours)
        with self._connect() as conn:
            with conn.cursor() as cur:
                cur.execute("DELETE FROM cases WHERE updated_at < %s", (cutoff,))
                pruned = int(cur.rowcount or 0)
            conn.commit()
        return pruned


def create_case_store() -> CaseStoreProtocol:
    """Instantiate PostgresCaseStore when DATABASE_URL is set, otherwise local SQLite CaseStore."""
    database_url = os.getenv("DATABASE_URL", "").strip()
    if database_url:
        return PostgresCaseStore(database_url=database_url)
    return CaseStore()
