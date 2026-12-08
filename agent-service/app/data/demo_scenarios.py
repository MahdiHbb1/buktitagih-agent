"""100% synthetic, judge-ready 1-click demo scenarios (Legal OJK vs Illegal Satgas PASTI)."""

from __future__ import annotations

import hashlib
from typing import Any

from app.schemas import EntityItem, EvidenceAnalysis, EvidenceInput, SeverityLevel, ViolationCategory


def _sha256(text: str) -> str:
    return hashlib.sha256(text.encode("utf-8")).hexdigest()


_SCENARIO_A_EVIDENCES_RAW: list[dict[str, Any]] = [
    {
        "evidence_id": "demo-a-ev-1",
        "file_name": "wa_ancaman_pinjamkilat_01.png",
        "mime_type": "text/plain",
        "raw_text": (
            "[12 Nov 2026 09:14] PinjamKilat Abadi (+62 811-0000-1122): "
            "Halo Sinta Dewi, kalau hari ini tidak bayar Rp1.500.000 kami sebar data KTP dan hubungi seluruh kontak keluarga kamu!"
        ),
        "cached": {
            "category": ViolationCategory.THREAT,
            "severity": SeverityLevel.HIGH,
            "reason": "Pesan dari PinjamKilat Abadi memuat ancaman bersyarat eksplisit ('kalau hari ini tidak bayar ... kami sebar data KTP dan hubungi seluruh kontak keluarga kamu').",
            "confidence": 96,
            "entities": [
                {"entity_type": "organization", "entity_value": "PinjamKilat Abadi", "confidence": 95},
                {"entity_type": "victim", "entity_value": "Sinta Dewi", "confidence": 94},
                {"entity_type": "phone_number", "entity_value": "+62 811-0000-1122", "confidence": 95},
                {"entity_type": "date_time", "entity_value": "12 Nov 2026 09:14", "confidence": 96},
                {"entity_type": "key_event", "entity_value": "Ancaman sebar data KTP jika tidak bayar hari ini", "confidence": 93},
            ],
        },
    },
    {
        "evidence_id": "demo-a-ev-2",
        "file_name": "wa_sebar_data_atasan_02.png",
        "mime_type": "text/plain",
        "raw_text": (
            "[12 Nov 2026 15:40] Penagih Rudi (PinjamKilat Abadi): "
            "Bos kantor kamu di Jl. Kenanga No. 45 Surabaya sudah kami hubungi dan kami kirim foto KTP serta info utang kamu!"
        ),
        "cached": {
            "category": ViolationCategory.DATA_EXPOSURE,
            "severity": SeverityLevel.HIGH,
            "reason": "Penagih Rudi menyatakan telah menghubungi atasan korban dan mengirimkan foto KTP serta status utang ke pihak ketiga tanpa syarat.",
            "confidence": 94,
            "entities": [
                {"entity_type": "actor", "entity_value": "Rudi", "confidence": 91},
                {"entity_type": "organization", "entity_value": "PinjamKilat Abadi", "confidence": 93},
                {"entity_type": "location", "entity_value": "Jl. Kenanga No. 45 Surabaya", "confidence": 90},
                {"entity_type": "date_time", "entity_value": "12 Nov 2026 15:40", "confidence": 95},
                {"entity_type": "key_event", "entity_value": "Pengiriman foto KTP dan status utang ke atasan korban", "confidence": 92},
            ],
        },
    },
    {
        "evidence_id": "demo-a-ev-3",
        "file_name": "sms_buram_terpotong_03.png",
        "mime_type": "text/plain",
        "raw_text": "[13 Nov 2026] Teks screenshot agak buram: ... segera selesaikan kewajiban ...",
        "cached": {
            "category": ViolationCategory.HARASSMENT,
            "severity": SeverityLevel.MEDIUM,
            "reason": "Screenshot terlihat sebagian buram dengan nada desakan penagihan; perlu verifikasi manusia pada HITL Gate 1 untuk memastikan konteks lengkap.",
            "confidence": 62,
            "entities": [
                {"entity_type": "date_time", "entity_value": "13 Nov 2026", "confidence": 70},
                {"entity_type": "key_event", "entity_value": "Desakan penyelesaian tagihan (teks sebagian buram)", "confidence": 60},
            ],
        },
    },
]

_SCENARIO_B_EVIDENCES_RAW: list[dict[str, Any]] = [
    {
        "evidence_id": "demo-b-ev-1",
        "file_name": "wa_pengingat_0800.png",
        "mime_type": "text/plain",
        "raw_text": "[14 Nov 2026 08:05] PinjamAman Resmi (081200009901): Selamat pagi Bagas Pratama, tagihan cicilan Anda jatuh tempo hari ini.",
        "cached": {
            "category": ViolationCategory.NORMAL,
            "severity": SeverityLevel.LOW,
            "reason": "Pengingat tagihan jatuh tempo yang sopan dari PinjamAman Resmi pada pagi hari.",
            "confidence": 93,
            "entities": [
                {"entity_type": "organization", "entity_value": "PinjamAman Resmi", "confidence": 94},
                {"entity_type": "victim", "entity_value": "Bagas Pratama", "confidence": 92},
                {"entity_type": "phone_number", "entity_value": "081200009901", "confidence": 94},
                {"entity_type": "date_time", "entity_value": "14 Nov 2026 08:05", "confidence": 95},
            ],
        },
    },
    {
        "evidence_id": "demo-b-ev-2",
        "file_name": "wa_pengingat_1130.png",
        "mime_type": "text/plain",
        "raw_text": "[14 Nov 2026 11:30] PinjamAman Resmi (081200009901): Pengingat kedua hari ini untuk Bagas Pratama, mohon segera bayar melalui VA.",
        "cached": {
            "category": ViolationCategory.NORMAL,
            "severity": SeverityLevel.LOW,
            "reason": "Pengingat pembayaran kedua pada hari yang sama dari PinjamAman Resmi.",
            "confidence": 92,
            "entities": [
                {"entity_type": "organization", "entity_value": "PinjamAman Resmi", "confidence": 94},
                {"entity_type": "victim", "entity_value": "Bagas Pratama", "confidence": 92},
                {"entity_type": "date_time", "entity_value": "14 Nov 2026 11:30", "confidence": 94},
            ],
        },
    },
    {
        "evidence_id": "demo-b-ev-3",
        "file_name": "sms_pengingat_1510.png",
        "mime_type": "text/plain",
        "raw_text": "[14 Nov 2026 15:10] PinjamAman Resmi: Tagihan Anda belum terbayar, silakan selesaikan hari ini.",
        "cached": {
            "category": ViolationCategory.NORMAL,
            "severity": SeverityLevel.LOW,
            "reason": "Pesan SMS pengingat ketiga pada tanggal 14 Nov 2026.",
            "confidence": 91,
            "entities": [
                {"entity_type": "organization", "entity_value": "PinjamAman Resmi", "confidence": 93},
                {"entity_type": "date_time", "entity_value": "14 Nov 2026 15:10", "confidence": 93},
            ],
        },
    },
    {
        "evidence_id": "demo-b-ev-4",
        "file_name": "wa_pengingat_2045.png",
        "mime_type": "text/plain",
        "raw_text": "[14 Nov 2026 20:45] PinjamAman Resmi: Mohon segera konfirmasi pembayaran Anda malam ini.",
        "cached": {
            "category": ViolationCategory.NORMAL,
            "severity": SeverityLevel.LOW,
            "reason": "Pesan keempat pada hari yang sama dari PinjamAman Resmi.",
            "confidence": 92,
            "entities": [
                {"entity_type": "organization", "entity_value": "PinjamAman Resmi", "confidence": 93},
                {"entity_type": "date_time", "entity_value": "14 Nov 2026 20:45", "confidence": 94},
            ],
        },
    },
]


def _build_scenario(
    scenario_id: str,
    title: str,
    description: str,
    raw_items: list[dict[str, Any]],
) -> dict[str, Any]:
    evidences: list[dict[str, Any]] = []
    for item in raw_items:
        evidences.append(
            {
                "evidence_id": item["evidence_id"],
                "file_name": item["file_name"],
                "mime_type": item["mime_type"],
                "sha256": _sha256(item["raw_text"]),
                "raw_text": item["raw_text"],
            }
        )
    return {
        "scenario_id": scenario_id,
        "title": title,
        "description": description,
        "is_synthetic_demo": True,
        "evidences": evidences,
    }


DEMO_SCENARIOS: dict[str, dict[str, Any]] = {
    "demo-illegal-satgas": _build_scenario(
        scenario_id="demo-illegal-satgas",
        title="Skenario A: Pinjol Ilegal (Ancaman + Sebar KTP + Bukti Buram)",
        description=(
            "Simulasi 100% data sintetis korban Sinta Dewi menghadapi 'PinjamKilat Abadi' — "
            "memicu deteksi Satgas PASTI OJK & verifikasi manual HITL Gate 1 untuk 1 screenshot buram."
        ),
        raw_items=_SCENARIO_A_EVIDENCES_RAW,
    ),
    "demo-legal-flooding": _build_scenario(
        scenario_id="demo-legal-flooding",
        title="Skenario B: Pinjol Legal OJK Flooding >3x/Hari",
        description=(
            "Simulasi 100% data sintetis korban Bagas Pratama menghadapi 'PinjamAman Resmi' — "
            "4 pesan tampak normal secara terpisah, tetapi korelasi timeline mendeteksi pelanggaran POJK 22/2023 Pasal 62(2)d (>3x/hari)."
        ),
        raw_items=_SCENARIO_B_EVIDENCES_RAW,
    ),
}


def get_demo_cached_analyses() -> dict[str, EvidenceAnalysis]:
    """Return pre-seeded SHA-256 -> EvidenceAnalysis map for zero-quota-risk demo runs."""
    cache: dict[str, EvidenceAnalysis] = {}
    for raw_item in [*_SCENARIO_A_EVIDENCES_RAW, *_SCENARIO_B_EVIDENCES_RAW]:
        digest = _sha256(raw_item["raw_text"])
        cached = raw_item["cached"]
        confidence = int(cached["confidence"])
        cache[digest] = EvidenceAnalysis(
            evidence_id=raw_item["evidence_id"],
            category=cached["category"],
            severity=cached["severity"],
            reason=cached["reason"],
            confidence=confidence,
            entities=[EntityItem(**ent) for ent in cached["entities"]],
            needs_human_verification=confidence < 75,
            status="success",
        )
    return cache


def list_demo_scenarios() -> list[dict[str, Any]]:
    """List available synthetic 1-click demo scenarios."""
    return list(DEMO_SCENARIOS.values())


def get_demo_scenario(scenario_id: str) -> dict[str, Any] | None:
    """Return a single demo scenario payload by scenario_id."""
    return DEMO_SCENARIOS.get(scenario_id)


def get_demo_evidence_inputs(scenario_id: str) -> list[EvidenceInput]:
    """Return validated EvidenceInput models for a given demo scenario."""
    scenario = get_demo_scenario(scenario_id)
    if not scenario:
        return []
    return [EvidenceInput(**ev) for ev in scenario["evidences"]]
