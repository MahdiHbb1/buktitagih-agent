"""Lightweight SQLite persistence store for BuktiTagih AI v2 case state & audit logs."""

from __future__ import annotations

import json
import os
import sqlite3
import tempfile
import threading
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any

_DEFAULT_DB_PATH = Path(__file__).resolve().parents[2] / "data" / "cases.db"


def _resolve_default_db_path() -> str:
    """Resolve SQLite path, falling back to /tmp when running in Vercel's read-only filesystem."""
    explicit_path = os.getenv("CASE_DB_PATH", "").strip()
    if explicit_path:
        return explicit_path
    if os.getenv("VERCEL", "").strip():
        return str(Path(tempfile.gettempdir()) / "buktitagih_cases.db")
    return str(_DEFAULT_DB_PATH)


class CaseStore:
    """Thread-safe SQLite store persisting full case records with UU PDP retention & erasure."""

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
