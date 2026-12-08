# BuktiTagih AI v2 — Skema Konsep & Desain Arsitektur Agentic (Tech League GDGoC IPB)

> **Status:** Draft Spesifikasi Konsep v2 (Siap Review Tim)  
> **Kompetisi:** Tech League — GDGoC IPB University (Kategori: **Software Development**)  
> **Tema:** *Agentic Era: Human-AI Collaboration in the Digital Economy*  
> **Diagram Interaktif:** [Skema Konsep 3-Layer (Archify HTML)](../../../.archify/architecture-buktitagih-v2-concept-20261130-110600/buktitagih-v2-concept.html)  
> **Tim (2 Orang):** AI / RAG / Agent Engineer & Web / Fullstack Engineer  

---

## 1. Ringkasan Eksekutif & Fokus Lomba

Syarat utama kategori *Software Development* Tech League meminta produk yang:
1. Memilih **1 masalah utama** dan **1 pelanggan utama**.
2. Memakai **agen AI otonom (tool calling)** — *bukan sekadar chatbot*.
3. Menerapkan **kendali manusia (Human-in-the-Loop / HITL)** untuk aksi krusial.

### Definisi Masalah & Pelanggan
- **Pelanggan Utama:** Konsumen/debitur individu layanan pinjaman daring (pinjol) di Indonesia yang menghadapi penagihan melanggar hukum (intimidasi, ancaman bersyarat, penyebaran data pribadi, *spam flooding*).
- **Masalah Utama:** Korban memiliki banyak bukti yang tersebar di screenshot WhatsApp, SMS, dan call log; tidak mengetahui apakah aplikasi pinjol tersebut berizin OJK atau ilegal; tidak tahu pasal hukum yang dilanggar; serta kewalahan menyusun paket pengaduan resmi yang akurat tanpa membocorkan data pribadi (*PII*) secara tidak sengaja.
- **How Might We:** *Bagaimana membangun agen AI otonom yang menginvestigasi kumpulan bukti penagihan dalam satu kasus, memverifikasi legalitas pinjol & regulasi secara otomatis, lalu menyusun dan mengeksekusi pengaduan resmi — dengan manusia memegang kendali akhir atas kebenaran fakta, sensor privasi, dan persetujuan pengiriman?*

### Transformasi dari v1 (IBM x Hacktiv8) ke v2 (Tech League)
| Aspek | Versi v1 (Lama) | Versi v2 (Baru — Agentic + HITL) |
|---|---|---|
| **Orkestrasi AI** | Single-shot Langflow (`Chat Input → Gemini → Chat Output`) | **Python FastAPI Agent** dengan **Gemini Native Function Calling / Google ADK** (5 Autonomous Tools) |
| **Input Bukti** | 1 file per analisis, terisolasi | **Case-based Multi-Evidence** (3–10 screenshot/PDF dalam 1 kasus + korelasi lintas bukti) |
| **Pengetahuan Regulasi** | Pemetaan statis hardcoded di `AiAnalysisService.php` | **Tool `check_ojk_legality`** (Legal OJK vs Ilegal Satgas PASTI) + **RAG Regulasi** (POJK 22/2023, UU PDP 27/2022, UU ITE 1/2024, AFPI) |
| **Asisten Percakapan** | "Bob" keyword matching statis (`BOB_KB`) di frontend | **Case Co-Pilot (Google ADK + Gemini API)** berbasis konteks kasus & tool revisi *(nama "Bob" dipensiunkan agar bebas branding IBM)* |
| **Kendali Manusia (HITL)** | Tidak ada | **2 Gerbang HITL Wajib** (Verifikasi Fakta & Sensor PII → Preview & ACC Eksekusi Aksi Krusial + Audit Trail) |
| **Aksi Nyata** | Hanya tampilkan teks & download PDF 1 bukti | **Paket Bukti PDF Multi-Bukti (SHA-256)** + **Pengiriman Email Pengaduan** (APPK OJK/AFPI/Satgas PASTI Sandbox) + **Draft Balasan Tegas POJK** |

---

## 2. Skema Konsep 3-Layer (Adaptasi Pola Whiteboard Tim)

```
┌──────────────────────────────┐     batch bukti      ┌────────────────────────────────────────┐     dossier & pasal     ┌──────────────────────────────┐
│ LAYER 1: ONBOARDING LAYER    │ ───────────────────► │ LAYER 2 (ATAS): INVESTIGATION AGENT    │ ──────────────────────► │ LAYER 3: GENERATOR LAYER     │
│ [Next.js + Web Backend/DB]   │                      │ [FastAPI + Gemini ADK / Tool Calling]  │                         │ [Artifact & Co-Pilot Engine] │
│                              │                      │                                        │                         │                              │
│ • Upload 3–10 bukti (anonim) │                      │ • Tool 1: analyze_evidence_vision      │                         │ • Draft Paket PDF Multi-Bukti│
│ • Hash SHA-256 otomatis      │                      │ • Tool 2: check_ojk_legality           │                         │ • Draft Email Pengaduan      │
│ • Simpan ke Evidence Vault   │                      │ • Tool 3: correlate_case_timeline      │                         │   (APPK OJK / Satgas PASTI)  │
│ • Preferensi sensor PII &    │                      │ • Tool 4: retrieve_regulations (RAG)   │                         │ • Draft Balasan Tegas POJK   │
│   email tujuan               │                      │ • Tool 5: prepare_complaint_plan       │                         │ • Case Co-Pilot (Google ADK) │
└──────────────┬───────────────┘                      └───────────────────▲────────────────────┘                         └──────────────┬───────────────┘
               │                                                          │                                                               │
               │ PII & email pref                                         │ minta revisi (Co-Pilot)                                       │ preview draft
               │                                      ┌───────────────────┴────────────────────┐                                          │
               └────────────────────────────────────► │ LAYER 2 (BAWAH): HITL APPROVAL & EXEC  │ ◄────────────────────────────────────────┘
                                                      │ [Web Approval Center + Action Executor]│
                                                      │                                        │
                                                      │ • Gate 1: Koreksi Entitas & Sensor PII │
                                                      │ • Gate 2: ACC / Edit / Tolak Aksi      │
                                                      │ • Eksekusi PDF Final + Email + Audit   │
                                                      └────────────────────────────────────────┘
```

---

## 3. Detail Tiap Layer & 5 Autonomous Tools

### Layer 1 — Case Onboarding & Evidence Vault (Web Layer)
- **Akses Anonim Tanpa Login:** User mendapat *Case Session Token* acak (menjaga privasi korban pinjol).
- **Batch Evidence Upload:** Mendukung 3–10 file gambar/PDF (`JPG`, `PNG`, `PDF`) dalam satu kasus.
- **Integritas Bukti (Reused dari v1):** Setiap file langsung dihitung hash `SHA-256` saat masuk agar rantai bukti dapat dipertanggungjawabkan.
- **Preferensi Awal:** User dapat mengisi email pribadi/tujuan demo serta mengaktifkan opsi *Sensor Otomatis Data Sensitif (KTP/NIK/Kontak Keluarga)*.
- **Demo Mode (Untuk Juri):** Tombol **"Coba Kasus Sampel (1-Click Demo)"** berisi 4–5 screenshot dummy realistis agar juri bisa menguji alur penuh tanpa harus menyiapkan gambar sendiri.

### Layer 2 (Atas) — Autonomous Investigation Agent (FastAPI + Gemini Tool Calling)
Begitu kasus disubmit, agen menjalankan siklus *tool calling* secara otonom dan mengirim progres secara real-time (**SSE / Server-Sent Events**) ke panel **Live Agent Trace** di UI:

1. **`analyze_evidence_vision(evidence_id, file_path)`**
   - Memakai ulang prompt **BuktiTagih v1** yang sudah terbukti (**Recall 20/20** pada `cases.json`, **F1 Entity 0,978**).
   - Output terstruktur: `category` (`NORMAL`, `HARASSMENT`, `THREAT`, `DATA_EXPOSURE`, `SPAM`), `severity` (`LOW`, `MEDIUM`, `HIGH`), `confidence` (`0–100`), `reason`, dan `entities` (`actor`, `victim`, `date_time`, `phone_number`, `organization`, `location`, `key_event`).
2. **`check_ojk_legality(organization_names)`**
   - Mencocokkan entitas `organization` hasil OCR ke snapshot database resmi penyelenggara P2P Lending berizin OJK vs daftar entitas ilegal Satgas PASTI.
   - Menghasilkan status: `LEGAL_OJK`, `ILEGAL_TERIDENTIFIKASI`, atau `TIDAK_TERDAFTAR` beserta implikasi kanal pelaporan.
3. **`correlate_case_timeline(evidence_analyses)`**
   - Mengurutkan seluruh bukti berdasarkan `date_time` yang diekstrak.
   - Mendeteksi pelanggaran lintas-bukti yang tidak terlihat di satu screenshot saja, misalnya **frekuensi penagihan >3 kali dalam 1 hari** (pelanggaran **POJK 22/2023 Pasal 62 ayat (2) huruf d**).
4. **`retrieve_regulations(violations, legality_status)`**
   - Melakukan **RAG** terhadap korpus teks pasal resmi (POJK No. 22/2023, UU PDP No. 27/2022, UU ITE No. 1/2024, KUHP Pasal 335, Kode Etik AFPI) dengan kutipan pasal yang akurat sesuai status legalitas.
5. **`prepare_complaint_plan(case_summary, legality_status, pii_entities)`**
   - Menentukan kanal prioritas:
     - **Pinjol Legal (OJK):** APPK OJK (Kontak 157) + AFPI.
     - **Pinjol Ilegal:** Satgas PASTI OJK + Patroli Siber / Komdigi + LBH.
   - Menandai entitas berisiko PII tinggi (`victim` nomor HP/alamat/KTP) untuk diminta persetujuan sensornya di Gerbang HITL.

### Layer 3 — Package Generator & Case Co-Pilot (Google ADK)
Setelah investigasi selesai, Layer 3 menyusun **3 draf artefak siap tinjau** (belum dieksekusi):
1. **Draf Paket Bukti PDF Multi-Bukti:** Ringkasan kasus, status legalitas pinjol, tabel kronologi lintas bukti, daftar pelanggaran & pasal hukum, tabel entitas terverifikasi (dengan opsi sensor PII), daftar hash `SHA-256`, dan jejak audit kolaborasi Manusia-AI.
2. **Draf Email Pengaduan Resmi:** Subjek, badan surat kronologis formal, dan lampiran yang ditujukan ke kanal yang direkomendasikan agen.
3. **Draf Balasan Tegas ke Penagih:** Template pesan sopan namun tegas mengutip pasal POJK/UU PDP agar korban dapat menghentikan intimidasi tanpa memancing eskalasi.
4. **Case Co-Pilot (Google ADK + Gemini API):** Asisten percakapan berbasis konteks kasus yang bisa diminta merevisi narasi draf (*"Persingkat kronologi paragraf 2"*, *"Tambahkan informasi penagihan jam 23.00 WIB"*) dan mengembalikan hasil revisi ke **HITL Gate** untuk disetujui ulang. *(Menggantikan nama "Bob" dari hackathon IBM v1 sepenuhnya.)*

### Layer 2 (Bawah) — HITL Approval Gate & Action Executor
Sistem menerapkan *state machine* eksplisit sehingga **aksi eksternal tidak mungkin berjalan tanpa persetujuan manusia**:

```
INVESTIGATING ──► AWAITING_VERIFICATION ──► AWAITING_APPROVAL ──► EXECUTED
                        │                          │
                        └─ (revisi via Co-Pilot) ◄─┘ (REVISION_REQUESTED)
```

- **HITL Gate 1 — Verifikasi Fakta & Privasi (PII):**
  - Bukti dengan `confidence < 75` otomatis ditandai *Perlu Verifikasi Manusia*.
  - User dapat mengoreksi teks hasil ekstraksi (misal salah baca nama aplikasi/tanggal) dan mencentang entitas PII yang wajib disensor (`[DISENSOR]`) di PDF & Email.
- **HITL Gate 2 — Persetujuan Aksi Krusial:**
  - Menampilkan pratinjau penuh Draf PDF, Penerima & Isi Email, serta Draf Balasan.
  - Tiga tombol eksplisit: **Setujui & Eksekusi**, **Minta Revisi ke Co-Pilot**, atau **Tolak / Batalkan**.
- **Action Executor (Post-Approval Only):**
  - Menghasilkan file PDF final resmi (berisi stempel *Approved by Human*).
  - Mengirim email pengaduan nyata ke alamat email korban/sandbox demo (menggunakan Resend/SMTP) agar aman saat demo tanpa mengirim spam ke instansi publik sungguhan.
  - Mencatat seluruh keputusan ke `approval_logs` sebagai **Audit Trail**.

---

## 4. Pendekatan yang Dipertimbangkan & Keputusan Arsitektur

| Opsi | Ringkasan Stack | Alasan Pemilihan / Penolakan |
|---|---|---|
| **Opsi A (Dipilih)** | **Next.js (Vercel) + Python FastAPI Agent Service (Gemini Tool Calling / Google ADK) + DB (PostgreSQL/Supabase)** | Sejalan dengan ekosistem Google (GDGoC), *tool calling* + SSE trace + *HITL pause/resume* sangat bersih, cocok dengan pembagian tim (User pegang Python AI/RAG, Rekan pegang Next.js Web/DB), dan mudah di-deploy ke cloud untuk *Link Project* juri. |
| **Opsi B** | Full TypeScript Next.js + Vercel AI SDK + Supabase | Paling cepat 1-klik deploy, namun mewajibkan AI Engineer berpindah penuh dari Python ke TypeScript dalam 5 minggu. |
| **Opsi C** | Next.js + Laravel + Langflow Server | Reuse maksimal kode PHP lama, namun hosting Langflow untuk demo publik berat dan kontrol HITL *pause/resume* di dalam flow Langflow kaku. |

---

## 5. Kontrak API & Perubahan Schema Data Inti

### API Web ↔ Python Agent Service
- `POST /agent/cases/{case_id}/investigate` → Menjalankan agen investigasi & melakukan streaming **SSE** event (`tool_start`, `tool_result`, `hitl_required`, `error`).
- `POST /agent/cases/{case_id}/copilot` → Mengirim instruksi revisi/pertanyaan user ke **Case Co-Pilot (Google ADK)** dan mengembalikan draf terbaru ke antrean approval.
- `POST /agent/cases/{case_id}/execute` → Menerima payload `approval_token` + koreksi entitas + daftar sensor PII, lalu mengeksekusi generator PDF final & pengiriman email.

### Perubahan Schema Database (Melengkapi Schema v1)
1. **Tabel `cases`:** `case_id`, `session_token`, `status` (`INVESTIGATING`, `AWAITING_VERIFICATION`, `AWAITING_APPROVAL`, `REVISION_REQUESTED`, `EXECUTED`), `suspected_org`, `ojk_legality_status`, `recommended_channel`, `created_at`.
2. **Relasi `evidence.case_id`:** Mengelompokkan 1–10 bukti ke dalam 1 `case_id` (tetap mempertahankan `hash_file` SHA-256 dari v1).
3. **Perbaikan Bug Schema v1:** Ubah `extracted_entity.confidence` dari `decimal(5,4)` menjadi **`decimal(5,2)`** (selaras dengan skala `0–100`) dan tambah kolom `is_pii_redacted` (`boolean`) serta `verified_by_human` (`boolean`).
4. **Tabel `agent_runs`:** Menyimpan jejak pemanggilan 5 tool (`step_order`, `tool_name`, `input_summary`, `output_summary`, `duration_ms`).
5. **Tabel `approval_logs`:** Menyimpan audit trail HITL (`case_id`, `gate_name`, `decision` [`APPROVED`/`REVISED`/`REJECTED`], `human_edits_json`, `decided_at`).

---

## 6. Pembagian Peran Tim (2 Orang) & Jadwal 5 Minggu

Target Deadline Submission Preliminary: **6 Januari 2027** (Registrasi Early Bird: **7–9 Desember 2026**).

### Pembagian Tanggung Jawab
| Minggu | User (AI / RAG / Agent Engineer) | Rekan Tim (Web / Fullstack Engineer) |
|---|---|---|
| **Minggu 1**<br>(30 Nov – 6 Des) | • Setup repo service Python `agent-service/` (FastAPI + Gemini SDK / ADK)<br>• Siapkan dataset JSON Pinjol Legal OJK vs Ilegal Satgas PASTI<br>• Siapkan korpus chunk regulasi (POJK 22/2023, UU PDP, UU ITE 2024, AFPI) | • Setup DB schema v2 (`cases`, `agent_runs`, `approval_logs`, fix `decimal(5,2)`)<br>• Bangun API/UI Layer 1: Batch Upload (3–10 bukti) + SHA-256 + Session Token<br>• Daftar Early Bird Tech League (7–9 Des) |
| **Minggu 2**<br>(7 – 13 Des) | • Implementasi 5 Autonomous Tools + migrasi prompt teruji v1<br>• Implementasi streaming SSE untuk Live Agent Trace<br>• Uji regresi di `tests/evidence_cases/cases.json` + kasus multi-bukti | • Implementasi Case Workspace UI: panel **Live Agent Execution Trace**<br>• Implementasi **Timeline Kronologi** & tampilan **Entitas Terstruktur** |
| **Minggu 3**<br>(14 – 20 Des) | • Implementasi Layer 3: Generator Draf PDF, Draf Email, Draf Balasan POJK<br>• Bangun **Case Co-Pilot (Google ADK)** (context-aware revision + tanya regulasi) | • Implementasi **HITL Gate 1** (edit entitas, tandai PII sensor) & **HITL Gate 2** (preview 3 draf + Approve/Edit/Reject)<br>• Sambungkan UI chat Co-Pilot ke endpoint `/copilot` |
| **Minggu 4**<br>(21 – 27 Des) | • Implementasi Action Executor (email dispatch via Resend/SMTP sandbox + fallback kuota Gemini 429)<br>• Audit kebocoran PII pada output PDF & email | • Implementasi Generator PDF Final Multi-Bukti (dengan stempel HITL & Audit Trail)<br>• Siapkan **1-Click Demo Mode** + Deploy penuh (Vercel + Cloud Run/Render) |
| **Minggu 5**<br>(28 Des – 5 Jan) | • Evaluasi akhir akurasi & keamanan, tulis bagian Arsitektur AI & Metrik di Proposal<br>• Rekam segmen demo alur Agent + HITL | • Polish UI/UX & responsivitas mobile, tulis README & Lembar Orisinalitas<br>• Desain Poster, edit Video Demo (2–4 menit), & submit sebelum 6 Jan 2027 |

---

## 7. Yang Tidak Dikerjakan (Not Doing List) & Mitigasi Risiko
- **Tidak mengirim email langsung ke alamat produksi OJK/Polri saat demo** → Gunakan pengiriman email nyata ke alamat email korban/juri (*Sandbox Dispatch*) + tombol salin format portal APPK OJK, agar aman secara etika dan hukum.
- **Tidak memakai sistem login/register akun** → Menjaga anonimitas korban sekaligus memangkas gesekan saat juri menguji *Link Project*.
- **Tidak melakukan live web scraping ke situs OJK saat runtime** → Menggunakan snapshot JSON terverifikasi dengan tanggal pembaruan eksplisit agar demo bebas risiko timeout/blokir.
- **Mitigasi Limit Kuota Gemini (Error 429 yang sempat terjadi di v1):** Gunakan mekanisme retry + fallback model/API key cadangan khusus untuk sesi live demo & penjurian.
