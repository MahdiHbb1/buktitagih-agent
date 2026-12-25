"""Adaptive Investigation Orchestrator and mandatory HITL Execution Guard."""

from __future__ import annotations

import hashlib
import json
import time
from collections.abc import Generator
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from typing import Any

from app.schemas import (
    AuditRecord,
    CaseGuidance,
    CaseStatus,
    DraftPackage,
    EvidenceAnalysis,
    EvidenceInput,
    HitlApprovalPayload,
    HitlVerifyPayload,
    LegalityResult,
    LegalityStatus,
    RegulationChunk,
    TimelineFinding,
)
from app.services.case_store import CaseStoreProtocol
from app.services.email_dispatcher import SandboxEmailDispatcher
from app.services.redactor import redact_dict, redact_text, redact_unmatched_nik
from app.tools.complaint_planner import prepare_complaint_plan
from app.tools.guidance_synthesizer import generate_case_guidance
from app.tools.ojk_legality import check_ojk_legality
from app.tools.regulation_rag import retrieve_regulations
from app.tools.timeline_correlator import correlate_case_timeline
from app.tools.vision_analyzer import VisionAnalyzer


class HitlGuardError(Exception):
    """Raised when an execution call violates the Human-in-the-Loop state machine."""


def _dedupe_redactions(values: list[str]) -> list[str]:
    """Return non-empty, stripped PII values in first-seen order without duplicates."""
    return list(dict.fromkeys(v.strip() for v in values if isinstance(v, str) and v.strip()))


def _apply_edited_entities(
    record: dict[str, Any],
    edited_entities: list[Any],
    redacted_values: list[str],
) -> None:
    """Apply human-edited entities in place, matching by evidence + original value.

    Falls back to (entity_type, entity_value) matching for legacy payloads without
    ``evidence_id``/``original_value`` metadata.
    """
    by_evidence: dict[tuple[str | None, str, str], Any] = {}
    by_value: dict[tuple[str, str], Any] = {}
    for item in edited_entities:
        original = (getattr(item, "original_value", None) or item.entity_value).strip()
        by_evidence[(getattr(item, "evidence_id", None), item.entity_type, original)] = item
        by_value[(item.entity_type, original)] = item

    for analysis in record.get("analyses", []):
        evidence_id = analysis.get("evidence_id")
        for idx, ent in enumerate(analysis.get("entities", [])):
            current_value = ent.get("entity_value", "")
            edited = None
            if edited_entities:
                edited = by_evidence.get((evidence_id, ent["entity_type"], current_value))
                if edited is None:
                    edited = by_evidence.get((None, ent["entity_type"], current_value))
                if edited is None:
                    edited = by_value.get((ent["entity_type"], current_value))
            if edited is not None:
                updated_ent = dict(ent)
                updated_ent["entity_value"] = edited.entity_value.strip() or current_value
                updated_ent["confidence"] = edited.confidence
                updated_ent["is_pii_redacted"] = edited.is_pii_redacted
                updated_ent["verified_by_human"] = edited.verified_by_human
                updated_ent.pop("original_value", None)
                updated_ent.pop("evidence_id", None)
                analysis["entities"][idx] = updated_ent
            if analysis["entities"][idx].get("is_pii_redacted"):
                updated_value = analysis["entities"][idx]["entity_value"]
                redacted_values.append(updated_value)
                # If the human redacted an edited entity, also mask the pre-edit value
                # that may still appear in drafts generated before Gate 1.
                if current_value and current_value != updated_value:
                    redacted_values.append(current_value)


def plan_investigation(evidences: list[EvidenceInput]) -> list[str]:
    """Decompose a multi-evidence case into explicit adaptive sub-tasks."""
    count = len(evidences)
    return [
        f"Sub-task 1: Membaca teks dan gambar dari {count} bukti yang diunggah",
        "Sub-task 2: Mengecek izin aplikasi penagih di daftar resmi OJK",
        "Sub-task 3: Menyusun urutan waktu kejadian dan menghitung frekuensi penagihan harian",
        "Sub-task 4: Mencocokkan temuan dengan pasal hukum perlindungan konsumen RI",
        "Sub-task 5: Menyusun langkah darurat dan daftar kanal pengaduan resmi",
        "Sub-task 6: Menyiapkan 3 draf laporan yang menunggu persetujuan Anda",
    ]


class InvestigationOrchestrator:
    """Runs the 6-tool autonomous investigation pipeline and enforces HITL before execution."""

    def __init__(
        self,
        store: CaseStoreProtocol,
        dispatcher: SandboxEmailDispatcher,
        vision_analyzer: VisionAnalyzer | None = None,
        guidance_use_llm: bool = True,
    ) -> None:
        self._store = store
        self._dispatcher = dispatcher
        self._vision = vision_analyzer or VisionAnalyzer()
        self._guidance_use_llm = guidance_use_llm

    def stream_investigation(
        self,
        case_id: str,
        evidences: list[EvidenceInput],
    ) -> Generator[dict[str, Any], None, dict[str, Any]]:
        """Execute all 6 tools step-by-step, yielding structured trace events before HITL pause."""
        plan_steps = plan_investigation(evidences)
        trace_events: list[dict[str, Any]] = []

        def _emit(event_name: str, payload: dict[str, Any]) -> dict[str, Any]:
            ev = {
                "event": event_name,
                "timestamp": datetime.now(timezone.utc).isoformat(),
                **payload,
            }
            trace_events.append(ev)
            return ev

        yield _emit("plan_created", {"case_id": case_id, "steps": plan_steps})

        # Tool 1: Vision & Text Evidence Analysis
        yield _emit(
            "tool_start",
            {"tool_name": "analyze_evidence_vision", "detail": f"Memproses {len(evidences)} bukti"},
        )
        t0 = time.perf_counter()
        if len(evidences) > 1:
            with ThreadPoolExecutor(max_workers=min(2, len(evidences))) as executor:
                analyses = list(executor.map(self._vision.analyze, evidences))
        else:
            analyses = [self._vision.analyze(ev) for ev in evidences]
        dur_ms = int((time.perf_counter() - t0) * 1000)
        need_verify = sum(1 for a in analyses if a.needs_human_verification)
        vision_summary = (
            f"{len(analyses)} bukti terbaca jelas."
            if need_verify == 0
            else f"{len(analyses)} bukti selesai dibaca ({need_verify} bukti buram perlu Anda periksa)."
        )
        yield _emit(
            "tool_result",
            {
                "tool_name": "analyze_evidence_vision",
                "duration_ms": dur_ms,
                "summary": vision_summary,
            },
        )

        # Tool 2: OJK Legality Lookup
        org_names: list[str] = []
        for analysis in analyses:
            for ent in analysis.entities:
                if ent.entity_type == "organization" and ent.entity_value not in org_names:
                    org_names.append(ent.entity_value)

        yield _emit(
            "tool_start",
            {"tool_name": "check_ojk_legality", "detail": f"Memeriksa entitas: {org_names or ['(tidak terdeteksi)']}"},
        )
        t0 = time.perf_counter()
        legality: LegalityResult = check_ojk_legality(org_names)
        dur_ms = int((time.perf_counter() - t0) * 1000)
        legality_label = {
            LegalityStatus.LEGAL_OJK: "Berizin resmi OJK",
            LegalityStatus.ILEGAL_TERIDENTIFIKASI: "Terindikasi pinjol ilegal",
            LegalityStatus.TIDAK_TERDAFTAR: "Tidak tercatat di daftar OJK",
        }.get(legality.status, "Perlu pengecekan OJK")
        yield _emit(
            "tool_result",
            {
                "tool_name": "check_ojk_legality",
                "duration_ms": dur_ms,
                "summary": f"{legality_label}. Kanal disarankan: {', '.join(legality.recommended_channels)}.",
            },
        )
        yield _emit(
            "adaptive_branch",
            {
                "branch": legality.status.value,
                "recommended_channels": legality.recommended_channels,
                "rationale": legality.rationale,
            },
        )

        # Tool 3: Cross-Evidence Timeline Correlation
        yield _emit(
            "tool_start",
            {"tool_name": "correlate_case_timeline", "detail": "Mengurutkan kronologi & menghitung frekuensi harian"},
        )
        t0 = time.perf_counter()
        timeline: TimelineFinding = correlate_case_timeline(
            analyses,
            evidence_texts=[ev.raw_text or "" for ev in evidences],
        )
        dur_ms = int((time.perf_counter() - t0) * 1000)
        freq_summary = (
            f"Terdeteksi penagihan berulang ({timeline.max_contacts_per_day} kali dalam 1 hari, melampaui batas 3 kali/hari)."
            if timeline.flooding_detected
            else f"Frekuensi tercatat {timeline.max_contacts_per_day} kali/hari (masih dalam batas wajar 3 kali/hari)."
        )
        verify_tail = (
            f" {len(timeline.needs_human_verification_ids)} bukti perlu diperiksa manual."
            if timeline.needs_human_verification_ids
            else " Semua bukti terbaca jelas."
        )
        yield _emit(
            "tool_result",
            {
                "tool_name": "correlate_case_timeline",
                "duration_ms": dur_ms,
                "summary": f"{freq_summary}{verify_tail}",
            },
        )

        # Tool 4: Hybrid TF-IDF + Metadata Regulation RAG
        categories = [a.category.value for a in analyses]
        combined_query = " ".join(
            [a.reason for a in analyses] + [e.raw_text or "" for e in evidences]
        )
        yield _emit(
            "tool_start",
            {"tool_name": "retrieve_regulations", "detail": f"Hybrid RAG untuk {sorted(set(categories))}"},
        )
        t0 = time.perf_counter()
        regulations: list[RegulationChunk] = retrieve_regulations(
            categories=categories,
            legality_status=legality.status,
            has_flooding=timeline.flooding_detected,
            query=combined_query,
            has_out_of_hours=timeline.out_of_hours_detected,
        )
        dur_ms = int((time.perf_counter() - t0) * 1000)
        for analysis in analyses:
            analysis_cats = [analysis.category.value]
            analysis.regulation_reference = retrieve_regulations(
                categories=analysis_cats,
                legality_status=legality.status,
                has_flooding=timeline.flooding_detected,
                query=analysis.reason,
                has_out_of_hours=timeline.out_of_hours_detected,
            )
        rag_summary = (
            f"Ditemukan {len(regulations)} pasal hukum yang relevan dari basis data regulasi RI."
            if len(regulations) > 0
            else "Belum ada pelanggaran pasal hukum yang cocok pada bukti yang diunggah."
        )
        yield _emit(
            "tool_result",
            {
                "tool_name": "retrieve_regulations",
                "duration_ms": dur_ms,
                "summary": rag_summary,
            },
        )

        # Tool 5: Consumer Guidance, Immediate Mitigation & Actionable Next Steps
        yield _emit(
            "tool_start",
            {"tool_name": "synthesize_case_guidance", "detail": "Menyusun ringkasan, mitigasi darurat, & langkah lanjut"},
        )
        t0 = time.perf_counter()
        guidance: CaseGuidance = generate_case_guidance(
            analyses=analyses,
            legality=legality,
            timeline=timeline,
            regulations=regulations,
            use_llm=self._guidance_use_llm and not legality.is_synthetic_demo,
        )
        dur_ms = int((time.perf_counter() - t0) * 1000)
        yield _emit(
            "tool_result",
            {
                "tool_name": "synthesize_case_guidance",
                "duration_ms": dur_ms,
                "summary": f"Tingkat risiko {guidance.risk_level}: disiapkan {len(guidance.immediate_mitigation)} langkah cepat dan {len(guidance.next_steps)} kanal pengaduan resmi.",
            },
        )

        # Tool 6: Prepare Layer 3 Complaint Drafts
        yield _emit(
            "tool_start",
            {"tool_name": "prepare_complaint_plan", "detail": "Menyusun 3 draf artefak pra-persetujuan HITL"},
        )
        t0 = time.perf_counter()
        drafts: DraftPackage = prepare_complaint_plan(
            case_id=case_id,
            analyses=analyses,
            legality=legality,
            timeline=timeline,
            regulations=regulations,
        )
        dur_ms = int((time.perf_counter() - t0) * 1000)
        yield _emit(
            "tool_result",
            {
                "tool_name": "prepare_complaint_plan",
                "duration_ms": dur_ms,
                "summary": f"3 draf laporan siap Anda tinjau ({len(drafts.pii_candidates)} data pribadi siap disensor).",
            },
        )
        yield _emit("draft_ready", {"pii_candidates": drafts.pii_candidates})

        next_status = (
            CaseStatus.AWAITING_VERIFICATION
            if timeline.needs_human_verification_ids
            else CaseStatus.AWAITING_APPROVAL
        )
        yield _emit(
            "hitl_required",
            {
                "status": next_status.value,
                "needs_human_verification_ids": timeline.needs_human_verification_ids,
                "message": "Investigasi selesai. Eksekusi PDF & email dikunci sampai disetujui manusia.",
            },
        )

        case_record: dict[str, Any] = {
            "case_id": case_id,
            "status": next_status.value,
            "evidences": [ev.model_dump(exclude={"content_base64"}) for ev in evidences],
            "plan_steps": plan_steps,
            "trace_events": trace_events,
            "analyses": [a.model_dump() for a in analyses],
            "legality": legality.model_dump(),
            "timeline": timeline.model_dump(),
            "regulations": [r.model_dump() for r in regulations],
            "guidance": guidance.model_dump(),
            "draft_package": drafts.model_dump(),
            "audit_logs": [],
            "execution_receipt": None,
            "final_pdf_data": None,
        }
        self._store.save(case_id, case_record)
        return case_record

    def run_investigation(self, case_id: str, evidences: list[EvidenceInput]) -> dict[str, Any]:
        """Run investigation synchronously and return the persisted CaseRecord."""
        gen = self.stream_investigation(case_id, evidences)
        try:
            while True:
                next(gen)
        except StopIteration as done:
            return done.value

    def verify_gate_one(
        self,
        case_id: str,
        payload: HitlVerifyPayload,
    ) -> dict[str, Any]:
        """Persist HITL Gate 1 entity edits & PII redaction selections before Gate 2."""
        record = self._store.get(case_id)
        if not record:
            raise HitlGuardError(f"Case '{case_id}' belum diinvestigasi.")

        current_status = CaseStatus(record["status"])
        if current_status in {CaseStatus.EXECUTED, CaseStatus.REJECTED}:
            raise HitlGuardError(
                f"Kasus '{case_id}' sudah berstatus terminal '{current_status.value}'."
            )

        redacted_values = list(payload.redacted_entity_values)
        _apply_edited_entities(record, payload.edited_entities, redacted_values)
        unique_redacted = _dedupe_redactions(redacted_values)
        held_ids = list(dict.fromkeys(payload.held_evidence_ids))

        record.setdefault("timeline", {})["held_evidence_ids"] = held_ids
        record["gate_one_redaction"] = {
            "redacted_entity_values": unique_redacted,
            "held_evidence_ids": held_ids,
            "saved_at": datetime.now(timezone.utc).isoformat(),
        }
        record["status"] = CaseStatus.AWAITING_APPROVAL.value
        audit = AuditRecord(
            case_id=case_id,
            gate_name="HITL_GATE_1_VERIFICATION",
            decision="REVISED",
            redacted_count=len(unique_redacted),
            reviewer_note=payload.reviewer_note or "Verifikasi fakta & sensor PII Gate 1 disimpan.",
            actor="human:pelapor-anonim",
            action="VERIFY_FACTS_AND_REDACT_PII",
            result="GATE_1_SAVED",
        )
        record.setdefault("audit_logs", []).append(audit.model_dump(mode="json"))
        return self._store.save(case_id, record)

    def execute_after_approval(
        self,
        case_id: str,
        payload: HitlApprovalPayload,
    ) -> dict[str, Any]:
        """Enforce HITL gate and execute final PDF packaging + sandbox email dispatch."""
        record = self._store.get(case_id)
        if not record:
            raise HitlGuardError(f"Case '{case_id}' belum diinvestigasi.")

        current_status = CaseStatus(record["status"])
        if current_status not in {CaseStatus.AWAITING_VERIFICATION, CaseStatus.AWAITING_APPROVAL, CaseStatus.REVISION_REQUESTED}:
            raise HitlGuardError(
                f"Aksi diblokir: status kasus saat ini '{current_status.value}' tidak berada pada gerbang persetujuan HITL."
            )

        if payload.decision == "REVISED":
            raise HitlGuardError("Gunakan endpoint /copilot untuk melakukan revisi draf sebelum eksekusi.")

        if payload.decision == "REJECTED":
            audit = AuditRecord(
                case_id=case_id,
                gate_name="HITL_GATE_2_EXECUTION",
                decision="REJECTED",
                redacted_count=0,
                reviewer_note=payload.reviewer_note,
                actor="human:pelapor-anonim",
                action="REJECT_EXECUTION",
                result="REJECTED_NO_DISPATCH",
            )
            record["status"] = CaseStatus.REJECTED.value
            record["audit_logs"].append(audit.model_dump(mode="json"))
            return self._store.save(case_id, record)

        if not (payload.confirm_facts and payload.confirm_privacy and payload.confirm_sandbox):
            raise HitlGuardError(
                "Persetujuan Gate 2 memerlukan konfirmasi pemeriksaan fakta, privasi, dan pengiriman Sandbox."
            )

        # Decision == APPROVED: apply entity edits & mandatory PII redaction.
        # Include Gate 1 persisted redactions as a fail-safe so a stale client cannot leak PII.
        redacted_values = list(payload.redacted_entity_values)
        gate_one = record.get("gate_one_redaction") or {}
        redacted_values.extend(gate_one.get("redacted_entity_values") or [])
        _apply_edited_entities(record, payload.edited_entities, redacted_values)
        unique_redacted = _dedupe_redactions(redacted_values)

        draft_pkg = dict(record["draft_package"])
        redacted_draft_pkg = redact_dict(draft_pkg, unique_redacted)
        if unique_redacted:
            for key, val in list(redacted_draft_pkg.items()):
                if isinstance(val, str):
                    redacted_draft_pkg[key] = redact_unmatched_nik(val)
        redacted_subject = redacted_draft_pkg["email_subject"]
        redacted_email_body = redacted_draft_pkg["email_body"]

        audit = AuditRecord(
            case_id=case_id,
            gate_name="HITL_GATE_2_EXECUTION",
            decision="APPROVED",
            redacted_count=len(unique_redacted),
            reviewer_note=payload.reviewer_note,
            actor="human:pelapor-anonim",
            action="APPROVE_AND_DISPATCH_SANDBOX",
            result="EXECUTED_SANDBOX",
        )
        audit_dict = audit.model_dump(mode="json")

        gate_two_confirmations = {
            "confirm_facts": bool(payload.confirm_facts),
            "confirm_privacy": bool(payload.confirm_privacy),
            "confirm_sandbox": bool(payload.confirm_sandbox),
        }

        final_pdf_raw = {
            "case_id": case_id,
            "title": draft_pkg["pdf_summary_title"],
            "legality": record["legality"],
            "guidance": record.get("guidance"),
            "chronology": draft_pkg["pdf_chronology"],
            "regulations": record["regulations"],
            "entities": [
                ent
                for analysis in record["analyses"]
                for ent in analysis.get("entities", [])
            ],
            "evidences": [
                {
                    "evidence_id": ev["evidence_id"],
                    "file_name": ev["file_name"],
                    "sha256": ev["sha256"],
                }
                for ev in record["evidences"]
            ],
            "hitl_stamp": {
                "status": "APPROVED_BY_HUMAN",
                "decided_at": audit_dict["decided_at"],
                "redacted_count": audit_dict["redacted_count"],
                "reviewer_note": payload.reviewer_note,
                "confirmations": gate_two_confirmations,
            },
        }
        final_pdf_data = redact_dict(final_pdf_raw, unique_redacted)
        document_hash = hashlib.sha256(
            json.dumps(final_pdf_data, ensure_ascii=False, sort_keys=True, default=str).encode("utf-8")
        ).hexdigest()
        audit_dict["document_hash"] = document_hash
        final_pdf_data["hitl_stamp"]["document_hash"] = document_hash
        record["audit_logs"].append(audit_dict)

        dispatch_receipt = self._dispatcher.send_complaint_email(
            requested_recipient=payload.recipient_email,
            subject=redacted_subject,
            body=redacted_email_body,
        )

        # ADR-004: persist redacted draft_package alongside final_pdf_data and execution_receipt
        record["gate_two_confirmations"] = gate_two_confirmations
        record["draft_package"] = redacted_draft_pkg
        record["status"] = CaseStatus.EXECUTED.value
        record["final_pdf_data"] = final_pdf_data
        record["execution_receipt"] = dispatch_receipt
        return self._store.save(case_id, record)
