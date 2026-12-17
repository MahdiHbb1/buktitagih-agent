"""RAG-grounded Case Co-Pilot powered by Gemini with structured HITL-safe draft revision."""

from __future__ import annotations

import json
import os
import re
from typing import Any

from app.prompts.evidence_analyzer import CASE_COPILOT_SYSTEM_PROMPT
from app.schemas import AuditRecord, CaseStatus, LegalityStatus
from app.services.case_store import CaseStoreProtocol
from app.tools.regulation_rag import search_regulations_by_query

_FENCE_RE = re.compile(r"^```(?:json)?\s*|\s*```$", flags=re.IGNORECASE | re.MULTILINE)


class CaseLockedError(Exception):
    """Raised when a Co-Pilot revision is attempted on a terminal (executed/rejected) case."""


def update_complaint_draft(
    draft_package: dict[str, Any],
    *,
    append_chronology_note: str | None = None,
    append_email_note: str | None = None,
    replace_chronology: str | None = None,
    new_reply_draft: str | None = None,
) -> dict[str, Any]:
    """Tool callable by Case Co-Pilot to update draft text without executing external actions."""
    updated = dict(draft_package)
    if replace_chronology:
        updated["pdf_chronology"] = replace_chronology.strip()
        if "KRONOLOGI BUKTI:\n" in updated.get("email_body", "") and "\n\nDASAR REGULASI TERKAIT:" in updated["email_body"]:
            before_chr, rest = updated["email_body"].split("KRONOLOGI BUKTI:\n", 1)
            _, after_chr = rest.split("\n\nDASAR REGULASI TERKAIT:", 1)
            updated["email_body"] = (
                f"{before_chr}KRONOLOGI BUKTI:\n{replace_chronology.strip()}\n\nDASAR REGULASI TERKAIT:{after_chr}"
            )
    if append_chronology_note:
        updated["pdf_chronology"] = f"{updated['pdf_chronology']}\nCatatan Tambahan: {append_chronology_note}"
    if append_email_note:
        marker = "\n\nDASAR REGULASI TERKAIT:"
        if marker in updated["email_body"]:
            head, tail = updated["email_body"].split(marker, 1)
            updated["email_body"] = f"{head}\nCatatan Tambahan: {append_email_note}{marker}{tail}"
        else:
            updated["email_body"] = f"{updated['email_body']}\n\nCatatan Tambahan: {append_email_note}"
    if new_reply_draft:
        updated["reply_draft_to_collector"] = new_reply_draft
    return updated


class CaseCopilot:
    """RAG-grounded Case Co-Pilot explaining violations, mitigation, next steps, and revising drafts."""

    def __init__(self, store: CaseStoreProtocol) -> None:
        self._store = store

    def _ask_gemini_structured(
        self,
        record: dict[str, Any],
        user_message: str,
        live_rag_hits: list[dict[str, Any]],
    ) -> dict[str, Any] | None:
        api_key = os.getenv("GEMINI_API_KEY", "").strip()
        if not api_key:
            return None
        try:
            from google import genai
            from google.genai import types

            client = genai.Client(
                api_key=api_key,
                http_options=types.HttpOptions(
                    timeout=12_000,
                    retry_options=types.HttpRetryOptions(attempts=1),
                ),
            )
            regs = "; ".join(f"{r['law']} {r['article']}: {r['note']}" for r in record.get("regulations", []))
            live_rag = "; ".join(
                f"{r['law']} {r['article']} ({int(r.get('relevance_score', 0) * 100)}%)"
                for r in live_rag_hits
            )
            guidance = record.get("guidance") or {}
            mitigation_str = "; ".join(
                f"{m['title']}: {m['action_detail']}" for m in guidance.get("immediate_mitigation", [])
            )
            next_str = "; ".join(
                f"{n['step_order']}. {n['channel_name']} ({n['contact_or_portal']})"
                for n in guidance.get("next_steps", [])
            )
            prompt = (
                f"Status legalitas OJK: {record['legality']['status']} ({record['legality'].get('matched_name') or 'N/A'})\n"
                f"Kanal: {', '.join(record['legality'].get('recommended_channels', []))}\n"
                f"Ringkasan kasus: {guidance.get('plain_summary', '')}\n"
                f"Mitigasi darurat: {mitigation_str}\n"
                f"Langkah lanjut: {next_str}\n"
                f"Pasal kasus: {regs or 'Belum terdeteksi'}\n"
                f"Hasil Hybrid RAG pertanyaan ini: {live_rag or 'Tidak ada tambahan'}\n"
                f"Kronologi PDF saat ini:\n{record['draft_package'].get('pdf_chronology', '')}\n\n"
                f"Pertanyaan/permintaan pengguna: {user_message}\n\n"
                "Aturan edit JSON: jika pengguna meminta TAMBAH/CATAT informasi baru, isi 'append_chronology_note' dan 'append_email_note' secara ringkas tanpa menulis ulang kronologi lama. Isi 'replace_chronology' HANYA jika pengguna meminta persingkat/ubah susunan kronologi.\n"
                "Balas HANYA dengan JSON valid: "
                '{"reply": "jawaban bahasa Indonesia jelas + langkah praktis/mitigasi + disclaimer bukan nasihat hukum", '
                '"append_chronology_note": null atau string jika diminta tambah catatan, '
                '"append_email_note": null atau string jika diminta tambah catatan, '
                '"replace_chronology": null atau string jika diminta persingkat/ubah kronologi, '
                '"new_reply_draft": null atau string jika diminta revisi balasan}'
            )
            seed = [
                os.getenv("GEMINI_PRIMARY_MODEL", "gemini-3.5-flash-lite"),
                os.getenv("GEMINI_FALLBACK_MODEL", "gemini-3.6-flash"),
                *[
                    m.strip()
                    for m in os.getenv(
                        "GEMINI_MODEL_CASCADE",
                        "gemini-3.5-flash,gemini-3.8-flash",
                    ).split(",")
                    if m.strip()
                ],
            ]
            models_to_try: list[str] = []
            for m in seed:
                if m and m not in models_to_try:
                    models_to_try.append(m)
            for m_name in models_to_try:
                try:
                    resp = client.models.generate_content(
                        model=m_name,
                        contents=prompt,
                        config=types.GenerateContentConfig(
                            system_instruction=CASE_COPILOT_SYSTEM_PROMPT,
                            response_mime_type="application/json",
                        ),
                    )
                    raw = _FENCE_RE.sub("", (resp.text or "").strip()).strip()
                    parsed = json.loads(raw)
                    if isinstance(parsed, dict) and parsed.get("reply"):
                        return parsed
                except Exception:
                    continue
            return None
        except Exception:
            return None

    def handle_message(self, case_id: str, user_message: str) -> dict[str, Any]:
        """Process a Co-Pilot question or draft revision request with Hybrid RAG & HITL lock."""
        record = self._store.get(case_id)
        if not record:
            raise ValueError(f"Case '{case_id}' tidak ditemukan.")

        current_status = CaseStatus(record["status"])
        if current_status in {CaseStatus.EXECUTED, CaseStatus.REJECTED}:
            raise CaseLockedError(
                f"Kasus '{case_id}' sudah berstatus terminal '{current_status.value}' dan tidak dapat direvisi lagi."
            )

        msg = user_message.strip()
        lowered = msg.lower()
        legality_status = LegalityStatus(record["legality"]["status"])

        rag_hits_objs = search_regulations_by_query(msg, legality_status=legality_status, top_k=4)
        live_rag_hits = [r.model_dump() for r in rag_hits_objs]

        gemini_out = self._ask_gemini_structured(record, msg, live_rag_hits)
        draft_updated = False
        reply = ""

        if gemini_out:
            reply = str(gemini_out["reply"]).strip()
            app_chr = gemini_out.get("append_chronology_note")
            app_email = gemini_out.get("append_email_note")
            rep_chr = gemini_out.get("replace_chronology")
            new_rep = gemini_out.get("new_reply_draft")
            if app_chr and not app_email:
                app_email = app_chr
            elif app_email and not app_chr:
                app_chr = app_email
            if any([app_chr, app_email, rep_chr, new_rep]):
                record["draft_package"] = update_complaint_draft(
                    record["draft_package"],
                    append_chronology_note=app_chr,
                    append_email_note=app_email,
                    replace_chronology=rep_chr,
                    new_reply_draft=new_rep,
                )
                draft_updated = True
                audit = AuditRecord(
                    case_id=case_id,
                    gate_name="CASE_COPILOT_REVISION",
                    decision="REVISED",
                    redacted_count=0,
                    reviewer_note=f"Revisi AI via Case Co-Pilot: {msg[:110]}",
                    actor="agent:case-copilot",
                    action="REVISE_DRAFT",
                    result="DRAFT_UPDATED",
                )
                record["audit_logs"].append(audit.model_dump(mode="json"))
        else:
            guidance = record.get("guidance") or {}
            regs = record.get("regulations", [])
            combined_regs = regs or live_rag_hits
            reg_summary = (
                ", ".join(f"{r['law']} {r['article']}" for r in combined_regs[:4])
                or "POJK No. 22 Tahun 2023"
            )

            wants_shorten = any(w in lowered for w in ("persingkat", "ringkas untuk appk", "padatkan"))
            wants_append = any(w in lowered for w in ("tambahkan", "tambah catatan", "masukkan", "revisi", "perbaiki", "ubah"))
            asks_mitigation = any(w in lowered for w in ("mitigasi", "langkah lanjut", "selanjutnya", "harus apa", "aman", "bahaya", "sebar"))
            asks_law = any(w in lowered for w in ("pasal", "hukum", "aturan", "regulasi", "sanksi", "uu ", "pojk"))

            if wants_shorten:
                analyses = record.get("analyses", [])
                compact_lines = [
                    f"{idx}. [{a['category']}/{a['severity']}] {a['reason']}"
                    for idx, a in enumerate(analyses, start=1)
                ]
                compact_text = "\n".join(compact_lines) or record["draft_package"]["pdf_chronology"]
                record["draft_package"] = update_complaint_draft(
                    record["draft_package"],
                    replace_chronology=compact_text,
                )
                draft_updated = True
                audit = AuditRecord(
                    case_id=case_id,
                    gate_name="CASE_COPILOT_REVISION",
                    decision="REVISED",
                    redacted_count=0,
                    reviewer_note="Kronologi dipadatkan agar siap disalin ke APPK OJK.",
                    actor="agent:case-copilot",
                    action="REVISE_DRAFT",
                    result="DRAFT_UPDATED",
                )
                record["audit_logs"].append(audit.model_dump(mode="json"))
                reply = (
                    "Kronologi pada Ringkasan PDF dan Email Pengaduan sudah saya padatkan menjadi poin inti agar mudah disalin ke APPK OJK. "
                    "Silakan tinjau hasilnya di pratinjau draf sebelum menekan Setujui & Eksekusi Laporan."
                )
            elif wants_append:
                clean_note = re.sub(
                    r"^(tolong\s+)?(tambahkan|masukkan|catat)\s+(catatan\s+)?(bahwa\s+)?",
                    "",
                    msg,
                    flags=re.IGNORECASE,
                ).strip().rstrip(".")
                clean_note = (clean_note[:1].upper() + clean_note[1:]) if clean_note else msg
                record["draft_package"] = update_complaint_draft(
                    record["draft_package"],
                    append_chronology_note=clean_note,
                    append_email_note=clean_note,
                )
                draft_updated = True
                audit = AuditRecord(
                    case_id=case_id,
                    gate_name="CASE_COPILOT_REVISION",
                    decision="REVISED",
                    redacted_count=0,
                    reviewer_note=f"Revisi via Case Co-Pilot: {clean_note[:110]}",
                    actor="agent:case-copilot",
                    action="REVISE_DRAFT",
                    result="DRAFT_UPDATED",
                )
                record["audit_logs"].append(audit.model_dump(mode="json"))
                reply = (
                    f"Catatan '{clean_note}' sudah ditambahkan ke Ringkasan PDF dan Email Pengaduan, diselaraskan dengan dasar hukum ({reg_summary}). "
                    "Eksekusi pengiriman tetap menunggu persetujuan akhir Anda."
                )
            elif asks_mitigation and guidance:
                mit_lines = "\n".join(
                    f"- [{m['priority']}] {m['title']}: {m['action_detail']}"
                    for m in guidance.get("immediate_mitigation", [])[:3]
                )
                step_lines = "\n".join(
                    f"{n['step_order']}. {n['channel_name']} ({n['contact_or_portal']}) -> kirim: {n['what_to_send']}"
                    for n in guidance.get("next_steps", [])[:3]
                )
                reply = (
                    f"Risiko kasus saat ini: {guidance.get('risk_level', 'TINGGI')}.\n\n"
                    f"Mitigasi segera:\n{mit_lines}\n\n"
                    f"Langkah selanjutnya:\n{step_lines}\n\n"
                    "(Catatan: informasi ini merupakan panduan dokumentasi forensik, bukan nasihat hukum formal.)"
                )
            elif asks_law and (rag_hits_objs or regs):
                bullets = []
                for r in (rag_hits_objs or regs)[:4]:
                    law = r.law if hasattr(r, "law") else r["law"]
                    art = r.article if hasattr(r, "article") else r["article"]
                    note = r.note if hasattr(r, "note") else r["note"]
                    remedy = (r.sanction_or_remedy if hasattr(r, "sanction_or_remedy") else r.get("sanction_or_remedy")) or ""
                    bullets.append(f"- {law} ({art}): {note}" + (f" Tindak lanjut: {remedy}" if remedy else ""))
                reply = (
                    "Pasal hukum relevan dari penelusuran Hybrid RAG untuk kasus ini:\n"
                    + "\n".join(bullets)
                    + "\n\nJika ingin menambahkan rincian ke draf laporan, ketik perintah revisi Anda di sini."
                )
            else:
                mit_first = ""
                if guidance.get("immediate_mitigation"):
                    top_m = guidance["immediate_mitigation"][0]
                    mit_first = f"\n\nMitigasi prioritas sekarang: {top_m['title']} — {top_m['action_detail']}"
                step_first = ""
                if guidance.get("next_steps"):
                    top_s = guidance["next_steps"][0]
                    step_first = f"\nLangkah lanjutan utama: {top_s['step_order']}. {top_s['channel_name']} ({top_s['contact_or_portal']})."
                reply = (
                    f"Status entitas kasus #{case_id}: {record['legality']['status']} dengan kanal utama {', '.join(record['legality']['recommended_channels'])}. "
                    f"Dasar regulasi terkait: {reg_summary}."
                    f"{mit_first}{step_first}"
                )

        # Keep HITL approval lock intact until user explicitly clicks Approve
        if record["status"] != CaseStatus.EXECUTED.value:
            record["status"] = CaseStatus.AWAITING_APPROVAL.value

        self._store.save(case_id, record)
        return {
            "case_id": case_id,
            "status": record["status"],
            "draft_updated": draft_updated,
            "reply": reply,
            "draft_package": record["draft_package"],
            "audit_logs": record["audit_logs"],
        }
