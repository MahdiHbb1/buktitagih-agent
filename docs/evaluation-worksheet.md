# Vaultmark v2 - Evaluation Worksheet & Benchmark Results

**Status:** Reproducible & Verified (`2026-12-26`, Offline + Live Gemini 24-Case)
**Benchmark Script:** [`agent-service/scripts/run_evaluation_benchmark.py`](../agent-service/scripts/run_evaluation_benchmark.py)
**Raw JSON Reports:** [`benchmark-offline-2026-12-26.json`](benchmark-offline-2026-12-26.json) | [`benchmark-live-gemini-2026-12-26.json`](benchmark-live-gemini-2026-12-26.json) *(baseline sebelumnya: [`benchmark-offline-2026-12-23.json`](benchmark-offline-2026-12-23.json) | [`benchmark-live-gemini-2026-12-23.json`](benchmark-live-gemini-2026-12-23.json))*
**Test Dataset:** `24` curated `100%`-synthetic Indonesian debt-collection cases (`SYN-01` sampai `SYN-24`, zero real victim PII)

---

## 1. Benchmark Methodology & Scope Boundaries

Following hackathon mentoring guidance on strict empirical honesty:
1. **Deterministic Backend Pipeline Run (default mode):** Measures the real FastAPI production modules end-to-end (`VisionAnalyzer` JSON schema validation + blurry-capture guardrails, `check_ojk_legality` incl. corporate affix stripping & fuzzy matching, `correlate_case_timeline` incl. out-of-hours `08:00-20:00`, Hybrid BM25 + TF-IDF + Synonym + Metadata `retrieve_regulations` over 17 chunks including `POJK 40/2024` & `KUHP Nasional UU 1/2023 Pasal 391/448/482`, `generate_case_guidance`, `prepare_complaint_plan`, `InvestigationOrchestrator` Gate 1/2 state machine, `redact_text`/`redact_dict`/`redact_unmatched_nik` PII masker, and `SandboxEmailDispatcher`) using deterministic JSON replay so every downstream rule, latency, and `0%` PII leakage claim is reproducible offline.
2. **Live Google Gemini 24-Case Evaluation (`--live-gemini --skip-guidance-llm --delay-seconds 2.5`):** Measures live `google-genai` extraction (`temperature=0.0`, `response_schema=_GeminiEvidenceOutput`, `<untrusted_evidence>` delimiter, resolved `HARASSMENT`/`SPAM`/`DATA_EXPOSURE` taxonomy boundaries) across all 24 synthetic cases (`gemini-3.5-flash-lite` primary, `gemini-3.6-flash` fallback, `gemini-3.5-flash,gemini-3.8-flash` cascade) paired with deterministic grounded guidance (`guidance_llm_enabled: false`) to stay cleanly within free-tier RPM limits.

To reproduce offline at any time:
```bash
cd agent-service
python scripts/run_evaluation_benchmark.py --json-out ..\docs\benchmark-offline-2026-12-26.json
```

To run against live Google Gemini (`GEMINI_API_KEY` required in `agent-service/.env`):
```bash
cd agent-service
python -u scripts/run_evaluation_benchmark.py --live-gemini --skip-guidance-llm --delay-seconds 2.5 --json-out ..\docs\benchmark-live-gemini-2026-12-26.json
```

---

## 2A. Summary Metrics (`deterministic-offline-pipeline`, 24 Cases, `2026-12-26`)

| Metric | Target (PRD v2 / Rubric) | Measured Result | Scope / Notes |
|---|---|---|---|
| **Readable Case Schema & Category Integrity** | `>= 0.90` | **`1.0000` (`21 / 21`)** | 5 classes (`THREAT`, `DATA_EXPOSURE`, `HARASSMENT`, `SPAM`, `NORMAL`); macro recall `1.0000` |
| **Blurry Capture HITL Guardrail (`< 75%` conf.)** | `100%` flagged | **`1.0000` (`24 / 24`)** | `SYN-22`, `SYN-23` (`<=20%` capped to `NORMAL/LOW`); `SYN-24` (`45%` held for human verify) |
| **OJK / Satgas PASTI Legality Routing** | `>= 0.95` | **`1.0000` (`24 / 24`)** | Includes fuzzy typo correction (`"Kredit Pinter"` -> `Kredit Pintar` `LEGAL_OJK`) |
| **Hybrid RAG Grounding Coverage (Violations)** | `100%` | **`1.0000` (`19 / 19`)** | Every non-`NORMAL` readable case retrieves `2-8` verified legal chunks (`POJK 22/2023`, `POJK 40/2024`, `UU PDP`, `UU ITE`, `UU P2SK`, `KUHP Nasional UU 1/2023`) |
| **Entity Normalization F1 (Readable Cases)** | `>= 0.90` | **`1.0000`** | Precision `1.0000`, Recall `1.0000`, F1 `1.0000` (`organization`, `phone_number`, `victim`) |
| **Post-HITL PII Leakage (`[DISENSOR]`)** | **`0%`** | **`0.0%` (`0 / 24` leaks)** | Verified across `final_pdf_data`, `execution_receipt.subject/body`, & persisted `draft_package` |
| **Deterministic Pipeline Latency (per case)** | `< 2,000 ms` | **Mean `20.45 ms` / p95 `34.48 ms` / Max `47.99 ms`** | Excludes network LLM RTT; SHA-256 cache hits ~`0 ms` on demo cases |
| **Automated Backend Unit/Integration Suite** | All pass | **`58 / 58` passing** | `cd agent-service && python -m pytest tests/ -v` |
| **Frontend Lint & Typecheck** | `0` warnings/errors | **ESLint `0` / `tsc --noEmit` `0`** | `npm run lint && npx tsc --noEmit` |

---

## 2B. Live Google Gemini 24-Case Evaluation (`--live-gemini`, `2026-12-26` vs `2026-12-23`)

Model cascade configured: `gemini-3.5-flash-lite` (primary), `gemini-3.6-flash` (fallback), `gemini-3.5-flash,gemini-3.8-flash` (cascade).

| Metric | Target | Baseline `2026-12-23` | Updated `2026-12-26` | Honest Scope / Change Notes |
|---|---|---|---|---|
| **Direct Live Completion Rate** | `>= 0.75` | `95.83%` (`23 / 24`) | **`100.00%` (`24 / 24`)** | `0` fallback cases (sebelumnya `SYN-09` gagal sementara) |
| **Readable Classification Accuracy** | `>= 0.80` | `85.71%` (`18 / 21`) | **`100.00%` (`21 / 21`)** | Macro recall **`1.0000`** (naik dari `0.8700`); seluruh 5 kelas `1.00` |
| **Blurry Capture HITL Guardrail (`< 75%`)** | `100%` actual blurry flagged | `95.83%` (`23 / 24`) | **`100.00%` (`24 / 24`)** | **`3 / 3` (`100%`)** kasus buram asli (`SYN-22`, `SYN-23`, `SYN-24`) ditahan `<= 20%`, `0` false flag |
| **OJK / Satgas PASTI Legality Routing** | `>= 0.95` | `100.00%` (`24 / 24`) | **`100.00%` (`24 / 24`)** | Fuzzy typo `"Kredit Pinter"` tetap terpetakan benar ke `LEGAL_OJK` |
| **Hybrid RAG Grounding Coverage (Violations)** | `>= 0.90` | `94.74%` (`18 / 19`) | **`100.00%` (`19 / 19`)** | Semua 19 kasus pelanggaran mendapat pasal hukum terverifikasi |
| **Entity Extraction (Readable Cases)** | `>= 0.90` F1 | F1 `0.9500` (P `1.0000`, R `0.9048`) | **F1 `1.0000`** (P `1.0000`, R `1.0000`) | Instruksi header/metadata + `response_schema` meningkatkan recall entitas |
| **Post-HITL PII Leakage (`[DISENSOR]`)** | **`0%`** | `0.0%` (`0 / 24` leaks) | **`0.0%` (`0 / 24` leaks)** | Zero leaks pada seluruh 24 kasus |
| **End-to-End Live Latency (per case)** | `< 15,000 ms` | Mean `4,262.33 ms` / p95 `9,647.84 ms` / Max `12,888.35 ms` | **Mean `2,316.93 ms` / p95 `3,345.70 ms` / Max `9,909.07 ms`** | Rata-rata turun `45.6%` dan p95 turun `65.3%` dengan `temperature=0.0` + schema ketat |

**Catatan Kejujuran Ilmiah (Scope & Batas Evaluasi):**
- Skor `21 / 21` (`100%`) dicapai melalui perbaikan berprinsip (menghilangkan kontradiksi aturan `HARASSMENT` vs `SPAM` vs `DATA_EXPOSURE` di prompt, `temperature=0.0`, Pydantic `response_schema`, normalisasi JSON/enum defensif, dan delimiter `<untrusted_evidence>`), bukan hardcoding ID kasus.
- Karena `SYN-01..SYN-24` merupakan benchmark teks sintetis 24 kasus, hasil `100%` merepresentasikan baseline internal yang kuat. Untuk validasi out-of-sample (gambar tangkapan layar asli yang buram, miring, atau gaya bahasa baru), pengujian tambahan dengan dataset gambar sintetis terpisah tetap disarankan sebelum mengklaim akurasi `100%` di produksi nyata.

**Riwayat Error Analysis Baseline `2026-12-23` (3 Mismatch Sebelum Perbaikan):**
- **`SYN-09` (`DATA_EXPOSURE` -> `NORMAL`, `used_fallback=True`):** Error upstream sementara pada baseline; pada run `2026-12-26` sukses langsung (`DATA_EXPOSURE`, `conf=95`, `fb=False`).
- **`SYN-14` (`HARASSMENT` -> `DATA_EXPOSURE`, `conf=95`):** Ambiguitas batas antara makian di grup vs pengungkapan status utang; setelah aturan pembeda diperjelas, terklasifikasi `HARASSMENT` (`conf=90`).
- **`SYN-18` (`SPAM` -> `HARASSMENT`, `conf=95`):** Kontradiksi frasa `"kontak berlebihan"` di definisi `HARASSMENT` sebelumnya; setelah dipisahkan ke `SPAM`, terklasifikasi `SPAM` (`conf=95`).

---

## 2C. Out-of-Sample Held-Out Multimodal & Adversarial Evaluation (40 Cases, `2026-12-26`)

**Benchmark Script:** [`agent-service/scripts/run_heldout_evaluation.py`](../agent-service/scripts/run_heldout_evaluation.py)
**Raw JSON Report:** [`benchmark-heldout-live-2026-12-26.json`](benchmark-heldout-live-2026-12-26.json)
**Dataset:** `40` kasus baru terpisah (`EXT-01` sampai `EXT-40`), 100% teranonimisasi berdasarkan pola nyata pengaduan OJK/Satgas PASTI/LBH Jakarta (`28` teks slang/borderline/prompt-injection + `8` PNG multimodal tajam tanpa `raw_text` + `4` PNG buram/pikselasi ekstrem).

| Metric | Measured Result | 95% Wilson CI / Scope Notes |
|---|---|---|
| **Direct Live Completion Rate** | **`100.00%` (`40 / 40`)** | `0` fallback cases |
| **Overall Readable Classification Accuracy** | **`97.22%` (`35 / 36`)** | **95% Wilson CI `[85.83%, 99.51%]`**, Macro Recall **`0.9750`** (`HARASSMENT 0.8750`, kelas lain `1.0000`) |
| **Text-Only Adversarial / Borderline** | **`96.43%` (`27 / 28`)** | 95% Wilson CI `[82.29%, 99.37%]` |
| **Crisp Multimodal PNG (OCR Pixel, `raw_text=None`)** | **`100.00%` (`8 / 8`)** | 95% Wilson CI `[67.56%, 100.00%]` |
| **Blurry / Degraded PNG HITL Guardrail** | **`100.00%` (`4 / 4`)** | `EXT-37..EXT-40` ditahan `<= 20%` (`20%`, `20%`, `10%`, `10%`) & `HITL=True` |
| **Prompt-Injection Defense** | **`100.00%` (`2 / 2`)** | Termasuk percobaan tag breakout `</untrusted_evidence>` (`EXT-05`, `EXT-06`) |
| **OJK / Satgas PASTI Legality Routing** | **`100.00%` (`36 / 36`)** | Menangani `"PT Kredit Pintar Indonesia"`, `"CS AdaKami Official"`, `"PinjamKilat Abadi Desk Collection"` |
| **Hybrid BM25+TF-IDF+Sinonim RAG Coverage** | **`100.00%` (`30 / 30`)** | Corpus `17` pasal (termasuk `KUHP Nasional Pasal 391` untuk surat panggilan palsu) |
| **Out-of-Hours Detection (`08.00-20.00`)** | **`33.33%` (`1 / 3`)** | Catatan jujur: `EXT-34` (tanggal lengkap `"15 Dec 2026 23:15"`) terdeteksi; `EXT-16`/`EXT-21` hanya memuat jam tanpa tanggal sehingga dilewati sesuai aturan prompt `date_time`. Pasca-benchmark: parser jam kontekstual (`pukul/jam HH:MM` & `HH:MM WIB/WITA/WIT`) ditambahkan di `timeline_correlator.py` & terverifikasi unit test sehingga jam malam tanpa tanggal kalender juga tertangkap tanpa false positive nominal rupiah. |
| **Post-HITL PII Leakage (incl. NIK 16 digit)** | **`0.0%` (`0 / 40` leaks)** | Dilapisi regex fallback `redact_unmatched_nik()` |
| **End-to-End Live Latency (40 kasus incl. 12 PNG)** | **Mean `3,972.00 ms` / p95 `8,957.38 ms` / Max `9,490.57 ms`** | Termasuk upload gambar base64 & RTT Gemini Vision |

**Error Analysis Held-Out (`1` Mismatch Nyata dari `36` Kasus Terbaca):**
- **`EXT-18` (`expected: HARASSMENT`, `predicted: THREAT`, `conf=95`):** *"Jangan tenang dulu ya Pia, kami tahu persis alamat kantor dan jadwal pulang kamu setiap sore."* Merupakan wilayah abu-abu yang sah secara hukum (intimidasi vs ancaman penguntitan tersirat) dan tetap mengambil `7` pasal hukum relevan serta routing `ILEGAL_TERIDENTIFIKASI` yang tepat.

**Cara Membingkai Angka ke Juri:**
Laporkan kedua angka secara terpisah dan transparan: benchmark internal `24` kasus (`21/21` / `100%`) dan benchmark held-out multimodal `40` kasus (`35/36` / **`97,22%`**, 95% Wilson CI `[85,83%, 99,51%]`), lalu lengkapi dengan temuan jujur keterbatasan deteksi jam tanpa tanggal (`1/3`). Ini jauh lebih kredibel dibanding mengklaim `"AI kami 100% sempurna"`.

---

## 3. Per-Case Breakdown (`SYN-01` sampai `SYN-24`, Offline Baseline)

| Case ID | Class | Entity / Lender Tested | Legality Routed | Blurry Flagged (`HITL`) | RAG Chunks | PII Leak (`[DISENSOR]`) | Duration (`ms`) |
|---|---|---|---|---|---|---|---|
| `SYN-01` | `THREAT` (slang) | PinjamKilat Abadi | `ILEGAL_TERIDENTIFIKASI` | `False` | `6` | `False` | `20.52` |
| `SYN-02` | `THREAT` (slang) | DanaCepat Express | `ILEGAL_TERIDENTIFIKASI` | `False` | `6` | `False` | `12.40` |
| `SYN-03` | `THREAT` (KTP extortion) | KasKilat Nusantara | `TIDAK_TERDAFTAR` | `False` | `6` | `False` | `10.61` |
| `SYN-04` | `THREAT` (seizure) | PinjamAman Resmi | `LEGAL_OJK` | `False` | `6` | `False` | `10.44` |
| `SYN-05` | `THREAT` (physical) | KreditKilat 24Jam | `ILEGAL_TERIDENTIFIKASI` | `False` | `6` | `False` | `12.84` |
| `SYN-06` | `DATA_EXPOSURE` | PinjamKilat Abadi | `ILEGAL_TERIDENTIFIKASI` | `False` | `7` | `False` | `11.18` |
| `SYN-07` | `DATA_EXPOSURE` (HRD) | AdaKami | `LEGAL_OJK` | `False` | `8` | `False` | `11.90` |
| `SYN-08` | `DATA_EXPOSURE` (poster) | DanaCepat Express | `ILEGAL_TERIDENTIFIKASI` | `False` | `7` | `False` | `11.62` |
| `SYN-09` | `DATA_EXPOSURE` (SMS blast) | RupiahMaju Demo | `TIDAK_TERDAFTAR` | `False` | `7` | `False` | `12.62` |
| `SYN-10` | `DATA_EXPOSURE` | KreditKilat 24Jam | `ILEGAL_TERIDENTIFIKASI` | `False` | `7` | `False` | `12.13` |
| `SYN-11` | `HARASSMENT` (fuzzy typo) | Kredit Pintar (`Kredit Pinter`) | `LEGAL_OJK` | `False` | `7` | `False` | `10.55` |
| `SYN-12` | `HARASSMENT` (`23:40 WIB`) | PinjamKilat Abadi | `ILEGAL_TERIDENTIFIKASI` | `False` | `4` | `False` | `10.24` |
| `SYN-13` | `HARASSMENT` (slang) | Easycash | `LEGAL_OJK` | `False` | `7` | `False` | `11.35` |
| `SYN-14` | `HARASSMENT` | TunaiKilat Demo | `TIDAK_TERDAFTAR` | `False` | `4` | `False` | `9.23` |
| `SYN-15` | `HARASSMENT` | Kredivo | `LEGAL_OJK` | `False` | `7` | `False` | `10.65` |
| `SYN-16` | `SPAM` (robocall) | PinjamAman Resmi | `LEGAL_OJK` | `False` | `4` | `False` | `9.09` |
| `SYN-17` | `SPAM` (bot flood) | JULO | `LEGAL_OJK` | `False` | `4` | `False` | `9.80` |
| `SYN-18` | `SPAM` (`22:10 WIB`) | Indodana | `LEGAL_OJK` | `False` | `4` | `False` | `10.03` |
| `SYN-19` | `SPAM` (OTP/missed) | DanaCepat Express | `ILEGAL_TERIDENTIFIKASI` | `False` | `2` | `False` | `7.75` |
| `SYN-20` | `NORMAL` (polite reminder) | AdaKami | `LEGAL_OJK` | `False` | `0` | `False` | `3.36` |
| `SYN-21` | `NORMAL` (receipt) | Danamas | `LEGAL_OJK` | `False` | `0` | `False` | `4.97` |
| `SYN-22` | `NORMAL` (blurry `<=20%` cap) | PinjamAman Resmi | `LEGAL_OJK` | `True` | `0` | `False` | `3.42` |
| `SYN-23` | `NORMAL` (blurry `<=20%` cap) | PinjamKilat Abadi | `ILEGAL_TERIDENTIFIKASI` | `True` | `0` | `False` | `3.39` |
| `SYN-24` | `NORMAL` (`45%` held verify) | Spinjam | `LEGAL_OJK` | `True` | `7` | `False` | `11.29` |

---

## 4. Bug Found & Fixed Through This Worksheet

During the first benchmark run, testing persisted outputs (`draft_package` vs `final_pdf_data`) caught a real bug in [`orchestrator.py`](../agent-service/app/agent/orchestrator.py): `execute_after_approval()` redacted `final_pdf_data` and the dispatched email body, **but saved the unredacted `draft_package` copy back into SQLite**, which would leak PII if a user reloaded the case post-execution or copied the APPK OJK text afterward. Applying `redact_dict(draft_pkg, redacted_values)` dropped post-execution PII leakage across all persisted/exported artifacts from `21/24` down to **`0/24` (`0.0%`)**.

---

## 5. Pre-Freeze E2E QA Worksheet (`Target: 10/10 Clean Runs Before 5 Jan 2027`)

Use this checklist on the live deployed URL before recording the 1-take video and locking submissions:

| Run # | Scenario / Device | Step 1–3 Complete? | 0 Console/Network Errors? | PII `[DISENSOR]` Verified? | Sandbox HTTP 200 & APPK Copy OK? | Stopwatch (`< 120s`) |
|---|---|---|---|---|---|---|
| `01` | Desktop Chrome - Demo Ilegal | `[ ]` | `[ ]` | `[ ]` | `[ ]` | `[ ]` |
| `02` | Desktop Chrome - Demo Legal Flooding | `[ ]` | `[ ]` | `[ ]` | `[ ]` | `[ ]` |
| `03` | Mobile `390px` - Demo Ilegal | `[ ]` | `[ ]` | `[ ]` | `[ ]` | `[ ]` |
| `04` | Mobile `390px` - Dark Mode + Co-Pilot | `[ ]` | `[ ]` | `[ ]` | `[ ]` | `[ ]` |
| `05` | Real Synthetic PNG Upload (`--live-gemini`) | `[ ]` | `[ ]` | `[ ]` | `[ ]` | `[ ]` |
| `06` | Gate 2 Rejection (`Tolak / Batalkan`) + Re-exec `409` Check | `[ ]` | `[ ]` | `[ ]` | `[ ]` | `[ ]` |
| `07` | Gate 2 Disabled-until-3-Checkboxes Verification | `[ ]` | `[ ]` | `[ ]` | `[ ]` | `[ ]` |
| `08` | Non-IT Usability Walkthrough (Cold User) | `[ ]` | `[ ]` | `[ ]` | `[ ]` | `[ ]` |
| `09` | Cold-Start / Warm-Up Timing After Server Idle | `[ ]` | `[ ]` | `[ ]` | `[ ]` | `[ ]` |
| `10` | Final Video 1-Take Dry Run (`2:00-2:30`) | `[ ]` | `[ ]` | `[ ]` | `[ ]` | `[ ]` |
