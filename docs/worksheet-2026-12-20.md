# Worksheet Harian — 20 Desember 2026

**Proyek:** BuktiTagih AI v2 — Tech League 2026 (GDGoC IPB University)
**Branch:** `main`
**Fokus hari ini:** Finalisasi intake bukti multipart tervalidasi, branding logo perisai baru, kompatibilitas Supabase pooler, verifikasi produksi Vercel, dan penyusunan proposal teknis B–I.
**Status akhir hari:** ✅ Pekerjaan repo selesai dan sudah di-push ke `origin/main` (3 commit implementasi + commit worksheet ini). ⏳ Menunggu aksi manual pengguna untuk `GEMINI_API_KEY`, `DATABASE_URL`, QA PWA di ponsel, dan evaluasi live Gemini.

---

## 1. Ringkasan Eksekutif

Hari ini difokuskan pada pematangan alur unggah bukti agar sesuai PRD (3–10 berkas, maksimal 5 MB per berkas), penggantian identitas visual ke logo perisai baru yang dipakai di aplikasi dan PWA, serta persiapan backend untuk Supabase PostgreSQL melalui pooler serverless. Seluruh perubahan sudah di-push ke `origin/main` dan diverifikasi di produksi Vercel.

**Commit hari ini di `origin/main`:**

| Commit | Pesan | Cakupan utama |
|---|---|---|
| `f7968bf` | `fix(upload): switch evidence intake to validated multipart and optimize PWA icons` | Intake IndexedDB + multipart, validasi server, 3 test baru, ikon PWA |
| `921d1d8` | `feat(brand): use new shield logo across app, favicon, and PWA` | `BrandLogo` PNG, favicon PNG, service worker `buktitagih-shell-v2`, hapus SVG lama |
| `c185c77` | `fix(db): disable prepared statements for Supabase serverless pooler` | Kompatibilitas `psycopg` dengan pooler Supabase |

**Hasil utama:**
- **Intake bukti baru:** berkas mentah (`File`/`Blob`) ditahan di IndexedDB browser, di-hash SHA-256 di klien, dikirim sebagai `multipart/form-data` ke `POST /agent/cases/{case_id}/investigate-upload`, lalu diverifikasi ulang di server (jumlah, ekstensi, ukuran, SHA-256).
- **Privasi data mentah:** `content_base64` hanya ada di memori server saat analisis Gemini dan dihapus dari record yang disimpan/dikembalikan; endpoint JSON `/investigate` tetap dipertahankan untuk demo dan pengujian.
- **Branding baru:** `BrandLogo` memakai `/icons/icon-192.png`, favicon berbasis PNG, aset SVG lama dihapus, dan service worker membersihkan cache lama dengan nama `buktitagih-shell-v2`.
- **Kesiapan Supabase:** koneksi PostgreSQL memakai `prepare_threshold=None` agar aman dengan pooler mode transaksi PgBouncer/Supavisor.
- **Verifikasi:** 44 test backend lulus; frontend dan backend produksi aktif; smoke test multipart dan demo sintetis lulus; enam tangkapan layar produksi baru dihasilkan tanpa error konsol.
- **Dokumentasi:** proposal teknis B–I (15 halaman PDF: B–G 10, H 1, I 4) selesai disusun di folder lokal di luar repo.

---

## 2. Pekerjaan Backend (`agent-service/`)

### 2.1 Intake Bukti Multipart Tervalidasi
- Menambahkan endpoint `POST /agent/cases/{case_id}/investigate-upload` menerima `multipart/form-data`: field `files` (3–10 berkas), `metadata` (JSON `EvidenceUploadMeta`), dan `context_header` opsional.
- Validasi server-side:
  - Jumlah berkas minimal 3 dan maksimal 10.
  - Ekstensi yang diizinkan: `.jpg`, `.jpeg`, `.png`, `.pdf`, `.txt` dengan pemetaan MIME eksplisit.
  - Ukuran maksimal 5 MB per berkas (dibaca maksimal `5 MB + 1` byte untuk mendeteksi pelanggaran).
  - SHA-256 dihitung ulang dari byte berkas dan dicocokkan dengan `metadata.sha256` bila dikirim klien.
- `EvidenceInput.content_base64` hanya diisi di memori untuk diteruskan ke Gemini Vision; record yang disimpan/dikembalikan tidak memuat `content_base64`.
- `app/schemas.py` ditambah `EvidenceUploadMeta`; `pyproject.toml` menambah dependensi `python-multipart` (otomatis terpasang lewat `pip install .`); `Dockerfile` kini menyalin folder `supabase/` agar `schema.sql` tersedia saat inisialisasi PostgreSQL di container.
- Endpoint lama `POST /agent/cases/{case_id}/investigate` (JSON + SSE) tetap tersedia untuk skenario demo, pengujian, dan kompatibilitas.
- Test baru di `agent-service/tests/test_multipart_upload.py` (202 baris):
  - `test_multipart_upload_accepts_three_files_and_never_persists_base64`
  - `test_multipart_upload_streams_sse_events`
  - `test_multipart_upload_rejects_count_type_size_and_hash_violations`

### 2.2 Kompatibilitas Supabase PostgreSQL Pooler
- `PostgresCaseStore._connect()` di `app/services/case_store.py` memanggil `psycopg.connect(..., autocommit=False, prepare_threshold=None)`.
- Prepared statement sisi server dinonaktifkan agar koneksi dapat dipakai ulang oleh pooler Supabase (PgBouncer/Supavisor) pada lingkungan serverless Vercel tanpa error *prepared statement already exists*.
- Schema PostgreSQL tetap 10 tabel ternormalisasi di `agent-service/supabase/schema.sql`; `DATABASE_URL` masih opsional (kosong = SQLite).
- `SUPABASE_URL` dan `SUPABASE_SERVICE_ROLE_KEY` didokumentasikan sebagai variabel yang belum dibaca runtime saat ini (disiapkan untuk integrasi Supabase Storage berikutnya).

### 2.3 Pengujian Backend
- Total suite backend menjadi **44 test** (sebelumnya 41).
- Perintah: `cd agent-service && .\.venv\Scripts\python.exe -m pytest tests -q`
- Hasil verifikasi ulang 20 Desember 2026: **44 passed**.

---

## 3. Pekerjaan Frontend, Branding & PWA

### 3.1 Brankas Bukti & Klien Multipart
- `app/utils/uploadBatch.ts` menambahkan antrean unggah lokal berbasis IndexedDB:
  - Database `buktitagih_uploads`, object store `batches` dengan `keyPath: caseId`.
  - Menyimpan objek `File`/`Blob` mentah (dapat di-*structured clone*) agar tidak terkena kuota Web Storage untuk total unggahan hingga 10 × 5 MB.
  - Helper `saveUploadBatch`, `getUploadBatch`, dan `deleteUploadBatch`.
- `app/utils/caseId.ts` menyediakan `generateCaseId(prefix)` berbasis `crypto.randomUUID()` dengan fallback aman; dipakai untuk ID kasus dan bukti.
- `app/kasus/baru/page.tsx`:
  - Validasi klien 3–10 berkas, 5 MB per berkas, dan daftar ekstensi yang didukung.
  - Menghitung SHA-256 di browser via `computeSha256Hex()` (`app/services/agentApi.ts`).
  - Menyimpan batch unggahan ke IndexedDB sebelum navigasi ke workspace kasus.
  - Menampilkan hash singkat, status berkas, dan pesan kesalahan yang jelas.
- `app/cases/[caseId]/page.tsx` membaca batch dari IndexedDB, memanggil `investigateCaseUploadStream()`, lalu menghapus batch setelah unggahan selesai; fallback ke endpoint JSON tetap dipertahankan untuk mode demo.
- `app/services/agentApi.ts` memetakan berkas dan metadata menjadi `FormData` multipart serta mem-parsing aliran SSE dari endpoint upload.

### 3.2 Logo Perisai Baru
- `app/components/BrandLogo.tsx` kini memakai `next/image` dengan sumber `/icons/icon-192.png` dan wordmark adaptif tema; tidak lagi menggambar SVG monogram lama.
- `app/layout.tsx`: metadata ikon hanya memakai PNG (`/icons/icon-192.png`, `/icons/icon-512.png`, apple-touch); entri `/favicon.svg` dihapus.
- Menghapus aset lama: `public/favicon.svg`, `public/logo-buktitagih.svg`, `public/logo-buktitagih-dark.svg`.
- Ikon PWA diganti dengan logo perisai baru:
  - `public/icons/icon-192.png` (8.782 byte)
  - `public/icons/icon-512.png` (46.613 byte)
  - `public/icons/maskable-512.png` (26.339 byte)
  - `public/icons/apple-touch-icon.png` (5.271 byte)
- `public/sw.js`: cache dinaikkan ke `buktitagih-shell-v2`, daftar precache mencakup `/icons/maskable-512.png`, dan `/favicon.svg` dihapus dari daftar; cache lama dibersihkan saat aktivasi service worker.
- `README.md`, `DESIGN.md`, dan `docs/DEPLOYMENT.md` diperbarui mengikuti logo dan status deployment terbaru.

### 3.3 Status PWA
- Manifest tetap menyediakan ikon 192, 512, dan maskable; aplikasi dapat dipasang di Android/iOS tanpa login.
- Cache shell offline memakai versi baru sehingga pengguna tidak tertahan di aset logo lama.
- Verifikasi pasca-deploy produksi:
  - `/sw.js` memuat `const CACHE_NAME = 'buktitagih-shell-v2';` dan precache ikon baru.
  - `/icons/icon-192.png` mengembalikan `200 image/png`.
  - `/favicon.svg` mengembalikan `404` (sudah tidak dipakai).
  - `/manifest.json` mengembalikan `200 application/json` dengan ikon baru.

---

## 4. Deployment & Verifikasi Produksi

**URL produksi (aktif):**
- Frontend: `https://buktitagih-ai.vercel.app/`
- Backend API: `https://buktitagih-agent-api.vercel.app/`
- Health check: `https://buktitagih-agent-api.vercel.app/health`

**Snapshot `/health` per 20 Desember 2026:**

| Field | Nilai |
|---|---|
| `status` / `service` | `ok` / `buktitagih-agent-service` |
| `engine` | `google-genai-gemini` |
| `genai_sdk_installed` | `true` |
| `gemini_api_configured` | `false` (kunci belum diisi) |
| `primary_model` / `fallback_model` | `gemini-3.5-flash-lite` / `gemini-3.6-flash` |
| `rag_engine` / `rag_corpus_chunks` | `hybrid-tfidf-metadata` / `16` |
| `storage_backend` | `sqlite` |
| `supabase_configured` | `false` (`DATABASE_URL` belum diisi) |
| `pii_redaction_stage` / token | `post-extraction-pre-export` / `[DISENSOR]` |
| `rate_limit` / retensi | `60` permintaan per `60` detik / `24` jam |

**Pemeriksaan aset frontend produksi:**

| URL | Status | Catatan |
|---|---|---|
| `/` | `200 text/html` | Halaman utama dapat diakses |
| `/sw.js` | `200 application/javascript` | `CACHE_NAME = buktitagih-shell-v2` |
| `/manifest.json` | `200 application/json` | Ikon 192/512/maskable tersedia |
| `/icons/icon-192.png` | `200 image/png` | Logo perisai baru (8.782 byte) |
| `/favicon.svg` | `404` | Aset lama berhasil dihapus |

**Smoke test produksi hari ini:**
- **Multipart 3 berkas TXT:** SSE mengalirkan `plan_created` dan `hitl_required`; status akhir `AWAITING_VERIFICATION`; 3 evidence tersimpan tanpa `content_base64`; SHA-256 tersedia; `DELETE` kasus mengembalikan `200`.
- **Demo sintetis `demo-illegal-satgas`:** status `AWAITING_VERIFICATION`; ketiga analisis bukti `success`; legalitas `ILEGAL_TERIDENTIFIKASI` untuk `PinjamKilat Abadi`; paket draf terbentuk.
- **Capture Playwright produksi:** enam screenshot alur utama dan tangkapan halaman `/kasus/baru` dihasilkan ulang; tidak ada error konsol.

---

## 5. Dokumentasi & Proposal

### 5.1 Dokumentasi Repositori
| Dokumen | Perubahan |
|---|---|
| `README.md` | Alur 3–10 berkas + IndexedDB/multipart, badge/test 44/44, tabel API `investigate-upload`, diagram alur, catatan env Supabase Storage |
| `PRODUCT.md` | Cakupan intake diubah menjadi 3–10 bukti dengan staging IndexedDB dan upload multipart |
| `docs/DEPLOYMENT.md` | Bagian deployment aktif (URL Vercel), status kunci Gemini/SQLite, langkah uji unggah 3 berkas, catatan Supabase Storage belum aktif |
| `docs/ADR.md` & `docs/adr/ADR-001-six-tool-agentic-orchestrator.md` | Penyesuaian jumlah test menjadi 44 |
| `docs/badges/pytest.svg` | Badge diperbarui ke 44/44 |
| `app/layout.tsx`, `BrandLogo.tsx`, `public/sw.js` | Branding dan cache PWA baru |
| `docs/worksheet-2026-12-20.md` | Worksheet harian ini |

### 5.2 Proposal Teknis B–I (di luar repo)
- Draf lengkap bagian **B–I** disusun dan disimpan di folder lokal `Documents/proposal/` (di luar repositori Git):
  - `PROPOSAL-TEKNIS-BAGIAN-B-I.md`
  - `proposal-print.html`
  - `BuktiTagih-AI_Proposal-Teknis_Bagian-B-I.pdf`
  - Folder `assets/` berisi 6 screenshot produksi baru dan 3 diagram (arsitektur, alur, ERD).
- Verifikasi tata letak PDF: **15 halaman** — B–G **10 halaman**, H Daftar Pustaka **1 halaman**, I Lampiran **4 halaman**; A4 margin 4-3-3-3 cm; jarak baris 1,5; 6 screenshot dengan caption satu baris; dua blok kode 10 baris monospace 10 pt.
- Catatan kejujuran dokumen: benchmark 24 kasus adalah uji offline deterministik; evaluasi live Gemini ≥ 20 sampel belum dijalankan dan ditulis eksplisit sebagai pekerjaan tertunda.

---

## 6. Hasil Uji

| Pemeriksaan | Perintah / lokasi | Hasil |
|---|---|---|
| Backend unit/integration | `agent-service/.venv/Scripts/python.exe -m pytest tests -q` | ✅ **44 passed** |
| Health check produksi | `GET https://buktitagih-agent-api.vercel.app/health` | ✅ `status: ok`; Gemini `false`; storage `sqlite`; Supabase `false` |
| Aset frontend produksi | `GET /`, `/sw.js`, `/manifest.json`, `/icons/icon-192.png` | ✅ Semua `200`; ikon PNG baru; cache SW `v2` |
| Aset lama dihapus | `GET /favicon.svg` | ✅ `404` |
| Multipart produksi | `POST /agent/cases/{id}/investigate-upload` (3 TXT) | ✅ SSE `plan_created` + `hitl_required`; `AWAITING_VERIFICATION`; tanpa `content_base64` |
| Demo produksi | `POST /agent/cases/{id}/investigate` (`demo-illegal-satgas`) | ✅ `AWAITING_VERIFICATION`; 3 analisis sukses; legalitas `ILEGAL_TERIDENTIFIKASI` |
| Capture UI produksi | Playwright Chromium terhadap URL Vercel | ✅ 6 screenshot + tangkapan `/kasus/baru`; 0 error konsol |
| Proposal PDF | Pemeriksaan halaman dengan PyMuPDF | ✅ 15 halaman: B–G 10, H 1, I 4 |

---

## 7. Kendala & Tindak Lanjut

**Aksi manual pengguna (produksi):**
1. **Isi `GEMINI_API_KEY`** di proyek backend Vercel `buktitagih-agent-api` → Environment Variables, lalu redeploy. Verifikasi `/health` menampilkan `gemini_api_configured: true`. Tanpa kunci, unggahan bukti baru akan jatuh ke fallback error yang menyebut `GEMINI_API_KEY` belum diisi; mode Simulasi 1-Klik tetap berjalan.
2. **Siapkan Supabase PostgreSQL** (atau PostgreSQL lain): jalankan `agent-service/supabase/schema.sql`, lalu isi `DATABASE_URL` dengan connection string pooler di proyek backend Vercel dan redeploy. Verifikasi `/health` menampilkan `storage_backend: "postgresql"` dan `supabase_configured: true`. Ini diperlukan karena SQLite Vercel di `/tmp` tidak persisten antar cold start/instance. Alternatif: pindahkan backend ke Render/Railway memakai `agent-service/Dockerfile`.
3. **QA PWA di ponsel:** buka `https://buktitagih-ai.vercel.app/` di Chrome Android → menu → *Tambahkan ke layar utama*, atau Safari iPhone → Bagikan → *Tambah ke Layar Utama*. Uji Simulasi 1-Klik, alur unggah 3 berkas, muat ulang halaman, dan pastikan tidak ada error konsol.
4. **Evaluasi live Gemini ≥ 20 sampel beragam:** jalankan setelah kunci tersedia, lalu perbarui `docs/evaluation-worksheet.md` (saat ini masih mencantumkan `31 / 31` test dan baru memuat benchmark offline 24 kasus). Jangan mengklaim evaluasi live selesai sebelum datanya ada.
5. **Putuskan `public/icons/Logo dan nama.png` (3,7 MB, untracked):** pindahkan ke folder sumber desain, kompres, atau hapus; jangan di-commit ke repo tanpa keputusan.
6. **Finalisasi proposal:** gabungkan halaman identitas tim/Sampul Terpadu, periksa ulang nama anggota, dan pastikan proposal final disimpan di lokasi pengumpulan sebelum batas penyisihan **5 Januari 2027** dan *code freeze* **6 Januari 2027 23.59 WIB**.

**Catatan teknis yang masih terbuka (sudah ditulis di proposal):**
- Pengiriman email masih ke sandbox (`demo-sandbox@buktitagih.local`); domain regulator selalu dialihkan; belum ada pengiriman nyata ke OJK/AFPI.
- Server `/execute` kini mewajibkan tiga konfirmasi Gate 2 (fakta, privasi, dan Sandbox); nilai konfirmasi tetap berasal dari klien dan belum memakai *signed approval token*.
- Korpus RAG masih memuat rujukan *legacy* (POJK 10/POJK.05/2022 sudah dicabut POJK 40/2024; pasal KUHP lama) dan perlu validasi ahli hukum sebelum produksi.
- Belum ada autentikasi/token per kasus; `case_id` UUID berfungsi sebagai kunci akses; rate limiter masih in-memory per instance.
- Supabase Storage, ekspor PDF server, dan halaman riwayat `/kasus` belum diimplementasikan.

---

## 8. Kesimpulan

Pekerjaan hari ini menutup celah utama pada intake bukti dan identitas visual: bukti kini melewati validasi berlapis (klien, IndexedDB, multipart, SHA-256 server), data mentah tidak lagi tersimpan sebagai `content_base64`, dan logo perisai baru konsisten di aplikasi, favicon, serta PWA. Kompatibilitas Supabase pooler juga sudah disiapkan sehingga tinggal konfigurasi `DATABASE_URL`.

Tiga commit implementasi sudah berada di `origin/main`, dan push ke GitHub hari ini berhasil tanpa kendala izin. Langkah berikutnya bersifat operasional: mengisi kunci Gemini, menyiapkan database persisten, menjalankan evaluasi live ≥ 20 sampel, QA PWA di ponsel fisik, dan menyelesaikan finalisasi proposal sebelum tenggat kompetisi.
