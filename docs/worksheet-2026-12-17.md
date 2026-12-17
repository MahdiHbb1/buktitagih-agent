# Worksheet Harian — 17 Desember 2026

**Proyek:** BuktiTagih AI v2 — Tech League 2026 (GDGoC IPB University)
**Branch:** `main`
**Fokus hari ini:** Penyelesaian alur HITL 2-gerbang, audit trail, PWA, keamanan/privasi, dokumentasi, dan integrasi pekerjaan tim di `origin/main`.
**Status akhir hari:** ✅ Selesai — seluruh pengujian backend, lint, build, dan smoke test HTTP lulus.

---

## 1. Ringkasan Eksekutif

Hari ini pekerjaan difokuskan pada penyelesaian celah kepatuhan terhadap PRD, ADR, dan `docs/UI.pdf`, lalu menggabungkan pekerjaan tersebut dengan 10 commit terbaru tim di `origin/main` (security hardening, deployment blueprint, cleanup legacy, dan dokumentasi ADR/evaluasi) tanpa membuang hasil kerja kedua sisi.

Hasil utama:
- Alur **HITL Gate 1 `/verify`** tersimpan penuh (edit entitas, redaksi PII, bukti ditahan) dan diterapkan *fail-safe* saat Gate 2.
- **Audit trail** mencatat aktor, aksi, hasil, dan hash SHA-256 dokumen final; kasus terminal menolak mutasi lanjutan dengan `HTTP 409`.
- **PWA** lengkap: manifest, ikon PNG 192/512/maskable/apple-touch, service worker, dan registrasi di root layout.
- **Privasi & keamanan**: penghapusan kasus (UU PDP), retensi 24 jam, validasi `case_id`/input, penonaktifan `file_path` server-side, security headers, rate limiter per-IP, serta fallback SQLite `/tmp` untuk Vercel.
- **Dokumentasi**: README 9 bagian wajib, `docs/DEPLOYMENT.md` tergabung, `docs/ADR.md` + `docs/adr/`, `CHANGELOG.md` 2.1.0, dan worksheet ini.

---

## 2. Pekerjaan Backend (`agent-service/`)

### 2.1 HITL & Audit Trail
- Menambahkan endpoint `POST /agent/cases/{case_id}/verify` untuk menyimpan status Gate 1 (`gate_one_redaction`): daftar entitas yang disensor, entitas hasil edit, bukti yang ditahan, catatan reviewer, dan audit record.
- `POST /agent/cases/{case_id}/execute` tetap *fail-closed* (`409 Conflict`) bila kasus belum melewati Gate 1/2 atau sudah terminal (`EXECUTED`/`REJECTED`).
- Redaksi Gate 1 digabung ke eksekusi Gate 2 secara *fail-safe* sehingga klien basi tidak dapat meloloskan PII.
- Pencocokan edit entitas memakai `evidence_id` + `original_value` (fallback `(entity_type, entity_value)`); nilai sebelum edit ikut disensor pada draft dan PDF final.
- `AuditRecord` diperluas dengan `actor`, `action`, `result`, `document_hash` (SHA-256 dari `final_pdf_data` final yang sudah ditandatangani stempel HITL); hash juga disalin ke `hitl_stamp.document_hash`.
- Co-Pilot menolak kasus terminal dengan `CaseLockedError` → `HTTP 409`; audit aktivitas Co-Pilot memakai metadata aktor/aksi/hasil.

### 2.2 Persistensi & Privasi
- `CaseStore` SQLite tetap menjadi default; `PostgresCaseStore` + `agent-service/supabase/schema.sql` mendukung Supabase/PostgreSQL melalui `DATABASE_URL`.
- Skema `approval_logs` ditambah kolom `actor`, `action`, `result`, `document_hash` beserta migrasi `ALTER TABLE ... ADD COLUMN IF NOT EXISTS`.
- Fitur UU PDP 27/2022: `DELETE /agent/cases/{case_id}` (hak penghapusan) dan `prune_expired(CASE_RETENTION_HOURS)` untuk data minimization.
- `PostgresCaseStore` juga mengimplementasikan `delete` dan `prune_expired`.
- Fallback path SQLite ke `/tmp/buktitagih_cases.db` saat `VERCEL` aktif, atau mengikuti `CASE_DB_PATH`.

### 2.3 Keamanan & Batasan API
- Validasi format `case_id` (`3–128` karakter alfanumerik, `-`, `_`) → `422` bila tidak valid.
- Batas input: maksimal 10 evidence per investigasi, pesan Co-Pilot maksimal 2000 karakter, `demo_scenario_id` maksimal 128 karakter.
- Field `file_path` dihapus dari kontrak `EvidenceInput` sehingga server tidak pernah membaca file lokal berdasarkan input pengguna.
- Security headers: `X-Content-Type-Options: nosniff` dan `Cache-Control: no-store` pada seluruh rute `/agent/cases`.
- Rate limiter sliding-window per-IP (menghormati `X-Forwarded-For`, `60 req / 60 detik` default, nilai `0` menonaktifkan limiter, respons `429` dengan `Retry-After` dan `error: rate_limit_exceeded`).
- `/health` melaporkan storage backend, status Supabase, konfigurasi rate limit, retensi, dan transparansi redaksi PII.
- `agent-service/pyproject.toml`: package discovery `app*` diperbaiki agar `supabase/` tidak dianggap package Python; dependency `psycopg[binary]` ditambahkan.

### 2.4 Test Backend Baru
- `agent-service/tests/test_adr_compliance.py`: persistensi Gate 1, edit/redaksi entitas, hash audit Gate 2, kunci kasus terminal, skema audit PostgreSQL, dan rate limiter.
- Test keamanan/deployment dari `origin/main` (`test_api_and_security.py`) ikut terintegrasi dan lulus.

---

## 3. Pekerjaan Frontend (`app/`)

### 3.1 Alur HITL & Redaksi
- Landing page baru sesuai `docs/UI.pdf` (tema terang "Modern Civic Palette", font Plus Jakarta Sans + Inter + JetBrains Mono), dengan `AppShell`, `CaseStepper`, halaman `/kasus`, `/kasus/baru`, dan `/bantuan`.
- Gate 1 di workspace memanggil `POST /verify`, menyimpan state redaksi, dan melakukan rehidrasi dari `gate_one_redaction` saat halaman dimuat ulang.
- Helper `app/utils/redaction.ts` meniru perilaku backend: masking literal *case-insensitive* + normalisasi nomor telepon Indonesia (`08…`, `+62…`, `62…`, variasi spasi/tanda hubung).
- Pratinjau redaksi diterapkan pada ketiga tab draft (Paket PDF, Email Pengaduan, Balasan Tegas) dan judul PDF.
- Panel persetujuan Gate 2 menampilkan audit trail lengkap (timestamp WIB, aktor, aksi, hasil, jumlah PII, catatan, hash dokumen) dan memungkinkan menyalin hash dokumen final.
- ID kasus demo dibuat dengan `crypto.randomUUID()` (fallback acak) untuk mengurangi risiko enumerasi.

### 3.2 PWA
- `public/manifest.json` diperluas (nama, deskripsi, ikon PNG 192/512/maskable, tema, orientasi).
- Ikon PNG dibuat di `public/icons/`: `icon-192.png`, `icon-512.png`, `maskable-512.png`, `apple-touch-icon.png`.
- Service worker `public/sw.js` untuk app shell offline; header `Cache-Control` dan `Service-Worker-Allowed` diatur di `next.config.js`.
- `ServiceWorkerRegistrar` didaftarkan di `app/layout.tsx`, bersama metadata manifest, ikon, dan `themeColor`.

### 3.3 Hardening Next.js
- `next.config.js` mempertahankan `poweredByHeader: false` dan `images.unoptimized: true` dari `origin/main` sekaligus header service worker.
- `app/services/agentApi.ts` tetap tanpa `file_path` dan mendapat tipe baru (`GateOneRedactionState`, `HitlVerifyRequest`, `verifyCaseGateOne`, field audit/entitas).

---

## 4. Integrasi dengan `origin/main` (Tim)

Lokal sebelumnya tertinggal 10 commit dari `origin/main`. Integrasi dilakukan lewat merge dan resolusi konflik manual:

**Dipertahankan dari tim (`origin/main`):**
- Cleanup legacy v1 (Laravel `backend/`, Langflow, IBM Bob, route lama `/bob`, `/result`, `/upload`).
- Dockerfile non-root, konfigurasi Choreo, Vercel native FastAPI runtime, dan `/tmp` SQLite fallback.
- Security hardening: validasi input, UUID case ID, hapus `file_path`, UU PDP delete, security headers, `next.config.js` hardening.
- `docs/adr/ADR-001..005`, `docs/evaluation-worksheet.md`, `docs/mentoring-synthesis.md`, `agent-service/scripts/run_evaluation_benchmark.py`, dan komponen UI `ForensicHeroStage` / `ForensicArchitectureBento` (tetap tersedia di repo).
- Test `agent-service/tests/test_api_and_security.py`.

**Dipertahankan dari pekerjaan lokal:**
- Alur HITL Gate 1 `/verify`, audit trail lengkap + hash dokumen, `PostgresCaseStore` + `supabase/schema.sql`.
- UI baru berbasis `docs/UI.pdf` (`AppShell`, `CaseStepper`, `/kasus`, `/bantuan`, halaman utama terang).
- PWA lengkap, helper redaksi klien, `ServiceWorkerRegistrar`.
- README 9 bagian wajib, `CHANGELOG.md` 2.1.0, dan dokumentasi pendukung.

**Penggabungan khusus:**
- `main.py`: menggabungkan validasi/keamanan/retensi dari tim dengan middleware rate limiter, `create_case_store`, Gate 1 `/verify`, dan penanganan `CaseLockedError` dari lokal.
- `case_store.py`: menambahkan `delete`, `prune_expired`, `threading.Lock`, dan fallback path Vercel ke store SQLite/PostgreSQL lokal.
- `docs/DEPLOYMENT.md`: panduan Render/Railway/Cloud Run + Vercel dari tim digabung dengan panduan Supabase/PostgreSQL, retensi UU PDP, dan variabel lingkungan.
- `README.md`: struktur 9 bagian lokal + benchmark 24-kasus, tautan `docs/adr/` dan `docs/evaluation-worksheet.md`; jumlah tes diperbarui ke **41/41**.

---

## 5. Dokumentasi yang Diperbarui

| Dokumen | Perubahan |
|---|---|
| `README.md` | 9 bagian wajib, fitur HITL/PWA/keamanan, jumlah tes 41/41, benchmark, struktur repo terbaru |
| `docs/DEPLOYMENT.md` | Panduan deploy backend (Docker/Render/Railway/Cloud Run), frontend Vercel, Supabase/PostgreSQL, retensi, smoke test |
| `docs/ADR.md` & `docs/adr/ADR-001...` | Jumlah Pytest diperbarui ke 41 |
| `CHANGELOG.md` | Entri `[2.1.0] - 2026-12-17`: HITL, audit, PWA, rate limiter, keamanan, deployment, evaluasi |
| `docs/badges/pytest.svg` | Badge `41/41 Passing` |
| `docs/worksheet-2026-12-17.md` | Worksheet harian ini |

---

## 6. Verifikasi & Hasil Uji

| Pemeriksaan | Perintah | Hasil |
|---|---|---|
| Backend unit/integration | `agent-service/.venv/Scripts/python.exe -m pytest tests/ -q` | ✅ **41 passed** (`6.31s`) |
| Frontend lint | `npm run lint` | ✅ **0 ESLint warnings/errors** |
| Frontend production build | `npm run build` | ✅ Sukses — rute `/`, `/bantuan`, `/cases/[caseId]`, `/kasus`, `/kasus/baru`, `/_not-found` |
| HTTP smoke test end-to-end | `node smoke.mjs` (server lokal :8001 & :3000) | ✅ **ALL SMOKE CHECKS PASSED** |

**Cakupan smoke test yang lulus:**
- `/health` 200, 16 chunk RAG, transparansi redaksi PII; 2 skenario demo tersedia.
- Demo ilegal berhenti di `AWAITING_VERIFICATION`, bukti buram terdeteksi, 6 sub-task, rute Satgas PASTI.
- `/execute` *fail-closed* 409 untuk kasus tak dikenal; Gate 1 `/verify` menyimpan edit/redaksi dan audit; Gate 2 sukses.
- Email domain resmi (`@ojk.go.id`) dialihkan ke `demo-sandbox@buktitagih.local`; seluruh PII (`Sinta Dewi`, nilai edit, nomor telepon, alamat) ter-mask `[DISENSOR]` di draft/PDF/receipt.
- Audit Gate 2 mencatat aktor, aksi, hasil, dan hash SHA-256 64 karakter yang cocok dengan `hitl_stamp.document_hash`.
- Kasus terminal menolak `/execute` dan `/copilot` dengan 409.
- Demo legal mendeteksi flooding dan mengarah ke APPK OJK.
- Rute web `/`, `/kasus/baru`, `/kasus`, `/bantuan`, `/manifest.json`, `/sw.js`, `/favicon.svg` merespons 200; 3 ikon PWA tersedia (>1 KB); service worker terlayani; **0 aset lokal rusak** dari 20 aset yang diperiksa.

---

## 7. Kendala & Tindak Lanjut

- **QA visual browser desktop belum dilakukan** karena otomasi browser desktop tidak tersedia di sesi ini. Perlu pengecekan manual singkat untuk console error dan tampilan akhir setelah deploy.
- Screenshot di `docs/screenshots/` masih menampilkan desain lama; dapat diperbarui bila diperlukan untuk proposal/poster.
- Server dev lokal (`uvicorn :8001` dan `next start :3000`) sudah dihentikan setelah pengujian.

---

## 8. Kesimpulan

Seluruh pekerjaan hari ini telah di-commit ke branch `main` lokal dan digabungkan dengan `origin/main` (3 commit lokal di atas `origin/main`). Push ke GitHub masih menunggu izin tulis akun `yuzhuruuu` pada repo `MahdiHbb1/buktitagih-agent` (`403 Permission denied`). Kepatuhan terhadap PRD/ADR/`docs/UI.pdf` tercapai: HITL dua gerbang *fail-closed*, redaksi PII sebelum ekspor, sandbox diversion, audit trail ber-hash, PWA installable, hardening keamanan, serta dokumentasi yang sinkron dengan kondisi kode.
