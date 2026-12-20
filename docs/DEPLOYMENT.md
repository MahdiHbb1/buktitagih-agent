# Deployment Guide — BuktiTagih AI v2 (Vercel + Python Agent Service)

Panduan ini menjawab langsung cara deploy **BuktiTagih AI v2** ke produksi secara stabil dan gratis/berbiaya minimal hingga akhir kompetisi **Tech League 2026 (30 Januari 2027)**.

## Deployment Aktif Saat Ini

- **Frontend (Vercel):** https://buktitagih-ai.vercel.app/
- **Backend API (Vercel Python runtime):** https://buktitagih-agent-api.vercel.app/ — cek `https://buktitagih-agent-api.vercel.app/health`
- Backend sudah mengizinkan origin frontend (`ALLOWED_ORIGINS`), tetapi saat ini `gemini_api_configured=false` dan `storage_backend=sqlite` (`/tmp`, tidak persisten antar cold start). Untuk produksi penuh, isi `GEMINI_API_KEY` dan `DATABASE_URL` (Supabase/PostgreSQL) di Environment Variables project backend lalu redeploy. Alternatif yang disarankan untuk persistensi file: pindahkan backend ke Render/Railway/Cloud Run dengan Dockerfile.

---

## Ringkasan Jawaban: Apakah Bisa di Vercel?

- **Frontend (`app/` Next.js 15 + PWA):** **100% Bisa & Direkomendasikan langsung di Vercel Hobby (Gratis).** Tidak butuh login, CDN global cepat, mendukung HTTPS otomatis untuk Web Crypto `SHA-256`.
- **Backend (`agent-service/` FastAPI + Hybrid RAG + SSE + SQLite):** **Disarankan di host khusus Python (Render / Railway / Google Cloud Run)** dengan blueprint [`agent-service/Dockerfile`](../agent-service/Dockerfile) daripada Vercel Python Serverless, karena 4 alasan teknis:
  1. **Ukuran Dependency:** `scikit-learn` + `numpy` + `scipy` mudah mendekati/melewati batas ukuran bundle `250 MB` Vercel Python Serverless.
  2. **Streaming SSE Jangka Panjang:** Pipeline 6-tool streaming (`/investigate`) lebih stabil pada proses `uvicorn` standar daripada Serverless function yang rawan timeout.
  3. **Persistensi Database (`SQLite`):** Sistem file `/tmp` di Serverless terhapus tiap *cold start*, sedangkan di Render/Railway (atau Cloud Run + Postgres) status kasus tetap persisten (*sesuai saran mentoring Hacktiv8: jangan in-memory!*).
  4. **Rate Limiter Per-IP:** Memori sliding-window rate limiter bekerja akurat di 1 instance proses berjalan.

> **Opsional Vercel Python runtime:** [`agent-service/vercel.json`](../agent-service/vercel.json) tetap disediakan untuk deployment cepat/fallback. Pada Vercel, `CaseStore` otomatis memakai SQLite di `/tmp` (`CASE_DB_PATH` atau `/tmp/buktitagih_cases.db`) sehingga data tidak persisten antar cold start. Gunakan `DATABASE_URL` (Supabase/PostgreSQL) untuk persistensi penuh.

---

## Langkah 1 — Deploy Backend (`agent-service/`) ke Render / Railway / Cloud Run

Gunakan [`agent-service/Dockerfile`](../agent-service/Dockerfile) dengan **Root Directory = `agent-service`**:

### Opsi A: Render Web Service (Paling Praktis / Gratis)
1. Buat **New Web Service** di Render, sambungkan ke repo `MahdiHbb1/buktitagih-agent`.
2. Set:
   - **Root Directory:** `agent-service`
   - **Runtime:** `Docker` (otomatis membaca `agent-service/Dockerfile`)
   - **Health Check Path:** `/health`
3. Tambahkan **Environment Variables** berikut:
   - `GEMINI_API_KEY` = *API key Google AI Studio (`AQ...`)* *(opsional bila hanya ingin menjalankan 2 skenario demo sintetis; wajib agar upload screenshot baru berjalan live)*
   - `ALLOWED_ORIGINS` = `http://localhost:3000,https://<domain-vercel-kamu>.vercel.app`
   - `RATE_LIMIT_MAX_REQUESTS` = `60` *(isi `0` untuk menonaktifkan limiter saat load test)*
   - `RATE_LIMIT_WINDOW_SECONDS` = `60`
   - `CASE_RETENTION_HOURS` = `24`
   - `SANDBOX_ALLOWED_RECIPIENTS` = `demo-sandbox@buktitagih.local`
   - `DATABASE_URL` = *(opsional)* Session/Transaction Pooler URI Supabase/PostgreSQL; bila kosong memakai SQLite
   - `SUPABASE_URL` / `SUPABASE_SERVICE_ROLE_KEY` = *(belum dipakai runtime saat ini; disiapkan untuk integrasi Supabase Storage berikutnya — server-side saja, jangan pernah diekspos ke browser)*
   - `RESEND_API_KEY` = *(opsional)* untuk pengiriman email sandbox non-regulator; domain regulator resmi selalu dialihkan ke sandbox
4. Setelah deploy hijau, uji `https://<url-backend>.onrender.com/health` dan pastikan muncul `"status": "ok"`, `rag_corpus_chunks: 16`, serta `storage_backend` (`sqlite` atau `postgresql`).

### Catatan Anti Cold-Start (Pelajaran dari Video Mentoring)
Tier gratis Render/hosting tertidur setelah ~15 menit idle. **Selalu buka URL aplikasi (`/` + klik `/health`) 3–5 menit sebelum jadwal demo/live Final Zoom** agar container sudah hangat (*warm-up*).

---

## Langkah 2 — Deploy Frontend (`Next.js 15`) ke Vercel

1. Masuk ke Vercel → **Add New Project** → impor repo `MahdiHbb1/buktitagih-agent`.
2. Biarkan **Root Directory** pada root repositori (`.`). Vercel otomatis mendeteksi Next.js 15 dan memakai [`vercel.json`](../vercel.json).
3. Tambahkan **Environment Variable**:
   - `NEXT_PUBLIC_AGENT_API_URL` = `https://<url-backend>.onrender.com` *(tanpa garis miring `/` di akhir)*
4. Klik **Deploy**.
5. Setelah mendapat URL produksi (mis. `https://buktitagih-agent.vercel.app`), **kembali ke pengaturan backend (`ALLOWED_ORIGINS`)** dan pastikan domain Vercel tersebut tercantum persis lalu *restart/redeploy* backend.

---

## Langkah 3 — Database Persisten (Supabase / PostgreSQL, Opsional)

- **SQLite (default):** tanpa konfigurasi, data tersimpan di `agent-service/data/cases.db` (lokal) atau `/tmp/buktitagih_cases.db` (Vercel). Cocok untuk demo lokal.
- **Supabase / PostgreSQL:** buat project Supabase, jalankan [`agent-service/supabase/schema.sql`](../agent-service/supabase/schema.sql) di SQL Editor (atau biarkan `PostgresCaseStore` menerapkan DDL saat startup — `Dockerfile` sudah menyalin `supabase/schema.sql` ke image), lalu set `DATABASE_URL` ke connection string pooler.
- Tabel ternormalisasi mencakup `cases`, `evidence`, `extracted_entities` (dengan `confidence NUMERIC(5,2)`), `agent_runs`, `agent_steps`, `analyses`, `drafts`, `approval_logs` (termasuk kolom audit `actor`, `action`, `result`, `document_hash`), `regulations`, dan `legality_registry`.
- **Retensi & penghapusan (UU PDP 27/2022):** kasus lebih tua dari `CASE_RETENTION_HOURS` dibersihkan otomatis; pengguna dapat menghapus kasus via `DELETE /agent/cases/{case_id}`.

---

## Langkah 4 — Smoke Test Wajib Setelah Deploy

Jalankan pemeriksaan ini setelah deploy sebelum menaruh URL di Proposal, Poster QR Code, dan Dashboard Tech League:
1. Buka `https://<domain-vercel>.vercel.app` lewat HP (atau Mode Incognito) — pastikan halaman langsung terbuka **tanpa login** dan scroll vertikal mulus.
2. Klik kartu simulasi **Pinjol Ilegal (`PinjamKilat Abadi`)** — verifikasi live trace 6 tool selesai, status kasus muncul, & `GET /health` backend aktif.
3. Buka **Buat Kasus Baru**, unggah **3 berkas sintetis** (mis. 2 PNG + 1 TXT/PDF, total ≤ 15 MB), pastikan tidak ada error `sessionStorage`/kuota, live trace selesai, dan reload halaman tetap memuat kasus. Uji juga satu berkas > 5 MB atau 2 berkas untuk memastikan validasi menolak dengan pesan jelas.
4. Di Langkah 2 & 3, centang redaksi PII `[DISENSOR]`, centang **3 checkbox wajib Gate 2**, coba tombol **Salin Format Portal APPK OJK**, lalu klik **Setujui & Eksekusi Laporan**. Pastikan audit trail menampilkan aktor, aksi, hasil, dan hash dokumen final.
5. Cek DevTools Console (`0` error), pastikan manifest + service worker PWA terpasang, dan verifikasi bahwa bukti QR pada poster langsung menuju URL Vercel aktif hingga **30 Januari 2027**.
