"""Layer 3 complaint planner and draft package generator."""

from __future__ import annotations

from app.schemas import (
    DraftPackage,
    EvidenceAnalysis,
    LegalityResult,
    LegalityStatus,
    RegulationChunk,
    TimelineFinding,
)

_PII_ENTITY_TYPES = {"victim", "phone_number", "location"}


def prepare_complaint_plan(
    case_id: str,
    analyses: list[EvidenceAnalysis],
    legality: LegalityResult,
    timeline: TimelineFinding,
    regulations: list[RegulationChunk],
) -> DraftPackage:
    """Build 3 reviewable artifact drafts (PDF summary, email, collector reply) pre-HITL."""
    org_display = (
        legality.matched_name
        or (timeline.unique_organizations[0] if timeline.unique_organizations else "Entitas Penagih Tidak Dikenal")
    )
    primary_channel = legality.recommended_channels[0] if legality.recommended_channels else "Satgas PASTI OJK"

    chronology_lines: list[str] = []
    for idx, ev in enumerate(timeline.ordered_events, start=1):
        date_label = ev.raw_date_label or ev.iso_date or "Tanggal tidak tercantum"
        match_analysis = next((a for a in analyses if a.evidence_id == ev.evidence_id), None)
        summary = match_analysis.reason if match_analysis else ev.category.value
        chronology_lines.append(
            f"{idx}. [{date_label}] ({ev.category.value} / {ev.severity.value}, keyakinan {ev.confidence}%): {summary}"
        )

    if timeline.flooding_detected:
        chronology_lines.append(
            f"Temuan Lintas-Bukti: Terdeteksi {timeline.max_contacts_per_day} kontak penagihan "
            "dalam 1 hari kalender (melebihi batas wajar 3x/hari)."
        )

    pdf_chronology = "\n".join(chronology_lines) if chronology_lines else "Belum ada kronologi terstruktur."

    reg_lines = [f"- {reg.law} — {reg.article}: {reg.note}" for reg in regulations]
    reg_block = "\n".join(reg_lines) if reg_lines else "- Belum ada indikasi pelanggaran pasal spesifik."

    status_label = (
        "Terdaftar/Berizin OJK"
        if legality.status == LegalityStatus.LEGAL_OJK
        else "Ilegal / Tidak Terdaftar di OJK"
    )
    channels_str = ", ".join(legality.recommended_channels)

    entity_lines: list[str] = []
    seen_ent: set[tuple[str, str]] = set()
    for analysis in analyses:
        for ent in analysis.entities:
            key = (ent.entity_type, ent.entity_value.strip())
            if key[1] and key not in seen_ent:
                seen_ent.add(key)
                entity_lines.append(f"- {ent.entity_type}: {key[1]}")
    entity_block = "\n".join(entity_lines) if entity_lines else "- Tidak ada entitas terstruktur."

    email_subject = f"[Pengaduan BuktiTagih #{case_id}] Dugaan Pelanggaran Penagihan — {org_display}"
    email_body = (
        f"Yth. Tim Layanan Pengaduan ({channels_str}),\n\n"
        f"Bersama ini kami sampaikan rangkuman bukti digital terkait aktivitas penagihan oleh "
        f"{org_display} (Status Legalitas: {status_label}).\n\n"
        f"ENTITAS TERIDENTIFIKASI:\n{entity_block}\n\n"
        f"KRONOLOGI BUKTI:\n{pdf_chronology}\n\n"
        f"DASAR REGULASI TERKAIT:\n{reg_block}\n\n"
        "Seluruh file bukti asli telah diamankan dengan hash SHA-256 pada Paket Bukti PDF terlampir.\n"
        "Mohon tindak lanjut sesuai kewenangan instansi terkait.\n\n"
        "Hormat kami,\nPelapor (via BuktiTagih AI)"
    )

    cited_short = regulations[0].law + " " + regulations[0].article if regulations else "POJK No. 22 Tahun 2023"
    reply_draft = (
        f"Kepada Yth. Tim Penagihan {org_display},\n\n"
        "Saya mencatat seluruh komunikasi penagihan Anda sebagai bukti digital yang sah. "
        f"Harap diketahui bahwa intimidasi, ancaman, penagihan berulang di luar batas wajar, maupun penyebaran data ke pihak ketiga "
        f"melanggar {cited_short} serta UU PDP No. 27 Tahun 2022.\n\n"
        "Mohon agar komunikasi penagihan selanjutnya hanya dilakukan secara sopan, proporsional, dan langsung kepada saya sesuai regulasi yang berlaku."
    )

    pii_candidates: list[str] = []
    seen_pii: set[str] = set()
    for analysis in analyses:
        for entity in analysis.entities:
            if entity.entity_type in _PII_ENTITY_TYPES:
                val = entity.entity_value.strip()
                if val and val.lower() not in seen_pii:
                    seen_pii.add(val.lower())
                    pii_candidates.append(val)

    return DraftPackage(
        pdf_summary_title=f"Paket Bukti Digital Penagihan — {org_display}",
        pdf_chronology=pdf_chronology,
        email_recipient_channel=primary_channel,
        email_subject=email_subject,
        email_body=email_body,
        reply_draft_to_collector=reply_draft,
        pii_candidates=pii_candidates,
    )
