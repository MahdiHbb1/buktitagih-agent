"""Tests for validated multipart evidence uploads (no client base64/sessionStorage dependency)."""

from __future__ import annotations

import asyncio
import hashlib
import json

import httpx
import pytest

from app.main import create_app
from app.services.case_store import CaseStore


@pytest.fixture(autouse=True)
def _isolate_env(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("RATE_LIMIT_MAX_REQUESTS", "0")
    monkeypatch.setenv("GEMINI_API_KEY", "")


def _sha256(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def _request(
    app,
    url: str,
    *,
    files: list[tuple[str, tuple[str, bytes, str]]],
    data: dict[str, str],
) -> httpx.Response:
    async def _call() -> httpx.Response:
        transport = httpx.ASGITransport(app=app)
        async with httpx.AsyncClient(transport=transport, base_url="http://testserver") as client:
            return await client.post(url, files=files, data=data)

    return asyncio.run(_call())


def _three_files() -> tuple[list[bytes], list[tuple[str, str]], list[tuple[str, tuple[str, bytes, str]]]]:
    payloads = [
        b"\x89PNG\r\n\x1a\nsynthetic-chat-screenshot",
        b"%PDF-1.4\nsynthetic-pdf-evidence\n",
        "Penagih mengancam akan menyebar data KTP hari ini.".encode("utf-8"),
    ]
    specs = [
        ("ev-1", "chat_ancaman.png"),
        ("ev-2", "surat_tagihan.pdf"),
        ("ev-3", "pesan_penagih.txt"),
    ]
    files = [
        ("files", ("chat_ancaman.png", payloads[0], "image/png")),
        ("files", ("surat_tagihan.pdf", payloads[1], "application/pdf")),
        ("files", ("pesan_penagih.txt", payloads[2], "text/plain")),
    ]
    return payloads, specs, files


def _metadata(payloads: list[bytes], specs: list[tuple[str, str]]) -> str:
    return json.dumps(
        [
            {
                "evidence_id": evidence_id,
                "file_name": file_name,
                "mime_type": "application/octet-stream",
                "sha256": _sha256(payload),
            }
            for (evidence_id, file_name), payload in zip(specs, payloads)
        ]
    )


def test_multipart_upload_accepts_three_files_and_never_persists_base64() -> None:
    store = CaseStore(":memory:")
    app = create_app(case_store=store)
    payloads, specs, files = _three_files()

    res = _request(
        app,
        "/agent/cases/case-upload-valid/investigate-upload",
        files=files,
        data={
            "metadata": _metadata(payloads, specs),
            "context_header": "Nama aplikasi penagih: PinjamKilat Abadi",
            "stream": "false",
        },
    )

    assert res.status_code == 200, res.text
    body = res.json()
    assert body["case_id"] == "case-upload-valid"
    assert len(body["evidences"]) == 3
    assert [ev["mime_type"] for ev in body["evidences"]] == [
        "image/png",
        "application/pdf",
        "text/plain",
    ]
    assert all("content_base64" not in ev for ev in body["evidences"])
    assert body["evidences"][0]["raw_text"].startswith(
        "Bukti gambar/dokumen terlampir: chat_ancaman.png"
    )
    assert "PinjamKilat Abadi" in body["evidences"][0]["raw_text"]
    assert "PinjamKilat Abadi" not in (body["evidences"][1]["raw_text"] or "")
    assert "menyebar data KTP" in body["evidences"][2]["raw_text"]

    # Server recomputes canonical SHA-256 and does not echo base64 into the persisted record.
    persisted = store.get("case-upload-valid")
    assert persisted is not None
    assert [ev["sha256"] for ev in persisted["evidences"]] == [_sha256(p) for p in payloads]
    assert all("content_base64" not in ev for ev in persisted["evidences"])
    assert "synthetic-chat-screenshot" not in json.dumps(persisted)


def test_multipart_upload_streams_sse_events() -> None:
    app = create_app(case_store=CaseStore(":memory:"))
    payloads = [b"bukti satu", b"bukti dua", b"bukti tiga"]
    specs = [("ev-a", "a.txt"), ("ev-b", "b.txt"), ("ev-c", "c.txt")]
    files = [
        ("files", ("a.txt", payloads[0], "text/plain")),
        ("files", ("b.txt", payloads[1], "text/plain")),
        ("files", ("c.txt", payloads[2], "text/plain")),
    ]

    res = _request(
        app,
        "/agent/cases/case-upload-sse/investigate-upload",
        files=files,
        data={
            "metadata": _metadata(payloads, specs),
            "context_header": "",
            "stream": "true",
        },
    )

    assert res.status_code == 200, res.text
    assert res.headers["content-type"].startswith("text/event-stream")
    assert "event: plan_created" in res.text
    assert "event: hitl_required" in res.text
    assert "event: case_completed" in res.text

    completion_block = next(
        block for block in res.text.split("\n\n") if block.startswith("event: case_completed")
    )
    completion_data = next(
        line.removeprefix("data: ")
        for line in completion_block.splitlines()
        if line.startswith("data: ")
    )
    completed_event = json.loads(completion_data)
    assert completed_event["case_id"] == "case-upload-sse"
    assert completed_event["case_record"]["case_id"] == "case-upload-sse"
    assert completed_event["case_record"]["status"] in {
        "AWAITING_VERIFICATION",
        "AWAITING_APPROVAL",
    }


def test_multipart_upload_rejects_count_type_size_and_hash_violations() -> None:
    store = CaseStore(":memory:")
    app = create_app(case_store=store)
    payloads, specs, files = _three_files()

    too_few = _request(
        app,
        "/agent/cases/case-upload-few/investigate-upload",
        files=files[:2],
        data={"metadata": _metadata(payloads[:2], specs[:2]), "stream": "false"},
    )
    assert too_few.status_code == 422

    metadata_mismatch = _request(
        app,
        "/agent/cases/case-upload-meta/investigate-upload",
        files=files,
        data={"metadata": _metadata(payloads[:2], specs[:2]), "stream": "false"},
    )
    assert metadata_mismatch.status_code == 422

    bad_hash = json.loads(_metadata(payloads, specs))
    bad_hash[0]["sha256"] = "0" * 64
    wrong_hash = _request(
        app,
        "/agent/cases/case-upload-hash/investigate-upload",
        files=files,
        data={"metadata": json.dumps(bad_hash), "stream": "false"},
    )
    assert wrong_hash.status_code == 422

    bad_type_files = [
        ("files", ("chat_ancaman.png", payloads[0], "image/png")),
        ("files", ("surat_tagihan.pdf", payloads[1], "application/pdf")),
        ("files", ("script.exe", payloads[2], "application/octet-stream")),
    ]
    bad_type = _request(
        app,
        "/agent/cases/case-upload-type/investigate-upload",
        files=bad_type_files,
        data={"metadata": _metadata(payloads, specs), "stream": "false"},
    )
    assert bad_type.status_code == 415

    oversized_payloads = [b"x" * (5 * 1024 * 1024 + 1), payloads[1], payloads[2]]
    oversized_files = [
        ("files", ("too_big.png", oversized_payloads[0], "image/png")),
        files[1],
        files[2],
    ]
    oversized = _request(
        app,
        "/agent/cases/case-upload-big/investigate-upload",
        files=oversized_files,
        data={"metadata": _metadata(oversized_payloads, specs), "stream": "false"},
    )
    assert oversized.status_code == 413

    assert store.get("case-upload-few") is None
    assert store.get("case-upload-type") is None
    assert store.get("case-upload-big") is None
