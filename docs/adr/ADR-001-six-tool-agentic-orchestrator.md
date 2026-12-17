# ADR-001: 6-Tool Autonomous Orchestrator & Pemisahan AI vs Logika Deterministik

- **Status:** Accepted
- **Tanggal:** 2026-12-13
- **Konteks:** Ketentuan Tech League 2026 Hal. 6 mewajibkan agen AI memenuhi 4 kriteria (*Beyond Text Generation*, *Tool Calling*, *Reasoning & Task Decomposition*, dan *Human-in-the-Loop*). Sekaligus, pembelajaran dari mentoring hackathon menegaskan pola emas sistem berisiko tinggi: *"AI membaca bahasa tidak terstruktur, backend menghitung aturan deterministik, dan manusia mengambil keputusan."*

## Pilihan yang Dipertimbangkan
1. **Single-shot Prompt Wrapper (Model v1):** Mengirim 1 gambar ke LLM dan meminta jawaban panjang sekaligus.
   - *Kekurangan:* Tidak ada tool calling nyata, rawan halusinasi status OJK/pasal, tidak ada korelasi lintas-bukti (`>3x/hari`), dan tidak punya gerbang persetujuan manusia.
2. **6-Tool Explicit Orchestrator (`orchestrator.py`) dengan Jalur Bercabang:** Memecah investigasi multi-bukti (`1–10` berkas) menjadi 6 sub-task berurutan dengan *Server-Sent Events* (`SSE`) trace dan pemisahan tegas antara komponen probabilistik dan deterministik.

## Keputusan
Mengadopsi **6-Tool Explicit Orchestrator** di [`agent-service/app/agent/orchestrator.py`](../../agent-service/app/agent/orchestrator.py):
1. `analyze_evidence_vision` *(AI Probabilistik)*: Ekstraksi teks, entitas, kategori, & confidence score (dengan *blurry guardrail* `<75%`).
2. `check_ojk_legality` *(Deterministik)*: Lookup snapshot LPBBTI OJK & entitas ilegal Satgas PASTI (+ fuzzy matching) untuk menentukan cabang kanal (`APPK OJK/AFPI` vs `Satgas PASTI/Komdigi`).
3. `correlate_case_timeline` *(Deterministik)*: Urutkan kronologi dan hitung frekuensi kontak per hari (`flooding_detected` bila `>3x/hari`).
4. `retrieve_regulations` *(Hybrid TF-IDF + Metadata)*: Ambil pasal tergrounding.
5. `synthesize_case_guidance` *(Gemini + Grounded Deterministic Fallback)*: Terjemahkan temuan teknis ke langkah mitigasi darurat bahasa awam & urutan kanal resmi.
6. `prepare_complaint_plan` *(Deterministik + Co-Pilot RAG)*: Susun 3 draf (PDF, Email, Balasan Penagih) dan kunci status di HITL.

## Konsekuensi
- **Positif:** Setiap tahap bisa diaudit latensinya (`ms`) di UI *Live Agent Trace*, angka pelanggaran tidak dikarang LLM, dan sistem tetap stabil jika API eksternal sibuk.
- **Negatif / Mitigasi:** Menambah jumlah kontrak Pydantic (`schemas.py`), dimitigasi oleh 41 Pytest otomatis yang memvalidasi kontrak ujung-ke-ujung.
