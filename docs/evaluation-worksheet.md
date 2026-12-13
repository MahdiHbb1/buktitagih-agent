# BuktiTagih AI v2 — Evaluation Worksheet & Benchmark Results

**Status:** Reproducible & Verified (`2026-12-13`)  
**Benchmark Script:** [`agent-service/scripts/run_evaluation_benchmark.py`](../agent-service/scripts/run_evaluation_benchmark.py)  
**Test Dataset:** `24` curated `100%`-synthetic Indonesian debt-collection cases (`SYN-01`–`SYN-24`, zero real victim PII)

---

## 1. Benchmark Methodology & Scope Boundaries

Following hackathon mentoring guidance on strict empirical honesty:
1. **Deterministic Backend Pipeline Run (default mode):** Measures the real FastAPI production modules end-to-end (`VisionAnalyzer` JSON schema validation + blurry-capture guardrails, `check_ojk_legality` incl. fuzzy matching, `correlate_case_timeline`, Hybrid TF-IDF + Metadata `retrieve_regulations`, `generate_case_guidance`, `prepare_complaint_plan`, `InvestigationOrchestrator` Gate 1/2 state machine, `redact_text`/`redact_dict` PII masker, and `SandboxEmailDispatcher`) using deterministic JSON replay so every downstream rule, latency, and `0%` PII leakage claim is reproducible offline.
2. **Live Gemini Multimodal / Text Verification (`--live-gemini`):** Uses Google AI Studio `google-genai` (`gemini-3.5-flash-lite` → `gemini-3.6-flash` cascade). Previously verified against the live key on non-cached synthetic input (`THREAT / HIGH 100%` extraction, `uu-ite-pasal-29` `87.83%` Hybrid RAG score, and Co-Pilot JSON revision in `4.51s`). Live LLM recall should also be sampled on `>= 20` diverse noisy/slang inputs whenever `GEMINI_API_KEY` quota permits.

To reproduce offline at any time:
```bash
cd agent-service
python scripts/run_evaluation_benchmark.py
```

To run against live Google Gemini (`GEMINI_API_KEY` required in `agent-service/.env`):
```bash
cd agent-service
python scripts/run_evaluation_benchmark.py --live-gemini
```

---

## 2. Summary Metrics (`deterministic-offline-pipeline`, 24 Cases)

| Metric | Target (PRD v2 / Rubric) | Measured Result | Scope / Notes |
|---|---|---|---|
| **Readable Case Schema & Category Integrity** | `>= 0.90` | **`1.0000` (`21 / 21`)** | 5 classes (`THREAT`, `DATA_EXPOSURE`, `HARASSMENT`, `SPAM`, `NORMAL`); macro recall `1.0000` |
| **Blurry Capture HITL Guardrail (`< 75%` conf.)** | `100%` flagged | **`1.0000` (`24 / 24`)** | `SYN-22`, `SYN-23` (`<=20%` capped to `NORMAL/LOW`); `SYN-24` (`45%` held for human verify) |
| **OJK / Satgas PASTI Legality Routing** | `>= 0.95` | **`1.0000` (`24 / 24`)** | Includes fuzzy typo correction (`"Kredit Pinter"` → `Kredit Pintar` `LEGAL_OJK`) |
| **Hybrid RAG Grounding Coverage (Violations)** | `100%` | **`1.0000` (`19 / 19`)** | Every non-`NORMAL` readable case retrieves `2–8` verified legal chunks |
| **Entity Normalization F1 (Readable Cases)** | `>= 0.90` | **`1.0000`** | Precision `1.0000`, Recall `1.0000`, F1 `1.0000` (`organization`, `phone_number`, `victim`) |
| **Post-HITL PII Leakage (`[DISENSOR]`)** | **`0%`** | **`0.0%` (`0 / 24` leaks)** | Verified across `final_pdf_data`, `execution_receipt.subject/body`, & persisted `draft_package` |
| **Deterministic Pipeline Latency (per case)** | `< 2,000 ms` | **Mean `10.06 ms` / p95 `12.62 ms` / Max `20.52 ms`** | Excludes network LLM RTT; live Gemini + SHA-256 cache hits ~`0 ms` on demo cases |
| **Automated Backend Unit/Integration Suite** | All pass | **`31 / 31` passing** | `cd agent-service && pytest tests/ -v` |
| **Frontend Lint & Production Build** | `0` warnings/errors | **ESLint `0` / Next build pass** | `npm run lint && npm run build` |

---

## 3. Per-Case Breakdown (`SYN-01` – `SYN-24`)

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
| `01` | Desktop Chrome — Demo Ilegal | `[ ]` | `[ ]` | `[ ]` | `[ ]` | `[ ]` |
| `02` | Desktop Chrome — Demo Legal Flooding | `[ ]` | `[ ]` | `[ ]` | `[ ]` | `[ ]` |
| `03` | Mobile `390px` — Demo Ilegal | `[ ]` | `[ ]` | `[ ]` | `[ ]` | `[ ]` |
| `04` | Mobile `390px` — Dark Mode + Co-Pilot | `[ ]` | `[ ]` | `[ ]` | `[ ]` | `[ ]` |
| `05` | Real Synthetic PNG Upload (`--live-gemini`) | `[ ]` | `[ ]` | `[ ]` | `[ ]` | `[ ]` |
| `06` | Gate 2 Rejection (`Tolak / Batalkan`) + Re-exec `409` Check | `[ ]` | `[ ]` | `[ ]` | `[ ]` | `[ ]` |
| `07` | Gate 2 Disabled-until-3-Checkboxes Verification | `[ ]` | `[ ]` | `[ ]` | `[ ]` | `[ ]` |
| `08` | Non-IT Usability Walkthrough (Cold User) | `[ ]` | `[ ]` | `[ ]` | `[ ]` | `[ ]` |
| `09` | Cold-Start / Warm-Up Timing After Server Idle | `[ ]` | `[ ]` | `[ ]` | `[ ]` | `[ ]` |
| `10` | Final Video 1-Take Dry Run (`2:00–2:30`) | `[ ]` | `[ ]` | `[ ]` | `[ ]` | `[ ]` |
