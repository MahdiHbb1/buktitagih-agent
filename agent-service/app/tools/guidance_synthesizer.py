"""Grounded consumer guidance, immediate mitigation, and actionable next-step synthesizer."""

from __future__ import annotations

import json
import os
import re
from typing import Any, Protocol

from app.schemas import (
    CaseGuidance,
    EvidenceAnalysis,
    LegalityResult,
    LegalityStatus,
    MitigationStep,
    NextStepAction,
    RegulationChunk,
    SeverityLevel,
    TimelineFinding,
    ViolationCategory,
)

_FENCE_RE = re.compile(r"^```(?:json)?\s*|\s*```$", flags=re.IGNORECASE | re.MULTILINE)


class GuidanceLLMProtocol(Protocol):
    """Protocol allowing dependency injection of Gemini synthesis in tests."""

    def synthesize(self, *, model: str, system_prompt: str, user_prompt: str) -> str:
        """Return JSON matching CaseGuidance schema."""


class GoogleGenAIGuidanceClient:
    """Official google-genai client wrapper for CaseGuidance synthesis."""

    def __init__(self, api_key: str) -> None:
        from google import genai
        from google.genai import types

        self._client = genai.Client(
            api_key=api_key,
            http_options=types.HttpOptions(
                timeout=12_000,
                retry_options=types.HttpRetryOptions(attempts=1),
            ),
        )
        self._types = types

    def synthesize(self, *, model: str, system_prompt: str, user_prompt: str) -> str:
        response = self._client.models.generate_content(
            model=model,
            contents=user_prompt,
            config=self._types.GenerateContentConfig(
                system_instruction=system_prompt,
                response_mime_type="application/json",
            ),
        )
        return response.text or ""


def _build_deterministic_guidance(
    analyses: list[EvidenceAnalysis],
    legality: LegalityResult,
    timeline: TimelineFinding,
    regulations: list[RegulationChunk],
) -> CaseGuidance:
    categories = {a.category for a in analyses}
    has_threat = ViolationCategory.THREAT in categories
    has_exposure = ViolationCategory.DATA_EXPOSURE in categories
    has_harassment = ViolationCategory.HARASSMENT in categories
    has_spam = ViolationCategory.SPAM in categories or timeline.flooding_detected
    has_any_violation = has_threat or has_exposure or has_harassment or has_spam
    is_illegal = legality.status != LegalityStatus.LEGAL_OJK

    org_label = (
        legality.matched_name
        or (timeline.unique_organizations[0] if timeline.unique_organizations else "Entitas Penagih")
    )

    # Risk assessment calibrated to legal & safety impact
    if (is_illegal and (has_threat or has_exposure)) or (has_threat and has_exposure):
        risk_level = "KRITIS"
    elif has_threat or has_exposure or (is_illegal and has_any_violation):
        risk_level = "TINGGI"
    elif has_harassment or has_spam or is_illegal or any(a.severity == SeverityLevel.MEDIUM for a in analyses):
        risk_level = "SEDANG"
    else:
        risk_level = "RENDAH"

    if is_illegal and not has_any_violation:
        plain_summary = (
            f"Dari {len(analyses)} bukti yang diperiksa, belum ditemukan isi ancaman atau pelanggaran "
            f"penagihan secara langsung. Namun, '{org_label}' tidak tercatat di daftar resmi OJK "
            "sehingga Anda tetap perlu waspada jika ada penagihan dari pihak tersebut."
        )
    elif is_illegal and has_any_violation:
        status_phrase = (
            "terindikasi sebagai pinjaman daring ilegal"
            if legality.status == LegalityStatus.ILEGAL_TERIDENTIFIKASI
            else "tidak tercatat di daftar resmi OJK"
        )
        plain_summary = (
            f"'{org_label}' {status_phrase}. Dari {len(analyses)} bukti yang diperiksa, ditemukan "
            "pola pelanggaran yang dapat dilaporkan ke Satgas PASTI OJK, Komdigi, dan Patroli Siber Polri. "
            "Anda dilindungi hukum untuk mendokumentasikan kejadian ini dan tidak perlu menuruti pemerasan."
        )
    elif has_any_violation:
        plain_summary = (
            f"'{org_label}' tercatat berizin resmi OJK, tetapi cara penagihannya terindikasi melanggar "
            "aturan perlindungan konsumen (POJK No. 22 Tahun 2023 dan Kode Etik AFPI). "
            "Anda berhak melaporkan penagihan yang melampaui batas (termasuk kontak lebih dari 3 kali sehari atau intimidasi) ke APPK OJK."
        )
    else:
        plain_summary = (
            f"Dari {len(analyses)} bukti terkait '{org_label}', belum ditemukan pelanggaran penagihan "
            "yang eksplisit. Jika ada gambar buram atau pesan lain yang belum terunggah, Anda bisa memeriksa atau menambahkannya kembali."
        )

    explained: list[str] = []
    if has_threat:
        explained.append(
            "Ancaman Bersyarat: Penagih memaksa pembayaran dengan mengancam penyebaran data atau intimidasi (melanggar UU ITE Pasal 29 & Pasal 27B)."
        )
    if has_exposure:
        explained.append(
            "Penyebaran Data Pribadi / Kontak Pihak Ketiga: Membocorkan KTP atau status utang ke atasan atau keluarga melanggar UU PDP Pasal 65 ayat (2)."
        )
    if has_harassment:
        explained.append(
            "Intimidasi & Penghinaan: Tekanan psikis atau kata merendahkan melanggar UU ITE Pasal 27A serta POJK No. 22 Tahun 2023."
        )
    if timeline.flooding_detected:
        explained.append(
            f"Frekuensi Kontak Berlebihan: Terdeteksi {timeline.max_contacts_per_day} kontak dalam 1 hari kalender, melewati batas wajar 3 kali/hari pada POJK No. 22 Tahun 2023 Pasal 62 ayat (2) huruf d."
        )
    elif has_spam:
        explained.append(
            "Pesan Berulang / Spam Penagihan: Pola pengiriman pesan berulang yang mengganggu ketenangan konsumen."
        )
    if timeline.out_of_hours_detected:
        explained.append(
            "Penagihan di Luar Jam Operasional: Ditemukan waktu penagihan di luar jam 08.00-20.00 waktu setempat sesuai POJK No. 22 Tahun 2023 Pasal 62 ayat (2) huruf e."
        )
    if timeline.needs_human_verification_ids:
        explained.append(
            f"Verifikasi Manual Diperlukan: Bukti {', '.join(timeline.needs_human_verification_ids)} memiliki tingkat keyakinan di bawah 75% atau buram sehingga perlu pengecekan Anda di tahap Periksa (Langkah 3)."
        )

    mitigation: list[MitigationStep] = [
        MitigationStep(
            priority="SEGERA",
            title="Arsipkan bukti tanpa memutus jejak digital",
            action_detail=(
                "Jangan menghapus riwayat chat, SMS, atau log panggilan. Simpan seluruh tangkapan layar yang sudah terhitung hash SHA-256 pada Paket PDF Vaultmark."
            ),
        )
    ]
    if is_illegal or has_exposure:
        mitigation.append(
            MitigationStep(
                priority="SEGERA",
                title="Cabut izin akses & beritahu orang terdekat secara proaktif",
                action_detail=(
                    "Hapus aplikasi pinjol ilegal setelah bukti diamankan, cabut akses Kontak/Galeri di pengaturan ponsel, dan informasikan keluarga/atasan bahwa pesan yang beredar adalah penagihan ilegal agar mereka mengabaikan dan membantu mengambil screenshot."
                ),
            )
        )
    if has_threat:
        mitigation.append(
            MitigationStep(
                priority="SEGERA",
                title="Hentikan transfer uang tebusan di bawah ancaman",
                action_detail=(
                    "Jika penagih mengancam menyebar foto atau meminta biaya penghapusan data di luar kewajiban resmi, jangan mengirim uang. Putus respons emosional dan kirim balasan formal di tab Balasan Tegas pada tahap Periksa."
                ),
            )
        )
    mitigation.append(
        MitigationStep(
            priority="PENTING",
            title="Gunakan fitur sensor [DISENSOR] sebelum melapor ke pihak eksternal",
            action_detail=(
                "Periksa tabel entitas di tahap Periksa (Langkah 3) untuk menyensor NIK, foto KTP, nomor pribadi, atau alamat rumah sebelum berkas dikirim agar tidak terjadi kebocoran data ulang."
            ),
        )
    )

    next_steps: list[NextStepAction] = []
    if is_illegal:
        next_steps.append(
            NextStepAction(
                step_order=1,
                channel_name="Satgas PASTI OJK",
                contact_or_portal="satgaspasti@ojk.go.id / Telepon OJK 157 / WhatsApp 081-157-157-157",
                what_to_send="Paket Bukti PDF, nama aplikasi/tautan APK, serta nomor penagih yang tercatat.",
                why_this_channel="Berwenang memblokir entitas pinjaman daring ilegal dan rekening penampung berdasarkan UU P2SK.",
            )
        )
        next_steps.append(
            NextStepAction(
                step_order=2,
                channel_name="Patroli Siber Polri & Komdigi",
                contact_or_portal="patrolisiber.id / aduankonten.id / SPKT Polres terdekat",
                what_to_send="Kronologi ancaman bersyarat, bukti penyebaran foto KTP/status utang, serta tangkapan layar dari saksi.",
                why_this_channel="Menangani unsur pidana UU ITE (Pasal 29/27B/27A), UU PDP (Pasal 65), dan KUHP Nasional UU No. 1/2023 (Pasal 448/482/483).",
            )
        )
        next_steps.append(
            NextStepAction(
                step_order=3,
                channel_name="Bantuan Hukum (LBH / Posbakum)",
                contact_or_portal="YLBHI / LBH setempat atau pos bantuan hukum pengadilan negeri",
                what_to_send="Ringkasan Paket PDF Vaultmark jika teror berlanjut ke tempat kerja atau rumah.",
                why_this_channel="Memberikan pendampingan hukum gratis bagi korban pemerasan atau intimidasi berat.",
            )
        )
    else:
        next_steps.append(
            NextStepAction(
                step_order=1,
                channel_name="APPK OJK (Aplikasi Portal Perlindungan Konsumen)",
                contact_or_portal="kontak157.ojk.go.id / Telepon 157 / WhatsApp 081-157-157-157",
                what_to_send="Kronologi stempel waktu (termasuk bukti >3x kontak/hari), nama penyelenggara berizin, dan pasal POJK 22/2023.",
                why_this_channel="Kanal resmi pengawasan OJK terhadap PUJK legal untuk menjatuhkan sanksi perilaku penagihan.",
            )
        )
        next_steps.append(
            NextStepAction(
                step_order=2,
                channel_name="Layanan Pengaduan AFPI",
                contact_or_portal="pengaduan@afpi.or.id / jendela.afpi.or.id",
                what_to_send="Salinan email pengaduan & nomor bukti tangkapan layar perilaku penagih lapangan/desk collection.",
                why_this_channel="Asosiasi resmi penyelenggara LPBBTI yang mengawasi kepatuhan kode etik penagihan anggotanya.",
            )
        )
        next_steps.append(
            NextStepAction(
                step_order=3,
                channel_name="Kirim Balasan Formal ke Penagih (Opsional)",
                contact_or_portal="Draf tersedia di tab Balasan Tegas pada tahap Periksa",
                what_to_send="Pemberitahuan tertulis bahwa seluruh pesan sedang didokumentasikan sesuai POJK 22/2023 & UU PDP.",
                why_this_channel="Menegaskan batas hukum tanpa memicu pertengkaran personal.",
            )
        )

    safety_boundaries = [
        "Jangan klik tautan mencurigakan (.apk atau tautan pelunasan tidak resmi) yang dikirim penagih.",
        "Jangan mengirim ulang foto KTP, swafoto, atau daftar kontak untuk 'verifikasi penghapusan data'.",
        "Jangan membalas dengan ancaman balik agar posisi hukum Anda tetap bersih di laporan resmi.",
        "Vaultmark adalah asisten dokumentasi forensik dan bukan pengganti nasihat hukum pengacara.",
    ]

    if not regulations and timeline.needs_human_verification_ids:
        mitigation.append(
            MitigationStep(
                priority="PENTING",
                title="Unggah ulang tangkapan layar beresolusi penuh bila buram",
                action_detail="Tambahkan tangkapan layar yang memperlihatkan nama pengirim, tanggal, dan isi pesan utuh agar pasal dapat terpetakan akurat.",
            )
        )

    return CaseGuidance(
        risk_level=risk_level,  # type: ignore[arg-type]
        plain_summary=plain_summary,
        key_violations_explained=explained,
        immediate_mitigation=mitigation,
        next_steps=next_steps,
        safety_boundaries=safety_boundaries,
        generated_by="grounded-deterministic",
    )


def generate_case_guidance(
    analyses: list[EvidenceAnalysis],
    legality: LegalityResult,
    timeline: TimelineFinding,
    regulations: list[RegulationChunk],
    gemini_client: GuidanceLLMProtocol | None = None,
    use_llm: bool = True,
) -> CaseGuidance:
    """Synthesize plain-language explanation, immediate mitigation, and official next steps."""
    fallback = _build_deterministic_guidance(analyses, legality, timeline, regulations)
    if not use_llm:
        return fallback

    client = gemini_client
    if client is None:
        api_key = os.getenv("GEMINI_API_KEY", "").strip()
        if not api_key:
            return fallback
        try:
            client = GoogleGenAIGuidanceClient(api_key=api_key)
        except Exception:
            return fallback

    regs_text = "\n".join(
        f"- {r.law} ({r.article}): {r.note} | Tindak lanjut: {r.sanction_or_remedy}"
        for r in regulations
    )
    analyses_text = "\n".join(
        f"- {a.evidence_id}: {a.category.value} ({a.severity.value}, conf {a.confidence}%) - {a.reason}"
        for a in analyses
    )
    sys_prompt = (
        "Kamu adalah pendamping pelindungan konsumen fintech Indonesia untuk Vaultmark. "
        "Susun JSON persis sesuai skema: risk_level (KRITIS|TINGGI|SEDANG|RENDAH), plain_summary (string), "
        "key_violations_explained (list[str]), immediate_mitigation (list[{priority: SEGERA|PENTING|PENCEGAHAN, title, action_detail}]), "
        "next_steps (list[{step_order: int, channel_name, contact_or_portal, what_to_send, why_this_channel}]), "
        "safety_boundaries (list[str]). "
        "Hanya rujuk fakta bukti dan pasal hukum yang diberikan, jangan mengarang pasal baru."
    )
    user_prompt = (
        f"Status legalitas OJK: {legality.status.value} ({legality.matched_name or 'Tidak diketahui'})\n"
        f"Kanal rekomendasi: {', '.join(legality.recommended_channels)}\n"
        f"Flooding >3x/hari: {timeline.flooding_detected} (maks {timeline.max_contacts_per_day}/hari)\n"
        f"Bukti perlu verifikasi manual: {', '.join(timeline.needs_human_verification_ids) or 'Tidak ada'}\n\n"
        f"Temuan bukti:\n{analyses_text}\n\n"
        f"Pasal dari Hybrid RAG:\n{regs_text or 'Belum ada pelanggaran pasal spesifik.'}"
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
    models: list[str] = []
    for m in seed:
        if m and m not in models:
            models.append(m)
    for model_name in models:
        try:
            raw = client.synthesize(model=model_name, system_prompt=sys_prompt, user_prompt=user_prompt)
            cleaned = _FENCE_RE.sub("", raw.strip()).strip()
            parsed: dict[str, Any] = json.loads(cleaned)
            parsed["generated_by"] = "gemini"
            return CaseGuidance(**parsed)
        except Exception:
            continue

    return fallback
