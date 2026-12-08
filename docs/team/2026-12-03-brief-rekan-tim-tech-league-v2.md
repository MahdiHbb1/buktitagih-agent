# BuktiTagih AI v2 — Brief Tim, Strategi Skor 90+ & Compliance Guidebook Tech League GDGoC IPB

**Kompetisi:** Tech League 2026 — GDGoC IPB University (Cabang: **Software Development**)  
**Tema:** *Agentic Era: Human-AI Collaboration in the Digital Economy*  
**Tim (2 Orang):** AI / RAG / Agent Engineer & Web / Fullstack Engineer  
**Status Reuse:** **Diizinkan** (Guidebook Hal. 19) dengan syarat belum pernah menang, fitur Agentic + HITL dibangun signifikan pada **7 Des 2026 – 6 Jan 2027**, serta **wajib dideklarasikan tertulis** di Proposal & Surat Orisinalitas.

---

## 1. Jadwal Kritis & Peringatan Mendesak

| Tahap | Tanggal (WIB) | Catatan Penting Guidebook |
|---|---|---|
| **Early Bird Registration** | **7 – 9 Des 2026** | **Rp69.000/tim** (Reguler 10 Des – 4 Jan: Rp79.000). Syarat: KTM/Surat Aktif, follow `@gdgoc.ipb`, & upload twibbon (`ipb.link/twibbon-tech-league`). |
| **Periode Pengerjaan Resmi** | **7 Des 2026 – 6 Jan 2027** | Fitur *Agentic AI + HITL* wajib tercatat di riwayat commit GitHub pada rentang ini. |
| **Deadline Preliminary (CODE FREEZE!)** | **6 Jan 2027, 23.59 WIB** | **Terlambat 1 menit = ditolak sistem.** Kode, arsitektur, & fitur inti **DIKUNCI** sejak 6 Jan (tidak boleh diubah untuk Final!). |
| **Pengumuman Finalis (Top 5) & TM** | **11 – 12 Jan 2027** | Voting Juara Favorit (11–19 Jan) memakai QR Code Poster (tautan wajib aktif **tanpa login** s.d. 19 Jan!). |
| **Pitch Deck & Presentasi Final** | **16 – 17 Jan 2027** | 10 menit presentasi + **live demo langsung di Zoom** + 10 menit Q&A teknis (*code ownership*). |
| **Awarding (OFFLINE)** | **30 Jan 2027** | Minimal **1 perwakilan tim pemenang wajib hadir offline** (jika absen, hadiah hangus). |

---

## 2. Audit Kesesuaian Guidebook: 4 Kriteria Wajib Agen AI (Hal. 6)

| Kriteria Teknis Guidebook | Kondisi v1 (Lama) | Upgrade Siap Produksi di BuktiTagih AI v2 |
|---|---|---|
| **1. Beyond Text Generation** *(bukan prompt-response wrapper)* | Single-shot Langflow (1 gambar → teks) | Aplikasi web penuh dengan database persisten, multi-bukti (3–10 file), SHA-256 vault, generator PDF resmi, & eksekutor email/webhook. |
| **2. Tool Calling / Action Execution** *(API, DB query, file R/W, webhook)* | Tidak ada tool | **5 Tool Otonom nyata**: Vision OCR & Klasifikasi, kueri DB Legalitas OJK/Satgas PASTI, Korelasi Timeline (>3x/hari), RAG Pasal Resmi, & Eksekusi PDF + Email API/Webhook. |
| **3. Reasoning & Task Decomposition** *(rencana sub-task adaptif)* | Alur statis 1 langkah | **Adaptive Investigation Planner**: agen memecah kasus jadi *sub-tasks* dinamis dan bercabang adaptif (jalur **Legal OJK → APPK/AFPI** vs **Ilegal → Satgas PASTI/Komdigi**, atau tahan bukti buram ke verifikasi manusia). |
| **4. Human-in-the-Loop (HITL)** *(approval gate sebelum aksi kritis)* | Tidak ada | **2 Gerbang HITL wajib** sebelum eksekusi permanen: (1) Koreksi entitas & pilih sensor PII (`[DISENSOR]`), (2) Preview 3 draf → **Setujui / Revisi via Case Co-Pilot / Tolak** + **Audit Trail**. |

---

## 3. Skema Konsep 3-Layer BuktiTagih AI v2

![Skema Konsep 3-Layer BuktiTagih AI v2](./buktitagih-v2-concept-diagram.png)

1. **Layer 1 — Case Onboarding (Web):** Tanpa login (*anonymous session*) + **2 Tombol 1-Click Demo Sintetis** (Skenario Pinjol Ilegal & Skenario Pinjol Legal Flooding >3x/hari). Upload 3–10 bukti → hash `SHA-256` otomatis.
2. **Layer 2 Atas — Investigation Agent (AI · Google ADK + Gemini):** Menampilkan **Adaptive Planner & Live Agent Trace** secara real-time saat memanggil 5 tool otonom.
3. **Layer 3 — Package Generator & Case Co-Pilot (AI):** Menyusun **3 draf pratinjau** (Paket PDF Multi-Bukti, Email Pengaduan sesuai kanal legal/ilegal, Draft Balasan Tegas POJK) + **Case Co-Pilot (Google ADK)** untuk revisi draf *(bebas 100% dari nama "Bob"/IBM)*.
4. **Layer 2 Bawah — HITL Approval Gate & Action Executor:** Terkunci sampai manusia memverifikasi fakta, mencentang sensor PII, dan menekan **Setujui & Eksekusi** → menghasilkan PDF resmi berstempel HITL + kirim email *sandbox* nyata (`HTTP 200 OK`) + catat **Audit Trail**.

---

## 4. Strategi Menang Skor 90+ (Memetakan Bobot Resmi & Pelajaran dari Lomba Caloria)

Berdasarkan **Rubrik Resmi Guidebook (Hal. 23–24)** dan evaluasi juri Caloria sebelumnya (di mana Pak Amru memangkas skor inovasi/urgensi karena dampak belum terukur, serta Pak Yudha mencatat login wall, 1 broken SVG, dan format judul video):

| Kriteria Preliminary (Bobot) | Bobot Final | Strategi BuktiTagih AI v2 untuk Skor 90+ |
|---|---|---|
| **Implementasi Agen AI & HITL (25%)** | **30%** *(Live Demo)* | Tampilkan **Adaptive Task Decomposition**, 5 *real tool calls* (DB query + file R/W + API/email), 2 jalur cabang (Legal vs Ilegal), dan **HITL Gate + Audit Trail** yang secara hukum memang wajib disetujui manusia. |
| **Fungsionalitas & Kualitas Teknis (20%)** | **20%** *(Stabilitas)* | **Siap produksi sejak 6 Jan**: DB persisten, cache `SHA-256` + retry/fallback anti-429 Gemini, *error handling* ramah, **tanpa login wall**, **0 broken SVG/image**, dan **README 9 bagian wajib**. |
| **Identifikasi Masalah & Nilai Solusi (20%)** | — | **Painkiller nyata di Ekonomi Digital** (21.886 aduan fintech OJK 2025) + **tabel perbandingan eksplisit** vs ChatGPT umum & lapor manual APPK OJK agar juri kritis melihat kebaruan dan urgensinya. |
| **Arsitektur Sistem & Rekayasa (15%)** | **25%** *(Q&A Code)* | Stack bersih **Next.js + FastAPI + Google ADK + PostgreSQL/Supabase** (selaras ekosistem Google di GDGoC), diagram Archify tajam, & kedua anggota menguasai seluruh kode untuk Q&A 10 menit. |
| **UI/UX & Visual Poster (10%)** | **10%** *(Kesiapan)* | Antarmuka bersih & responsif mobile, poster vertikal `4:5` (min `1080×1350 px`) dengan **QR Code langsung ke Mode Demo tanpa login**. |
| **Dampak & Keberlanjutan (10%)** | **15%** *(Pitch Deck)* | **Metrik terukur**: waktu susun berkas turun dari **2–4 jam → < 2 menit**, **Recall 20/20**, **F1 Entity 0,978**, **PII Leakage 0%**, + roadmap implementasi nyata bersama **LBH / YLKI / Satgas PASTI**. |

---

## 5. Checklist Wajib Anti-Diskualifikasi & Anti-Pengurangan Poin (Guidebook Hal. 13–25)

- **ZERO Diskualifikasi (Pelanggaran Besar):**
  - [ ] **Deklarasi tertulis reuse v1 → v2** (bagian lama vs fitur Agentic + HITL baru 7 Des–6 Jan) di **Proposal Teknis** & **Surat Pernyataan Orisinalitas**.
  - [ ] **Deklarasi penggunaan alat bantu AI** di **Surat Pernyataan Orisinalitas** & **Pitch Deck** (termasuk daftar library + lisensi).
  - [ ] **100% Data Sintetis/Fiktif** pada seluruh screenshot demo, video, proposal, poster, dan repo (dilarang keras menampilkan data pribadi asli!).
- **ZERO Pengurangan -5 Poin (Pelanggaran Format):**
  - [ ] **Penamaan berkas persis:** `SoftDev_[NamaTim]_[NamaKetuaTim]_Proposal.pdf`, `_Poster.png`, `_Orisinalitas.pdf`.
  - [ ] **Proposal Teknis:** Pakai *unified cover* resmi (tanpa abstrak), **6 bab berurutan**, max **10 halaman isi** (A4, margin 4-3-3-3 cm, spasi 1,5), Daftar Pustaka max **1 hal** (IEEE), Lampiran max **5 hal** (3–6 screenshot UI berjalan + caption 1 baris; kode max 10 baris Courier New 10pt).
  - [ ] **Video Demonstrasi:** Durasi **90 detik – 3 menit** (target **2:30**), min 720p, **SATU TAKE BERKELANJUTAN** tanpa potongan penyembunyi error, menampilkan alur inti → *tool calling* nyata → gerbang HITL, upload YouTube *Unlisted* / GDrive *Anyone with link* (aktif s.d. 19 Jan 2027).
  - [ ] **Repo GitHub Public:** Memuat **9 bagian `README.md` wajib** (*project header, key feature, tech stack, system prerequisites, variabel lingkungan, getting started, usage example, demo credential, license & acknowledgments*).
  - [ ] **QA Browser Sebelum Submit:** Pastikan **tanpa login**, **0 broken SVG/gambar**, **0 console error**, & URL live aktif minimal sampai **30 Jan 2027**.

---

## 6. Pembagian Peran Tim (2 Orang) & Jadwal Menuju Code Freeze 6 Jan 2027

| Peran | Tanggung Jawab Utama | Kontrak Penghubung |
|---|---|---|
| **AI / RAG / Agent Engineer** | `agent-service/` (Python FastAPI + Google ADK + Gemini), **Adaptive Planner**, 5 Autonomous Tools, DB Legalitas OJK/Satgas PASTI, RAG Pasal, **Case Co-Pilot**, Redactor PII, Email/Webhook Executor, & 2 paket data uji sintetis. | `POST /agent/cases/{id}/investigate` (SSE), `/copilot`, & `/execute` |
| **Web / Fullstack Engineer** | DB Schema v2 (`cases`, `agent_runs`, `approval_logs`, fix `confidence` ke `decimal(5,2)`), Batch Upload + SHA-256 + **2 Tombol 1-Click Demo**, UI **Live Agent Trace**, **HITL Gate 1 & 2**, Drawer Co-Pilot, PDF Multi-Bukti, & Deploy Vercel. | UI responsif tanpa login + PDF berstempel HITL + QA 0 broken assets |

- **Minggu 1 (7 – 13 Des):** Daftar **Early Bird (7–9 Des)**, bangun `agent-service/` + dataset OJK/RAG + 5 tools dasar (AI); DB schema v2 + Batch Upload + 2 skenario demo sintetis (Web).
- **Minggu 2 (14 – 20 Des):** Adaptive Planner + SSE Trace + Layer 3 Generator & Case Co-Pilot (AI); Case Workspace UI + Live Agent Trace + HITL Gate 1 & 2 (Web).
- **Minggu 3 (21 – 27 Des):** Integrasi penuh end-to-end (PDF Multi-Bukti + Email Sandbox API + Audit Trail + fallback anti-429) & **Deploy Live Production**.
- **Minggu 4 (28 Des – 5 Jan):** QA browser penuh (0 broken assets/errors), rekam Video 1-Take (2:30), susun Proposal 6 bab + Poster 4:5 QR + README 9 bagian + Surat Orisinalitas → **Submit aman H-1 (5 Jan 2027)** sebelum Code Freeze 6 Jan 23.59 WIB!
