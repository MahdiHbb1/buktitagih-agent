# BuktiTagih AI v2 - Evaluation Worksheet & Benchmark Results

**Status:** Reproducible & Verified (`2026-12-23`, Offline + Live Gemini 24-Case)
**Benchmark Script:** [`agent-service/scripts/run_evaluation_benchmark.py`](../agent-service/scripts/run_evaluation_benchmark.py)
**Raw JSON Reports:** [`benchmark-offline-2026-12-23.json`](benchmark-offline-2026-12-23.json) | [`benchmark-live-gemini-2026-12-23.json`](benchmark-live-gemini-2026-12-23.json)
**Test Dataset:** `24` curated `100%`-synthetic Indonesian debt-collection cases (`SYN-01` sampai `SYN-24`, zero real victim PII)

---

## 1. Benchmark Methodology & Scope Boundaries

Following hackathon mentoring guidance on strict empirical honesty:
1. **Deterministic Backend Pipeline Run (default mode):** Measures the real FastAPI production modules end-to-end (`VisionAnalyzer` JSON schema validation + blurry-capture guardrails, `check_ojk_legality` incl. fuzzy matching, `correlate_case_timeline`, Hybrid TF-IDF + Metadata `retrieve_regulations` over 16 chunks including `POJK 40/2024` & `KUHP Nasional UU 1/2023`, `generate_case_guidance`, `prepare_complaint_plan`, `InvestigationOrchestrator` Gate 1/2 state machine, `redact_text`/`redact_dict` PII masker, and `SandboxEmailDispatcher`) using deterministic JSON replay so every downstream rule, latency, and `0%` PII leakage claim is reproducible offline.
2. **Live Google Gemini 24-Case Evaluation (`--live-gemini --skip-guidance-llm --delay-seconds 2.5`):** Measures live `google-genai` extraction across all 24 synthetic cases (`gemini-3.5-flash-lite` primary, `gemini-3.6-flash` fallback, `gemini-3.5-flash,gemini-3.8-flash` cascade) paired with deterministic grounded guidance (`guidance_llm_enabled: false`) to stay cleanly within free-tier RPM limits.

To reproduce offline at any time:
```bash
cd agent-service
python scripts/run_evaluation_benchmark.py --json-out ..\docs\benchmark-offline-2026-12-23.json
```

To run against live Google Gemini (`GEMINI_API_KEY` required in `agent-service/.env`):
```bash
cd agent-service
python -u scripts/run_evaluation_benchmark.py --live-gemini --skip-guidance-llm --delay-seconds 2.5 --json-out ..\docs\benchmark-live-gemini-2026-12-23.json
```

---

## 2A. Summary Metrics (`deterministic-offline-pipeline`, 24 Cases, `2026-12-23`)

| Metric | Target (PRD v2 / Rubric) | Measured Result | Scope / Notes |
|---|---|---|---|
| **Readable Case Schema & Category Integrity** | `>= 0.90` | **`1.0000` (`21 / 21`)** | 5 classes (`THREAT`, `DATA_EXPOSURE`, `HARASSMENT`, `SPAM`, `NORMAL`); macro recall `1.0000` |
| **Blurry Capture HITL Guardrail (`< 75%` conf.)** | `100%` flagged | **`1.0000` (`24 / 24`)** | `SYN-22`, `SYN-23` (`<=20%` capped to `NORMAL/LOW`); `SYN-24` (`45%` held for human verify) |
| **OJK / Satgas PASTI Legality Routing** | `>= 0.95` | **`1.0000` (`24 / 24`)** | Includes fuzzy typo correction (`"Kredit Pinter"` -> `Kredit Pintar` `LEGAL_OJK`) |
| **Hybrid RAG Grounding Coverage (Violations)** | `100%` | **`1.0000` (`19 / 19`)** | Every non-`NORMAL` readable case retrieves `2-8` verified legal chunks (`POJK 22/2023`, `POJK 40/2024`, `UU PDP`, `UU ITE`, `UU P2SK`, `KUHP Nasional UU 1/2023`) |
| **Entity Normalization F1 (Readable Cases)** | `>= 0.90` | **`1.0000`** | Precision `1.0000`, Recall `1.0000`, F1 `1.0000` (`organization`, `phone_number`, `victim`) |
| **Post-HITL PII Leakage (`[DISENSOR]`)** | **`0%`** | **`0.0%` (`0 / 24` leaks)** | Verified across `final_pdf_data`, `execution_receipt.subject/body`, & persisted `draft_package` |
| **Deterministic Pipeline Latency (per case)** | `< 2,000 ms` | **Mean `10.88 ms` / p95 `14.66 ms` / Max `21.43 ms`** | Excludes network LLM RTT; SHA-256 cache hits ~`0 ms` on demo cases |
| **Automated Backend Unit/Integration Suite** | All pass | **`49 / 49` passing** | `cd agent-service && python -m pytest tests/ -v` |
| **Frontend Lint & Typecheck** | `0` warnings/errors | **ESLint `0` / `tsc --noEmit` `0`** | `npm run lint && npx tsc --noEmit` |

---

## 2B. Live Google Gemini 24-Case Evaluation (`--live-gemini`, `2026-12-23`)

Model cascade configured: `gemini-3.5-flash-lite` (primary), `gemini-3.6-flash` (fallback), `gemini-3.5-flash,gemini-3.8-flash` (cascade).

| Metric | Target | Live Measured Result | Honest Scope / Error Notes |
|---|---|---|---|
| **Direct Live Completion Rate** | `>= 0.75` | **`95.83%` (`23 / 24`)** | Only `1` fallback case (`SYN-09`, failed safely to `status=error`, `conf=0`, `HITL=True`) |
| **Readable Classification Accuracy** | `>= 0.80` | **`85.71%` (`18 / 21`)** | Macro recall **`0.8700`** (`THREAT 1.00`, `NORMAL 1.00`, `HARASSMENT 0.80`, `DATA_EXPOSURE 0.80`, `SPAM 0.75`) |
| **Blurry Capture HITL Guardrail (`< 75%`)** | `100%` actual blurry flagged | **`95.83%` (`23 / 24`)** | **`3 / 3` (`100%`)** actual blurry cases (`SYN-22`, `SYN-23`, `SYN-24`) capped `<= 20%` & flagged HITL; `1` conservative extra flag on `SYN-09` fallback |
| **OJK / Satgas PASTI Legality Routing** | `>= 0.95` | **`100.00%` (`24 / 24`)** | Fuzzy typo `"Kredit Pinter"` routed correctly to `LEGAL_OJK` |
| **Hybrid RAG Grounding Coverage (Violations)** | `>= 0.90` | **`94.74%` (`18 / 19`)** | `SYN-09` excluded automatic chunks because its fallback held it as `NORMAL / conf=0` |
| **Entity Extraction (Readable Cases)** | `>= 0.90` F1 | **F1 `0.9500`** | Precision **`1.0000`**, Recall **`0.9048`** |
| **Post-HITL PII Leakage (`[DISENSOR]`)** | **`0%`** | **`0.0%` (`0 / 24` leaks)** | Zero leaks even on fallback case `SYN-09` |
| **End-to-End Live Latency (per case)** | `< 15,000 ms` | **Mean `4,262.33 ms` / p95 `9,647.84 ms` / Max `12,888.35 ms`** | Includes live Gemini network RTT + deterministic downstream pipeline |

**Transparent Error Analysis (3 Readable Mismatches in Live Run):**
- **`SYN-09` (`expected: DATA_EXPOSURE`, `predicted: NORMAL`, `conf=0`, `used_fallback=True`):** Transient upstream error exhausted extraction fallback; system failed closed by setting `needs_human_verification=True` and keeping PII leakage at `0%`.
- **`SYN-14` (`expected: HARASSMENT`, `predicted: DATA_EXPOSURE`, `conf=95`):** *"Pesan berantai berisi makian dikirim ke grup alumni kampus."* Legally ambiguous boundary because broadcasting debt abuse to a group exposes personal debt status (`UU PDP` / `UU ITE Pasal 27A`) and still retrieved `7` grounded legal chunks.
- **`SYN-18` (`expected: SPAM`, `predicted: HARASSMENT`, `conf=95`):** *"Panggilan telepon terus masuk di luar jam kerja pada pukul 22:10 WIB."* Retrieved `7` grounded legal chunks (covering `POJK 22/2023 Pasal 62(2)e` jam penagihan) with zero downstream routing impact.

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
