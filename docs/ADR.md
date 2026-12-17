# **Architecture Decision Records (ADRs), BuktiTagih AI v2**

Kumpulan Architecture Decision Records (ADR) ini mendokumentasikan pilihan arsitektur inti pada **BuktiTagih AI v2** untuk menghadapi tinjauan teknis dan sesi tanya-jawab (*Code Ownership*) **Tech League 2026 GDGoC IPB**.

| ID | Keputusan Arsitektur | Status | Dampak Utama |
| :---- | :---- | :---- | :---- |
| ADR-001 | 6-Tool Autonomous Orchestrator & Pemisahan AI vs Deterministik | Accepted | Mencegah halusinasi perhitungan/regulasi; menyediakan live SSE trace nyata |
| ADR-002 | Hybrid TF-IDF \+ Metadata Regulation RAG (16 Pasal Hukum RI) | Accepted | Sitasi hukum terverifikasi (POJK 22/2023, UU PDP 27/2022, UU ITE 1/2024) tanpa halusinasi |
| ADR-003 | Sesi Anonim Tanpa Login Wall \+ Rate Limiting Publik | Accepted | Melindungi privasi korban panik, lolos syarat zero-login juri/voting, & tahan spam |
| ADR-004 | Dua Gerbang HITL (HTTP 409 Guard), Transparansi PII UU PDP, & Sandbox | Accepted | 0% kebocoran PII pasca-sensor (\[DISENSOR\]) & 0 spam ke instansi pemerintah |
| ADR-005 | Gemini Model Cascade \+ SHA-256 Cache & Strategi Deploy Hybrid Vercel | Accepted | Bebas macet 429/503, hemat token, dan siap deploy gratis/murah sampai pasca-Awarding |

# **ADR-001: 6-Tool Autonomous Orchestrator & Pemisahan AI vs Logika Deterministik**

* **Status:** Accepted

* **Tanggal:** 2026-12-13

* **Konteks:** Ketentuan Tech League 2026 Hal. 6 mewajibkan agen AI memenuhi 4 kriteria (*Beyond Text Generation*, *Tool Calling*, *Reasoning & Task Decomposition*, dan *Human-in-the-Loop*). Sekaligus, pembelajaran dari mentoring hackathon menegaskan pola emas sistem berisiko tinggi: *"AI membaca bahasa tidak terstruktur, backend menghitung aturan deterministik, dan manusia mengambil keputusan."*

## **Pilihan yang Dipertimbangkan**

1. **Single-shot Prompt Wrapper (Model v1):** Mengirim 1 gambar ke LLM dan meminta jawaban panjang sekaligus.

* *Kekurangan:* Tidak ada tool calling nyata, rawan halusinasi status OJK/pasal, tidak ada korelasi lintas-bukti (\>3x/hari), dan tidak punya gerbang persetujuan manusia.

1. **6-Tool Explicit Orchestrator (orchestrator.py) dengan Jalur Bercabang:** Memecah investigasi multi-bukti (1–10 berkas) menjadi 6 sub-task berurutan dengan *Server-Sent Events* (SSE) trace dan pemisahan tegas antara komponen probabilistik dan deterministik.

## **Keputusan**

Mengadopsi **6-Tool Explicit Orchestrator** di [agent-service/app/agent/orchestrator.py](https://github.com/MahdiHbb1/buktitagih-agent/blob/main/agent-service/app/agent/orchestrator.py):

1. analyze\_evidence\_vision *(AI Probabilistik)*: Ekstraksi teks, entitas, kategori, & confidence score (dengan *blurry guardrail* \<75%).

2. check\_ojk\_legality *(Deterministik)*: Lookup snapshot LPBBTI OJK & entitas ilegal Satgas PASTI (+ fuzzy matching) untuk menentukan cabang kanal (APPK OJK/AFPI vs Satgas PASTI/Komdigi).

3. correlate\_case\_timeline *(Deterministik)*: Urutkan kronologi dan hitung frekuensi kontak per hari (flooding\_detected bila \>3x/hari).

4. retrieve\_regulations *(Hybrid TF-IDF \+ Metadata)*: Ambil pasal tergrounding.

5. synthesize\_case\_guidance *(Gemini \+ Grounded Deterministic Fallback)*: Terjemahkan temuan teknis ke langkah mitigasi darurat bahasa awam & urutan kanal resmi.

6. prepare\_complaint\_plan *(Deterministik \+ Co-Pilot RAG)*: Susun 3 draf (PDF, Email, Balasan Penagih) dan kunci status di HITL.

## **Konsekuensi**

* **Positif:** Setiap tahap bisa diaudit latensinya (ms) di UI *Live Agent Trace*, angka pelanggaran tidak dikarang LLM, dan sistem tetap stabil jika API eksternal sibuk.

* **Negatif / Mitigasi:** Menambah jumlah kontrak Pydantic (schemas.py), dimitigasi oleh 41 Pytest otomatis yang memvalidasi kontrak ujung-ke-ujung.

# **ADR-002: Hybrid TF-IDF \+ Metadata Regulation RAG (16 Pasal Hukum RI)**

* **Status:** Accepted

* **Tanggal:** 2026-12-13

* **Konteks:** Dalam domain hukum konsumen Indonesia, kesalahan mengutip pasal yang sudah dicabut (mis. POJK 77/2016 yang telah diganti POJK 10/2022 & POJK 22/2023) atau salah menyarankan kanal pelaporan antara pinjol legal OJK dan pinjol ilegal berbahaya bagi korban.

## **Pilihan yang Dipertimbangkan**

1. **Free-text LLM Parametric Memory:** Mengandalkan memori model bahasa langsung tanpa corpus terkurasi.

* *Kekurangan:* Rawan halusinasi nomor pasal, tidak deterministik, dan sering mencampuradukkan aturan lama.

1. **External Managed Vector DB (Pinecone/Qdrant/AstraDB):** Menambah latensi jaringan, biaya/kredensial tambahan, dan ketergantungan layanan eksternal untuk korpus hukum ringkas.

2. **In-Process Hybrid TF-IDF \+ Strict Metadata Filtering (regulation\_rag.py):** Indeks scikit-learn TfidfVectorizer(ngram\_range=(1, 2)) di atas 16 chunk hukum terkurasi dalam [regulations\_corpus.json](https://github.com/MahdiHbb1/buktitagih-agent/blob/main/agent-service/app/data/regulations_corpus.json), dipadukan dengan filter metadata ViolationCategory dan LegalityStatus.

## **Keputusan**

Menggunakan **In-Process Hybrid TF-IDF \+ Metadata Filtering**:

* Filter ketat berdasarkan ViolationCategory aktif (plus SPAM bila flooding\_detected) dan LegalityStatus (LEGAL\_OJK vs ILEGAL\_TERIDENTIFIKASI/TIDAK\_TERDAFTAR).

* Skor relevansi menggabungkan rasio overlap kategori metadata, kemiripan kosinus bigram TF-IDF, dan boost kata kunci hukum spesifik.

* Ekspos juga fungsi search\_regulations\_by\_query() untuk menjawab pertanyaan bebas di **Case Co-Pilot**.

## **Konsekuensi**

* **Positif:** 0 ms overhead jaringan eksternal, 100% reproduksibel pada CI/CD dan mode offline, tidak pernah memunculkan pasal di luar korpus terverifikasi (19/19 kasus pelanggaran pada benchmark ter-grounding 100%).

* **Catatan Pengembangan Lanjutan:** Apabila korpus berkembang dari 16 pasal ke ribuan yurisprudensi/surat edaran di masa depan, indeks dapat dipindahkan ke pgvector (Supabase) tanpa mengubah kontrak RegulationChunk.

# **ADR-003: Sesi Anonim Tanpa Login Wall \+ Rate Limiting Publik**

* **Status:** Accepted

* **Tanggal:** 2026-12-13

* **Konteks:** Dua kebutuhan utama bertemu: (1) korban teror penagihan sedang panik di HP dan enggan membuat akun/memasukkan email pribadi di awal, dan (2) Guidebook Tech League 2026 (Hal. 18 & 20\) menegaskan tautan aplikasi berjalan dan QR Code poster wajib dapat diuji dewan juri dan voter **tanpa login**. Di sisi lain, mentoring Hacktiv8 mengingatkan risiko spam/abuse pada form publik tanpa autentikasi.

## **Pilihan yang Dipertimbangkan**

1. **Wajib Autentikasi (Login/Register/Firebase Auth):**

* *Kekurangan:* Memicu gesekan tinggi bagi korban panik dan berisiko membuat karya **tidak dinilai** oleh juri bila dianggap terkunci login wall (Guidebook Hal. 20).

1. **Sesi Kasus Anonim (caseId unik) \+ Rate Limiting per-IP:**

## **Keputusan**

* Halaman awal ([app/page.tsx](https://github.com/MahdiHbb1/buktitagih-agent/blob/main/app/page.tsx)) langsung memberi akses ke upload multi-bukti ter-hash SHA-256 di browser maupun **2 tombol demo 1-klik 100% sintetis** tanpa login.

* Setiap kasus memiliki case\_id unik yang dipersistensikan di CaseStore SQLite (data/cases.db).

* Untuk mencegah spam dan penyalahgunaan kuota Gemini pada endpoint publik tanpa login, backend (agent-service/app/main.py) menerapkan **per-IP sliding-window rate limiter** (RATE\_LIMIT\_MAX\_REQUESTS=60 per 60 detik secara default, mendukung header X-Forwarded-For di belakang proxy Vercel/Render) yang mengembalikan HTTP 429 ramah bila batas terlampaui.

## **Konsekuensi**

* **Positif:** Waktu ke nilai (*time-to-value*) \< 3 menit untuk juri maupun korban, serta meminimalkan penyimpanan kredensial pengguna (mengurangi permukaan risiko akun sesuai prinsip minimalisasi data UU PDP).

* **Negatif / Mitigasi:** Riwayat kasus terikat pada URL case\_id sesi tersebut; bila nanti dibutuhkan dashboard multi-perangkat untuk pendamping LBH/operator, sistem dapat menambah login opsional khusus peran admin (*Next Development*) tanpa menutup jalur anonim korban.

# **ADR-004: Dua Gerbang HITL (HTTP 409 Guard), Transparansi PII UU PDP & Sandbox Email**

* **Status:** Accepted

* **Tanggal:** 2026-12-13

* **Konteks:** UU Perlindungan Data Pribadi (UU No. 27 Tahun 2022) dan kriteria HITL Tech League mewajibkan sistem mencegah dua risiko besar: (a) eksekusi laporan otomatis oleh AI ketika bukti buram/keliru atau berisi PII sensitif korban, dan (b) klaim penyensoran PII yang tidak konsisten antara dokumen/pitch deck dan implementasi kode aktual (kesalahan umum yang dikritisi pada mentoring Hacktiv8).

## **Keputusan**

1. **Gerbang HITL \#1, Verifikasi Fakta & Sensor PII (AWAITING\_VERIFICATION / AWAITING\_APPROVAL):**

* Bukti dengan confidence \< 75% otomatis ditandai needs\_human\_verification=True agar pengguna memeriksa manual sebelum eksekusi.

* Pengguna dapat mengedit nilai entitas hasil ekstraksi AI dan mencentang per-entitas Sensor PII (\[DISENSOR\]).

1. **Gerbang HITL \#2, Kunci State Machine & 3 Konfirmasi Eksplisit:**

* Backend menolak eksekusi (HTTP 409 Conflict lewat HitlGuardError) apabila kasus tidak berada pada status pra-persetujuan HITL atau sudah berstatus terminal (EXECUTED / REJECTED).

* UI [ApprovalActionCenter.tsx](https://github.com/MahdiHbb1/buktitagih-agent/blob/main/app/components/ApprovalActionCenter.tsx) mewajibkan 3 centang eksplisit (*fakta diperiksa*, *PII disensor*, *paham pengiriman ke sandbox*) sebelum tombol **Setujui & Eksekusi Laporan** aktif, serta menyediakan aksi **Tolak / Batalkan** yang tercatat permanen di audit\_logs.

1. **Transparansi Tahapan Redaksi PII (post-extraction-pre-export):**

* Kami menyatakan secara transparan di /health, UI, ADR, dan README: modul Vision AI membutuhkan pembacaan bukti untuk mengenali konteks/entitas, lalu redact\_text() & redact\_dict() menyensor seluruh PII terpilih dan varian nomor telepon Indonesia menjadi \[DISENSOR\] **sebelum** menyusun final\_pdf\_data, mengirim email (execution\_receipt), menyimpan ulang draft\_package ter-redaksi di database, dan menyalin format portal APPK OJK.

1. **Sandbox Regulator Diversion:**

* SandboxEmailDispatcher mengalihkan domain instansi resmi (@ojk.go.id, @polri.go.id, @komdigi.go.id, @kominfo.go.id, @afpi.or.id) ke demo-sandbox@buktitagih.local agar demo kompetisi 100% aman dari spam regulator.

## **Konsekuensi**

* **Positif:** Teruji 0.0% kebocoran PII pasca-HITL pada 24/24 kasus benchmark setelah perbaikan persistensi draft\_package di orchestrator.py.

* **Peluang Next Development:** Menambahkan sensor blur otomatis di sisi browser (*client-side Canvas OCR/face-mask*) **sebelum** unggahan gambar dikirim ke Gemini Vision untuk mode privasi ultra-ketat.

# **ADR-005: Gemini Model Cascade, SHA-256 Cache & Strategi Deploy Hybrid Vercel**

* **Status:** Accepted

* **Tanggal:** 2026-12-13

* **Konteks:** Pada live demo kompetisi 10 menit, kegagalan jaringan atau *rate-limit* (429 RESOURCE\_EXHAUSTED / 503 UNAVAILABLE) dari satu model AI dapat menggagalkan demonstrasi. Selain itu, proyek harus bisa di-deploy publik dengan biaya terjangkau/gratis dan aktif hingga 30 Januari 2027\.

## **Pilihan Arsitektur Deploy**

1. **Full Monolith Vercel Serverless (Frontend \+ Python Serverless di Vercel):**

* Vercel memang mendukung Python Functions (api/\*.py), **namun** paket agent-service memakai scikit-learn \+ numpy \+ google-genai \+ SQLite lokal cases.db \+ **Server-Sent Events (SSE) streaming**. Di Vercel Serverless biasa, bundle Python rawan menyentuh batas ukuran 250 MB jika menyertakan wheel sains berat, SQLite di /tmp bersifat *ephemeral* (hilang antar cold-start), dan fungsi Serverless standar punya batas timeout ketat.

1. **Arsitektur Terpisah / Hybrid (Dipilih):**

* **Frontend Web (Next.js 15 \+ PWA) → Vercel:** Nol konfigurasi rumit, CDN global cepat, mendukung Next.js App Router secara native.

* **Backend Agent Service (FastAPI Python) → Render / Railway / Google Cloud Run:** Menjaga koneksi SSE jangka panjang tetap stabil, memuat scikit-learn \+ google-genai tanpa kendala bundle serverless, dan mendukung disk persisten (SQLite volume atau PostgreSQL/Supabase).

## **Keputusan Ketahanan AI & Cache**

* **Client-side SHA-256 \+ Server Cache:** Berkas bukti di-hash SHA-256 di browser lewat Web Crypto API; pengunggahan ulang berkas yang sama dan skenario demo 1-klik langsung mengenai cache di server (0 pemanggilan token tambahan).

* **Gemini Fast-Failover Cascade:** GoogleGenAIClient disetel HttpOptions(timeout=15\_000, retry\_options=HttpRetryOptions(attempts=1)) dan melakukan failover otomatis lintas gemini-3.5-flash-lite → gemini-3.6-flash → gemini-3.5-flash → gemini-3.8-flash bila terkena 429/503. Jika semua model tidak tersedia, sistem menurunkan ke fallback deterministik tanpa menjatuhkan aplikasi.

## **Konsekuensi**

* **Positif:** Frontend mendapat kestabilan CDN Vercel sekaligus mempertahankan arsitektur agentic Python yang cepat, persisten, dan siap SSE.

* **Kebutuhan Operasional:** Rekan tim cukup menyetel variabel lingkungan NEXT\_PUBLIC\_AGENT\_API\_URL di Vercel dan ALLOWED\_ORIGINS (URL Vercel produksi) \+ GEMINI\_API\_KEY di host backend Python (detail lengkap di [docs/DEPLOYMENT.md](DEPLOYMENT.md)).

