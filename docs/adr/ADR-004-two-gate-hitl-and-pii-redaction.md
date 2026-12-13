# ADR-004: Dua Gerbang HITL (`HTTP 409` Guard), Transparansi PII UU PDP & Sandbox Email

- **Status:** Accepted
- **Tanggal:** 2026-12-13
- **Konteks:** UU Perlindungan Data Pribadi (`UU No. 27 Tahun 2022`) dan kriteria HITL Tech League mewajibkan sistem mencegah dua risiko besar: (a) eksekusi laporan otomatis oleh AI ketika bukti buram/keliru atau berisi PII sensitif korban, dan (b) klaim penyensoran PII yang tidak konsisten antara dokumen/pitch deck dan implementasi kode aktual (kesalahan umum yang dikritisi pada mentoring Hacktiv8).

## Keputusan
1. **Gerbang HITL #1 — Verifikasi Fakta & Sensor PII (`AWAITING_VERIFICATION` / `AWAITING_APPROVAL`):**
   - Bukti dengan `confidence < 75%` otomatis ditandai `needs_human_verification=True` agar pengguna memeriksa manual sebelum eksekusi.
   - Pengguna dapat mengedit nilai entitas hasil ekstraksi AI dan mencentang per-entitas `Sensor PII ([DISENSOR])`.
2. **Gerbang HITL #2 — Kunci State Machine & 3 Konfirmasi Eksplisit:**
   - Backend menolak eksekusi (`HTTP 409 Conflict` lewat `HitlGuardError`) apabila kasus tidak berada pada status pra-persetujuan HITL atau sudah berstatus terminal (`EXECUTED` / `REJECTED`).
   - UI [`ApprovalActionCenter.tsx`](../../app/components/ApprovalActionCenter.tsx) mewajibkan 3 centang eksplisit (*fakta diperiksa*, *PII disensor*, *paham pengiriman ke sandbox*) sebelum tombol **Setujui & Eksekusi Laporan** aktif, serta menyediakan aksi **Tolak / Batalkan** yang tercatat permanen di `audit_logs`.
3. **Transparansi Tahapan Redaksi PII (`post-extraction-pre-export`):**
   - Kami menyatakan secara transparan di `/health`, UI, ADR, dan README: modul Vision AI membutuhkan pembacaan bukti untuk mengenali konteks/entitas, lalu `redact_text()` & `redact_dict()` menyensor seluruh PII terpilih dan varian nomor telepon Indonesia menjadi `[DISENSOR]` **sebelum** menyusun `final_pdf_data`, mengirim email (`execution_receipt`), menyimpan ulang `draft_package` ter-redaksi di database, dan menyalin format portal APPK OJK.
4. **Sandbox Regulator Diversion:**
   - `SandboxEmailDispatcher` mengalihkan domain instansi resmi (`@ojk.go.id`, `@polri.go.id`, `@komdigi.go.id`, `@kominfo.go.id`, `@afpi.or.id`) ke `demo-sandbox@buktitagih.local` agar demo kompetisi 100% aman dari spam regulator.

## Konsekuensi
- **Positif:** Teruji `0.0%` kebocoran PII pasca-HITL pada `24/24` kasus benchmark setelah perbaikan persistensi `draft_package` di `orchestrator.py`.
- **Peluang Next Development:** Menambahkan sensor blur otomatis di sisi browser (*client-side Canvas OCR/face-mask*) **sebelum** unggahan gambar dikirim ke Gemini Vision untuk mode privasi ultra-ketat.
