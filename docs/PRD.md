# **PRD — BuktiTagih AI v2**

Tech League 2026 GDGoC IPB · Software Development · Tema: Agentic Era Versi PRD: 1.0 · 8 Des 2026 · Periode kerja: 7 Des 2026 – 6 Jan 2027 (code freeze 23.59 WIB)

---

## **1\. Ringkasan Produk**

**BuktiTagih AI** adalah aplikasi web (PWA, mobile-first) berbasis agen AI yang membantu korban penagihan pinjaman online bermasalah mengubah bukti yang berantakan (screenshot chat, call log, bukti bayar) menjadi paket pengaduan yang rapi. Agen bekerja otonom (OCR, klasifikasi, cek legalitas, pencocokan pasal, penyusunan draf), tetapi **tidak ada aksi permanen tanpa persetujuan manusia** (HITL).

**Satu masalah utama:** bukti penagihan korban tersebar dan tidak terstruktur sehingga sulit dipakai untuk mengadu.  
 **Satu pelanggan utama:** peminjam individual yang ditagih dengan cara bermasalah dan ingin mengadu ke OJK/AFPI/LBH/Satgas PASTI. (Panitia mewajibkan satu masalah dan satu pelanggan utama, jadi jangan melebar.)

**Pernyataan posisi:** BuktiTagih AI bukan chatbot dan bukan pengganti lembaga hukum. Ia adalah *agen penyusun berkas bukti* yang membuat keputusan dan eksekusi akhir tetap di tangan korban.

### **Deklarasi reuse (wajib di Proposal \+ Surat Orisinalitas)**

| Berasal dari v1 (IBM hackathon, sebelum 7 Des) | Dibangun baru 7 Des–6 Jan |
| :---- | :---- |
| Konsep, kategori pelanggaran, pipeline OCR→klasifikasi→RAG dasar | Agen otonom (Google ADK), Adaptive Planner, tool calling nyata, 2 gerbang HITL, audit trail, multi-bukti \+ SHA-256, aplikasi web penuh dengan DB persisten, 3 draf \+ Co-Pilot, eksekutor email sandbox |

> ⚠ Syarat reuse: proyek **belum pernah memenangkan kompetisi apa pun**. Pastikan v1 tidak menang/juara di IBM SkillsBuild Hackathon. Kalau pernah menang, tim bisa didiskualifikasi.

---

## **2\. Latar Masalah & Bukti**

* OJK mencatat 56.620 pengaduan konsumen (1 Jan–28 Des 2025), 21.886 di antaranya sektor fintech (sumber dari draf tim; **cantumkan sitasi IEEE di proposal**).  
* Korban punya bukti tersebar di WhatsApp, SMS, dan call log, tidak tahu pasal mana yang dilanggar, dan tidak tahu harus mengadu ke kanal mana (pinjol legal vs ilegal beda jalurnya).  
* Pembeda dari ChatGPT umum dan lapor manual: aksi nyata (hash bukti, cek DB legalitas, PDF resmi, email), alur cabang legal/ilegal, dan HITL.

Batas ruang lingkup: tidak memberi nasihat hukum, tidak memutuskan bersalah/tidak. Output hanya **indikasi** berbasis pasal yang dirujuk.

---

## **3\. Tujuan & Non-Tujuan**

**Tujuan (terukur, jadi target, bukan klaim):**

1. Waktu susun berkas turun dari kisaran 2–4 jam (estimasi manual) menjadi \< 2 menit (diukur saat uji).  
2. Akurasi klasifikasi dan ekstraksi entitas diuji di dataset sintetis minimal 20 kasus (target recall ≥ 0,90, F1 entitas ≥ 0,90).  
3. Kebocoran PII di output setelah sensor \= 0 pada dataset uji.  
4. Lulus checklist panitia (README 9 bagian, video, poster, QA 0 broken asset).

**Non-tujuan:** login/register, scraping OJK saat runtime, kirim email ke OJK/Polri sungguhan saat demo, nasihat hukum, aplikasi native.

---

## **4\. Persona**

**Rani (24, karyawan, pengguna utama)** — dapat teror penagihan, panik, tidak paham hukum, memakai HP. Butuh: langkah jelas satu per satu, bahasa awam, rasa aman soal privasi. **Juri (pengguna sekunder)** — membuka tautan tanpa login, ingin melihat agen bekerja dalam \< 3 menit. Butuh: tombol demo 1 klik dan jejak agen yang kelihatan.

---

## **5\. Alur Pengguna (End-to-End)**

1. **Landing** → "Mulai susun bukti" atau "Coba demo" (2 skenario sintetis).  
2. **Buat kasus** (token sesi anonim, tanpa login) → ceritakan singkat \+ pilih nama pinjol (opsional).  
3. **Unggah 3–10 bukti** → tiap file di-hash SHA-256, tampil di Brankas Bukti.  
4. **Agen menyelidiki** (live trace via SSE): Planner memecah sub-task → memanggil tool → cabang legal/ilegal.  
5. **Gerbang HITL \#1 — Periksa & sensor**: koreksi entitas hasil ekstraksi, pilih data yang disensor (`[DISENSOR]`), tahan bukti buram untuk verifikasi manual.  
6. **Pratinjau 3 draf**: Paket PDF multi-bukti, email pengaduan (sesuai kanal), draf balasan tegas ber-dasar POJK. Revisi lewat Co-Pilot.  
7. **Gerbang HITL \#2 — Setujui & Eksekusi** (terkunci sampai semua centang selesai): Setujui / Revisi / Tolak.  
8. **Eksekusi**: PDF resmi berstempel HITL \+ email sandbox terkirim (HTTP 200\) \+ audit trail dicatat.  
9. **Selesai**: unduh PDF, salin format portal APPK OJK, lihat audit trail.

---

## **6\. Fitur & Requirement**

### **F1 Case Onboarding & Brankas Bukti (Prioritas P0)**

* FR1.1 Buat kasus anonim dengan Case Session Token (tanpa login).  
* FR1.2 Unggah 3–10 file (JPG/PNG/PDF), maks 5 MB/file, validasi tipe dan ukuran.  
* FR1.3 Hitung SHA-256 per file, simpan di DB, tampilkan 8 karakter pertama \+ tombol salin.  
* FR1.4 Dua tombol demo 1 klik: (a) pinjol ilegal, (b) pinjol legal dengan flooding \> 3x/hari. Semua data sintetis.

### **F2 Investigation Agent \+ Live Trace (P0)**

* FR2.1 Adaptive Planner memecah kasus jadi sub-task dinamis dan menampilkannya sebagai checklist.  
* FR2.2 Lima tool otonom:  
  1. `vision_ocr_classify` — OCR \+ klasifikasi (NORMAL/HARASSMENT/THREAT/DATA\_EXPOSURE/SPAM) \+ ekstraksi entitas.  
  2. `legality_lookup` — kueri DB snapshot daftar pinjol legal OJK / entitas ilegal Satgas PASTI.  
  3. `timeline_correlate` — korelasi waktu, deteksi pola \> 3x/hari.  
  4. `regulation_rag` — ambil pasal POJK/UU PDP relevan beserta sumber.  
  5. `package_executor` — render PDF \+ kirim email/webhook (hanya setelah HITL \#2).  
* FR2.3 Cabang adaptif: legal → jalur APPK OJK/AFPI; ilegal → Satgas PASTI/Komdigi; bukti buram/confidence rendah → tahan ke verifikasi manusia.  
* FR2.4 Live trace via SSE: tiap langkah menampilkan nama tool, status (berjalan/selesai/gagal), ringkasan hasil.  
* FR2.5 Fallback: cache hasil per hash file, retry dengan backoff untuk 429 Gemini, pesan error ramah.

### **F3 HITL Gate 1 — Periksa & Sensor (P0)**

* Tabel entitas bisa diedit (aktor, nomor telepon, waktu, organisasi, lokasi, kejadian kunci).  
* Toggle sensor PII per item. Bukti buram ditandai dan bisa dikecualikan.  
* Tombol "Lanjut" aktif setelah pengguna menekan konfirmasi.

### **F4 Package Generator & Co-Pilot (P0 untuk 3 draf, P1 untuk Co-Pilot)**

* Tiga draf: PDF multi-bukti, email pengaduan, draf balasan tegas.  
* Co-Pilot (drawer): minta revisi dengan bahasa alami ("buat lebih singkat", "tambahkan tanggal"). Jika waktu mepet, cukup satu kotak revisi per draf.

### **F5 HITL Gate 2 — Setujui & Eksekusi (P0)**

* Checklist wajib: fakta sudah benar, sensor PII sudah dicek, paham email dikirim ke alamat sandbox.  
* Tombol Setujui disabled sampai semua tercentang. Opsi Revisi dan Tolak (alasan dicatat).  
* Eksekusi menghasilkan PDF berstempel HITL, email sandbox, entri audit trail.

### **F6 Audit Trail & Riwayat Kasus (P1)**

* Log: waktu, aktor (agen/manusia), aksi, hasil, hash dokumen akhir.

### **F7 PWA (P1)**

* Manifest \+ service worker \+ ikon, bisa "Tambahkan ke Layar Utama". Tidak perlu aplikasi native.

---

## **7\. Arsitektur Teknis**

* **Frontend:** Next.js (App Router) \+ TypeScript \+ Tailwind \+ shadcn/ui, PWA. Deploy Vercel.  
* **Backend web:** API routes / Next server actions untuk kasus, upload, hash, PDF.  
* **Agent service:** Python FastAPI \+ Google ADK \+ Gemini. Endpoint: `POST /agent/cases/{id}/investigate` (SSE), `POST /agent/cases/{id}/copilot`, `POST /agent/cases/{id}/execute`.  
* **DB:** PostgreSQL (Supabase). Tabel: `cases`, `evidence`, `extracted_entities`, `agent_runs`, `agent_steps`, `analyses`, `drafts`, `approval_logs`, `regulations`, `legality_registry`.  
* **Storage:** Supabase Storage untuk file bukti.  
* **Email:** provider dengan sandbox (mis. Resend) ke alamat milik pengguna/juri.  
* Versi dependency \+ lisensi dicantumkan di proposal dan pitch deck.

Alur: UI → web API → agent-service (SSE) → tools → DB → draf → HITL → executor.

---

## **8\. Persyaratan Non-Fungsional**

* Tanpa login; tautan demo hidup sampai minimal 30 Jan 2027 (wajib sampai 19 Jan).  
* Responsif 360–1440 px; LCP \< 3 dtk; kontras WCAG AA.  
* Privasi: 100% data sintetis di demo; PII disensor sebelum masuk PDF/email; file dihapus otomatis setelah N hari (disebut sebagai rencana).  
* 0 broken image/SVG, 0 console error saat QA.  
* Bahasa UI: Indonesia, nada hangat, tanpa jargon hukum yang tidak dijelaskan.

---

## **9\. Spesifikasi UI/UX**

### **9.1 Prinsip**

1. **Tenang, bukan menakutkan.** Pengguna sedang tertekan; warna dan kata-kata menenangkan.  
2. **Satu layar satu tugas.** Stepper 4 langkah yang selalu terlihat.  
3. **Agen terlihat bekerja.** Live trace sebagai timeline ramah, bukan log teknis.  
4. **Manusia memegang kendali.** Gerbang HITL tampil sebagai kartu "Checkpoint Anda" yang jelas berbeda.  
5. **Tidak membosankan:** ilustrasi hangat, micro-animation halus, progress yang memuaskan, ikon konsisten.

### **9.2 Gaya Visual**

* Palet: Navy-teal gelap `#0F3D4C` (utama), putih gading `#FAF8F4` (latar), teal terang `#1FA39A` (aksi), amber `#F5A524` (checkpoint HITL), koral `#E4572E` (peringatan/ancaman), hijau `#2E9E6B` (selesai).  
* Tipografi: Plus Jakarta Sans (judul 700, isi 400/500). Skala 14/16/20/28.  
* Bentuk: sudut 16 px, bayangan lembut, kartu bertumpuk.  
* Ikon: Lucide. Ilustrasi: gaya flat hangat (perisai, dokumen, gembok).  
* Mobile-first 390 px; navigasi bawah (Beranda, Kasus, Bantuan); di desktop jadi sidebar.

### **9.3 Peta Layar**

1. Landing — hero, 3 langkah, tombol Mulai \+ Coba Demo, banner "Data demo 100% fiktif".  
2. Buat Kasus — cerita singkat \+ chip kategori masalah.  
3. Brankas Bukti — dropzone, grid kartu file dengan hash dan status.  
4. Penyelidikan Agen — rencana (sub-task) \+ live trace timeline \+ panel temuan ringkas.  
5. Checkpoint 1 — tabel entitas editable \+ toggle sensor \+ bukti buram.  
6. Pratinjau Paket — 3 tab draf \+ drawer Co-Pilot.  
7. Checkpoint 2 — ringkasan, checklist, tombol Setujui/Revisi/Tolak.  
8. Hasil & Audit Trail — unduh PDF, salin format APPK, riwayat aksi.  
9. Bantuan — penjelasan kanal legal vs ilegal, FAQ privasi.

### **9.4 Komponen Kunci**

Stepper, FileCard (nama, thumbnail, hash, status), AgentTraceItem (ikon tool, judul, status, durasi), FindingBadge (kategori \+ severity), CheckpointCard (amber, ikon gembok), EntityRow (nilai \+ confidence \+ toggle sensor), DraftTabs, CoPilotDrawer, AuditTimeline, EmptyState berilustrasi, Toast ramah.

### **9.5 State yang Harus Didesain**

Kosong, loading (skeleton), agen berjalan, error 429 (pesan "Asisten sedang sibuk, mencoba lagi…"), bukti buram, tombol terkunci, sukses.

### **9.6 Microcopy contoh**

* "Kamu tidak sendirian. Kita rapikan buktinya langkah demi langkah."  
* "Asisten sedang membaca chat 3 dari 5…"  
* "Checkpoint Anda: tidak ada yang dikirim sebelum kamu setuju."

---

## **10\. Metrik Keberhasilan (target uji, ukur dulu baru klaim)**

| Metrik | Target | Cara ukur |
| :---- | :---- | :---- |
| Recall klasifikasi | ≥ 0,90 | Dataset sintetis ≥ 20 kasus, termasuk SPAM |
| F1 ekstraksi entitas | ≥ 0,90 | Label manual |
| Kebocoran PII pasca-sensor | 0% | Cek otomatis regex \+ manual |
| Waktu penyusunan berkas | \< 2 menit | Stopwatch 5 kali uji |
| Keberhasilan alur demo end-to-end | 10/10 percobaan | Uji ulang sebelum freeze |

> Angka seperti "Recall 20/20" atau "F1 0,978" hanya boleh masuk proposal **setelah benar-benar terukur**. Memalsukan hasil uji termasuk pelanggaran besar.

---

## **11\. Risiko & Mitigasi**

| Risiko | Mitigasi |
| :---- | :---- |
| Scope terlalu besar untuk 30 hari | Pakai prioritas P0/P1 di atas; potong Co-Pilot dulu jika mepet |
| Gemini 429/kuota | Cache per hash, retry backoff, model cadangan, hasil demo ter-cache |
| Demo satu take gagal | Latihan, data sintetis tetap, tombol demo 1 klik |
| Klaim hukum keliru | Gunakan kata "indikasi", tampilkan sumber pasal, disclaimer jelas |
| Link mati saat voting | Pantau uptime, siapkan akun demo, hosting stabil |
| Perubahan setelah freeze | Tidak boleh; hanya perawatan (restart, redeploy commit sama) |

---

## **12\. Rencana Kerja (2 orang)**

**Kamu (Fullstack):** skema DB, upload \+ SHA-256, UI semua layar, SSE client, HITL gate, PDF, deploy, PWA.  
 **Teman (AI):** agent-service, Planner, 5 tools, DB legalitas \+ RAG, Co-Pilot, redactor PII, executor email, dataset uji.

| Minggu | Fokus |
| :---- | :---- |
| 8–13 Des | Daftar (early bird sampai 9 Des), desain UI di Stitch, skema DB, upload \+ hash, agent-service dasar \+ 3 tool |
| 14–20 Des | Planner \+ SSE trace, UI trace, Checkpoint 1, tool 4–5 |
| 21–27 Des | Draf \+ Co-Pilot, Checkpoint 2, PDF, email sandbox, integrasi end-to-end, deploy |
| 28 Des–5 Jan | QA penuh, rekam video 1 take (2:30), proposal, poster 4:5 \+ QR, README 9 bagian, surat orisinalitas, submit paling lambat 5 Jan |

Commit fitur agentik harus tercatat di GitHub dalam rentang 7 Des–6 Jan (bukti reuse).

---

## **13\. Checklist Kepatuhan Panitia**

* \[ \] Penamaan: `SoftDev_[NamaTim]_[NamaKetua]_Proposal.pdf / _Poster.png / _Orisinalitas.pdf`  
* \[ \] Proposal: unified cover, tanpa abstrak, 6 bab berurutan, maks 10 hlm isi, A4, margin 4-3-3-3, spasi 1,5, pustaka maks 1 hlm, lampiran maks 5 hlm (3–6 screenshot \+ caption satu baris), kode maks 10 baris Courier New 10 pt  
* \[ \] Deklarasi reuse \+ alat bantu AI \+ daftar library/lisensi  
* \[ \] Poster 4:5, min 1080×1350, QR ke demo tanpa login  
* \[ \] Video 90 dtk–3 mnt, ≥ 720p, satu take, ada tool calling nyata \+ HITL, aktif sampai 19 Jan  
* \[ \] Repo publik \+ README 9 bagian  
* \[ \] Data 100% sintetis  
* \[ \] Surat orisinalitas pakai template resmi, ditandatangani elektronik ketua

---

# **LAMPIRAN A — Prompt untuk Google Stitch**

> Tips: tempel **Prompt Master** dulu untuk mengunci gaya, lalu generate layar satu per satu pakai prompt layar. Pilih mode **Mobile** (390 px), setelah itu minta varian Desktop.

## **Prompt Master (design system)**

```
Design a mobile-first web app called "BuktiTagih AI" — an AI agent that helps victims of abusive online-loan collection turn messy evidence (chat screenshots, call logs, payment proofs) into a clean complaint package, with the human always approving before anything is sent.

Audience: stressed, non-technical Indonesian users, 18–35, on phones. The tone must feel calm, warm, trustworthy and empowering — never scary, never legalistic. UI language: Bahasa Indonesia, plain and friendly.

Visual style: modern, friendly, slightly playful but credible (think a mix of Wise, Notion and Duolingo's clarity). Rounded corners (16px), soft shadows, generous spacing, large tap targets (min 48px).
Colors: primary deep navy-teal #0F3D4C, background warm off-white #FAF8F4, action teal #1FA39A, human-checkpoint amber #F5A524, warning coral #E4572E, success green #2E9E6B.
Typography: Plus Jakarta Sans, bold headings, 16px body.
Icons: Lucide line icons. Illustrations: warm flat style with shields, documents, padlocks.
Navigation: bottom tab bar (Beranda, Kasus, Bantuan) on mobile; sidebar on desktop.
Always show a 4-step progress stepper: 1 Bukti → 2 Selidik → 3 Periksa → 4 Setujui.
Key concept to make visually obvious: "Checkpoint Anda" cards in amber with a padlock icon, meaning nothing is sent until the user approves.
All sample data must be obviously fictional (e.g. names like "Budi Contoh", numbers like 0812-0000-0000).
Accessibility: WCAG AA contrast, clear labels, no tiny text.
```

## **Layar 1 — Landing**

```
Using the BuktiTagih AI design system: a landing screen. Hero with a warm illustration of a shield protecting a pile of messy screenshots turning into one tidy document. Headline: "Rapikan bukti penagihanmu. Kamu tidak sendirian." Subtext: "Unggah screenshot, biar asisten AI menyusun berkas pengaduan. Kamu yang memutuskan apa yang dikirim." Two buttons: primary "Mulai Susun Bukti", secondary "Coba Demo". Below: 3 numbered step cards (Unggah bukti, AI menyelidiki, Kamu setujui). A small banner "Data demo 100% fiktif". A privacy reassurance row with padlock icon. Bottom tab bar.
```

## **Layar 2 — Buat Kasus & Demo**

```
Screen to start a case. Friendly form: textarea "Ceritakan singkat apa yang terjadi", optional dropdown "Nama aplikasi pinjaman", and chips for issue type (Ancaman, Data disebar, Telepon berulang, Lainnya). Below, a highlighted card "Coba tanpa data sendiri" with two one-tap demo buttons: "Skenario Pinjol Ilegal" and "Skenario Pinjol Legal — ditagih >3x/hari". Stepper at top at step 1.
```

## **Layar 3 — Brankas Bukti**

```
Evidence vault screen. Large dashed dropzone "Tarik file atau ketuk untuk unggah (3–10 bukti)". Below, a grid of file cards: thumbnail of a chat screenshot, file name, a short SHA-256 hash chip with a copy icon, and a status pill (Terunggah, Buram, Siap). Counter "5 dari 10 bukti". Sticky bottom button "Mulai Penyelidikan". Include one blurry-file card with a coral warning.
```

## **Layar 4 — Penyelidikan Agen (live trace)**

```
Agent investigation screen. Top: friendly avatar of the AI assistant with text "Asisten sedang menyelidiki kasusmu". Section "Rencana" as a checklist of dynamic sub-tasks (some done, one running, some pending), with a visible branch label "Jalur: Pinjol Ilegal → Satgas PASTI". Section "Aktivitas langsung" as a vertical timeline; each item shows a tool icon, a plain-Indonesian title (e.g. "Membaca chat 3 dari 5", "Mengecek daftar pinjol legal OJK", "Mencocokkan pasal"), status (spinner/check) and duration. A summary card on the side with finding badges: "Ancaman — Tinggi", "Data disebar — Tinggi". Keep it feeling alive and reassuring, not technical.
```

## **Layar 5 — Checkpoint 1 (Periksa & Sensor)**

```
Human checkpoint screen. An amber card with padlock at top: "Checkpoint 1 — Periksa dulu, kamu yang pegang kendali". Below, an editable list of extracted entities (Pelaku, Nomor telepon, Waktu, Organisasi, Lokasi, Kejadian kunci), each row with value, a confidence indicator, an edit pencil, and a toggle "Sensor data ini" that replaces the value with [DISENSOR]. A section for blurry evidence with options "Tahan untuk verifikasi manual". Sticky button "Lanjut ke pratinjau".
```

## **Layar 6 — Pratinjau Paket \+ Co-Pilot**

```
Preview screen with three tabs: "Paket PDF", "Email Pengaduan", "Balasan Tegas". Show a document preview card with a sample page. A floating button "Minta revisi" opens a bottom-sheet chat drawer (Case Co-Pilot) with quick chips: "Buat lebih singkat", "Tambahkan kronologi", "Nada lebih formal". Show a before/after diff highlight for a revised sentence.
```

## **Layar 7 — Checkpoint 2 (Setujui & Eksekusi)**

```
Final approval screen. Amber "Checkpoint 2" card with a large padlock. Summary of what will happen: "1 PDF resmi dibuat, 1 email dikirim ke alamat sandbox milikmu, aksi dicatat di audit trail". A required checklist of 3 checkboxes (Fakta sudah benar, Data sensitif sudah disensor, Aku paham email dikirim ke alamat uji). The primary button "Setujui & Eksekusi" is disabled/greyed until all are checked, with secondary "Revisi" and text-link "Tolak". Calm, serious but friendly.
```

## **Layar 8 — Hasil & Audit Trail**

```
Success screen. Green check illustration with confetti-lite, title "Berkas siap!". Buttons: "Unduh PDF", "Salin format portal APPK OJK". A stamped badge "Disetujui manusia". Below, a vertical audit trail timeline listing time, actor (Asisten / Kamu), action and result, plus the document hash. Link "Pelajari kanal pengaduan yang tepat".
```

## **Prompt tambahan: varian desktop & PWA**

```
Adapt all screens to a desktop layout (1440px) with a left sidebar, a two-column layout on the investigation screen (plan on the left, live trace on the right), and keep the same design system. Also create an app-icon concept (shield + document) and a splash screen for the installed PWA.
```

