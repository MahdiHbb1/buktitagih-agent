"""Adaptive Investigation Orchestrator and mandatory HITL Execution Guard."""

from __future__ import annotations

import time
from collections.abc import Generator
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
    LegalityResult,
    RegulationChunk,
    TimelineFinding,
)
from app.services.case_store import CaseStore
from app.services.email_dispatcher import SandboxEmailDispatcher
from app.services.redactor import redact_dict, redact_text
from app.tools.complaint_planner import prepare_complaint_plan
from app.tools.guidance_synthesizer import generate_case_guidance
from app.tools.ojk_legality import check_ojk_legality
from app.tools.regulation_rag import retrieve_regulations
from app.tools.timeline_correlator import correlate_case_timeline
from app.tools.vision_analyzer import VisionAnalyzer


class HitlGuardError(Exception):
    """Raised when an execution call violates the Human-in-the-Loop state machine."""


def plan_investigation(evidences: list[EvidenceInput]) -> list[str]:
    """Decompose a multi-evidence case into explicit adaptive sub-tasks."""
    count = len(evidences)
    return [
        f"Sub-task 1: Ekstraksi teks/gambar, entitas, & klasifikasi pelanggaran pada {count} bukti (Vision + SHA-256 Cache)",
        "Sub-task 2: Verifikasi status legalitas entitas penagih (OJK Berizin vs Daftar Ilegal Satgas PASTI)",
        "Sub-task 3: Korelasi kronologi lintas-bukti & deteksi pelanggaran frekuensi (>3x/hari) + eskalasi bukti buram",
        "Sub-task 4: Pengambilan pasal hukum relevan berbasis Hybrid RAG (TF-IDF + Metadata Regulasi)",
        "Sub-task 5: Penyusunan penjelasan sederhana, mitigasi darurat, & langkah tindak lanjut resmi",
        "Sub-task 6: Penyusunan 3 draf artefak pengaduan & penguncian di Gerbang Persetujuan Manusia (HITL)",
    ]


class InvestigationOrchestrator:
    """Runs the 6-tool autonomous investigation pipeline and enforces HITL before execution."""

    def __init__(
        self,
        store: CaseStore,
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
        analyses: list[EvidenceAnalysis] = [self._vision.analyze(ev) for ev in evidences]
        dur_ms = int((time.perf_counter() - t0) * 1000)
        yield _emit(
            "tool_result",
            {
                "tool_name": "analyze_evidence_vision",
                "duration_ms": dur_ms,
                "summary": f"{len(analyses)} bukti selesai dianalisis ({sum(1 for a in analyses if a.needs_human_verification)} perlu verifikasi manual).",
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
        yield _emit(
            "tool_result",
            {
                "tool_name": "check_ojk_legality",
                "duration_ms": dur_ms,
                "summary": f"Status: {legality.status.value} -> Kanal: {', '.join(legality.recommended_channels)}",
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
        timeline: TimelineFinding = correlate_case_timeline(analyses)
        dur_ms = int((time.perf_counter() - t0) * 1000)
        yield _emit(
            "tool_result",
            {
                "tool_name": "correlate_case_timeline",
                "duration_ms": dur_ms,
                "summary": (
                    f"Maks kontak/hari: {timeline.max_contacts_per_day}, "
                    f"Flooding: {timeline.flooding_detected}, "
                    f"Verifikasi HITL: {len(timeline.needs_human_verification_ids)} bukti."
                ),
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
        )
        dur_ms = int((time.perf_counter() - t0) * 1000)
        for analysis in analyses:
            analysis_cats = [analysis.category.value]
            analysis.regulation_reference = retrieve_regulations(
                categories=analysis_cats,
                legality_status=legality.status,
                has_flooding=timeline.flooding_detected,
                query=analysis.reason,
            )
        yield _emit(
            "tool_result",
            {
                "tool_name": "retrieve_regulations",
                "duration_ms": dur_ms,
                "summary": f"{len(regulations)} referensi pasal Hybrid RAG terverifikasi ditemukan.",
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
                "summary": f"Risiko {guidance.risk_level}: {len(guidance.immediate_mitigation)} mitigasi, {len(guidance.next_steps)} langkah lanjut ({guidance.generated_by}).",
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
                "summary": f"Draf siap ditinjau ({len(drafts.pii_candidates)} kandidat PII terdeteksi).",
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
            "evidences": [ev.model_dump() for ev in evidences],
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
            )
            record["status"] = CaseStatus.REJECTED.value
            record["audit_logs"].append(audit.model_dump(mode="json"))
            return self._store.save(case_id, record)

        # Decision == APPROVED: apply entity edits & mandatory PII redaction
        redacted_values = list(payload.redacted_entity_values)
        if payload.edited_entities:
            edited_map = {(e.entity_type, e.entity_value): e for e in payload.edited_entities}
            for analysis in record["analyses"]:
                for idx, ent in enumerate(analysis.get("entities", [])):
                    key = (ent["entity_type"], ent["entity_value"])
                    if key in edited_map:
                        analysis["entities"][idx] = edited_map[key].model_dump()
                    if analysis["entities"][idx].get("is_pii_redacted"):
                        redacted_values.append(analysis["entities"][idx]["entity_value"])

        draft_pkg = redact_dict(dict(record["draft_package"]), redacted_values)
        redacted_subject = redact_text(draft_pkg["email_subject"], redacted_values)
        redacted_email_body = redact_text(draft_pkg["email_body"], redacted_values)

        audit = AuditRecord(
            case_id=case_id,
            gate_name="HITL_GATE_2_EXECUTION",
            decision="APPROVED",
            redacted_count=len(set(redacted_values)),
            reviewer_note=payload.reviewer_note,
        )
        audit_dict = audit.model_dump(mode="json")
        record["audit_logs"].append(audit_dict)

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
            },
        }
        final_pdf_data = redact_dict(final_pdf_raw, redacted_values)

        dispatch_receipt = self._dispatcher.send_complaint_email(
            requested_recipient=payload.recipient_email,
            subject=redacted_subject,
            body=redacted_email_body,
        )

        record["status"] = CaseStatus.EXECUTED.value
        record["draft_package"] = draft_pkg
        record["final_pdf_data"] = final_pdf_data
        record["execution_receipt"] = dispatch_receipt
        return self._store.save(case_id, record)
