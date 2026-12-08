# BuktiTagih AI v2 (Agentic + HITL) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Upgrade BuktiTagih AI from a single-shot Langflow classifier into a deployed, case-based Agentic AI web application with 5 autonomous tools (Python FastAPI + Google ADK / Gemini API), Case Co-Pilot, and mandatory 2-gate Human-in-the-Loop (HITL) approval before PDF finalization and complaint email dispatch for Tech League GDGoC IPB.

**Architecture:** Option A — a Next.js 15 web application (`app/`) backed by database persistence (`backend/` Laravel + MySQL/PostgreSQL or Supabase) communicating via 3 versioned JSON/SSE endpoints with an isolated Python FastAPI Agent Service (`agent-service/`) running Google ADK + Gemini API (`google-genai`). Evidence uploads remain anonymous via Case Session Token with SHA-256 hashing; all external actions (final PDF export & email dispatch) are hard-gated by an explicit HITL state machine (`INVESTIGATING → AWAITING_VERIFICATION → AWAITING_APPROVAL → EXECUTED`).

**Tech Stack:** Python 3.12, FastAPI, Uvicorn, `google-genai`, `google-adk`, Pydantic v2, `pytest`, Next.js 15, React 19, TypeScript 5, Laravel (existing API + DomPDF) / MySQL or PostgreSQL, Resend/SMTP (sandbox dispatch).

**Spec:** [2026-11-30-buktitagih-v2-agentic-design.md](../specs/2026-11-30-buktitagih-v2-agentic-design.md)

## Global Constraints
- Zero IBM Bob / IBM Granite branding in UI, docs, prompts, or API responses; assistant is named **Case Co-Pilot** powered by **Google ADK + Gemini API**.
- **Guidebook Compliance (Tech League GDGoC IPB — 27-page official guidebook):**
  - All 4 technical agent criteria MUST be demonstrably implemented and visible in Live Agent Trace & 1-take video: (1) Beyond Text Generation, (2) Tool Calling / Action Execution (DB query + file R/W + external email/webhook API), (3) **Reasoning & Task Decomposition** (explicit adaptive sub-task planning & branching for Legal OJK vs Illegal Satgas PASTI and blurry evidence), and (4) Mandatory **Human-in-the-Loop (HITL)** approval gates before permanent execution.
  - **100% synthetic/fictional data ONLY** across all demo cases, screenshots, video, proposal, poster, and public GitHub repo (zero real personal data).
  - **Zero login wall**: public deployed URL must open directly to interactive onboarding + **2 One-Click Synthetic Demo Scenarios** (Scenario A: Illegal Pinjol Threat/Data Exposure → Satgas PASTI; Scenario B: Legal OJK Pinjol >3x/day Flooding → APPK OJK & AFPI).
  - **Code Freeze on 6 Jan 2027 23:59 WIB**: production-grade quality, stability, error handling, and browser QA (0 broken images/SVGs, 0 console errors) MUST finish before Preliminary submission.
  - **Mandatory Written Declarations**: Proposal & Originality Letter MUST explicitly declare reused v1 modules vs new v2 Agentic+HITL modules built during 7 Dec 2026–6 Jan 2027, plus all AI coding tools and open-source library licenses.
- Preserve v1 validated classification prompt rules (Recall 20/20 on `tests/evidence_cases/cases.json`, F1 entity ≥ 0.90) — never regress existing category/entity rules.
- Confidence scale is integer/decimal `0–100` everywhere (`decimal(5,2)` in DB, never `decimal(5,4)`).
- Every file uploaded gets a `SHA-256` hash; identical `SHA-256` evidence must hit OCR cache instead of consuming Gemini quota twice.
- External actions (final PDF with approval stamp, email/webhook dispatch) MUST reject execution unless `approval_decision == "APPROVED"` and an `approval_log` record is written.
- Demo safety: email dispatch sends ONLY to user-supplied or demo/sandbox recipient addresses, never hardcoded production OJK/Polri addresses.
- Privacy: never commit real victim screenshots or API keys (`.env` stays gitignored).

## Review Focus
1. **Blurry/unreadable screenshot or low confidence (< 75):** Agent must NOT hallucinate entities, must return `NORMAL`/`LOW` with `confidence <= 20` if unreadable, and must flag the item for mandatory manual check in HITL Gate 1.
2. **Cross-evidence flooding (> 3 messages in 1 calendar day across multiple screenshots):** Even if individual messages are `NORMAL`, `correlate_case_timeline` must detect > 3 contacts on the same date and attach `POJK No. 22 Tahun 2023 Pasal 62 ayat (2) huruf d`.
3. **Gemini 429 rate-limit / quota exhaustion during live demo:** Agent service must gracefully retry with exponential backoff, switch to configured fallback model/key, or serve deterministic cached demo analysis for sample SHA-256 hashes without returning raw 500 stack traces.
4. **PII leakage when user enables redaction:** Every entity marked `is_pii_redacted=True` (victim phone, address, KTP/NIK, family contacts) must be replaced with `[DISENSOR]` in BOTH the final PDF and outgoing email body before dispatch.
5. **Bypass attempt on `/agent/cases/{case_id}/execute`:** Calling execute while case status is `INVESTIGATING` or without `decision == "APPROVED"` must fail closed with HTTP `409 Conflict` and zero side effects.

---

## File Structure

### Track A — AI / RAG / Agent Service (Owner: User — AI/RAG Engineer)
- `agent-service/pyproject.toml` — Python dependencies (`fastapi`, `uvicorn`, `google-genai`, `google-adk`, `pydantic`, `httpx`, `pytest`).
- `agent-service/app/main.py` — FastAPI app exposing `/health`, `/agent/cases/{case_id}/investigate` (SSE), `/agent/cases/{case_id}/copilot`, `/agent/cases/{case_id}/execute`.
- `agent-service/app/schemas.py` — Shared Pydantic contracts (`EvidenceInput`, `EntityItem`, `EvidenceAnalysis`, `LegalityResult`, `TimelineFinding`, `RegulationChunk`, `DraftPackage`, `HitlApprovalPayload`, `AuditRecord`).
- `agent-service/app/prompts/evidence_analyzer.py` — Migrated & preserved v1 BuktiTagih system prompt + Case Co-Pilot system prompt.
- `agent-service/app/data/ojk_fintech_registry.json` — Verified snapshot of OJK-licensed P2P lenders + Satgas PASTI illegal pinjol list (with `updated_at` metadata).
- `agent-service/app/data/regulations_corpus.json` — Structured legal chunks (POJK 22/2023, UU PDP 27/2022, UU ITE 1/2024, KUHP 335, AFPI Code of Conduct) for grounded RAG retrieval.
- `agent-service/app/tools/vision_analyzer.py` — Tool 1: `analyze_evidence_vision` (Gemini Vision + SHA-256 cache + 429 retry/fallback).
- `agent-service/app/tools/ojk_legality.py` — Tool 2: `check_ojk_legality` (fuzzy + exact match against registry).
- `agent-service/app/tools/timeline_correlator.py` — Tool 3: `correlate_case_timeline` (chronological merge + >3x/day flooding detector).
- `agent-service/app/tools/regulation_rag.py` — Tool 4: `retrieve_regulations` (grounded BM25/keyword+tag RAG lookup returning verbatim citations).
- `agent-service/app/tools/complaint_planner.py` — Tool 5: `prepare_complaint_plan` + Layer 3 draft generator (PDF summary JSON, official email draft, POJK cease-and-desist reply draft, PII candidate tagger).
- `agent-service/app/agent/orchestrator.py` — Google ADK / Gemini function-calling runner emitting structured SSE trace events + HITL state machine guard.
- `agent-service/app/agent/copilot.py` — Case Co-Pilot runner with `update_complaint_draft` tool returning revised drafts back to `AWAITING_APPROVAL`.
- `agent-service/app/services/redactor.py` — Deterministic PII redaction engine (`[DISENSOR]`) applied to drafts before final execution.
- `agent-service/app/services/email_dispatcher.py` — Sandbox/Resend/SMTP email sender (strictly recipient-allowlisted for demo safety).
- `agent-service/tests/` — Unit, regression, and contract tests covering all 5 tools, HITL guard, PII redaction, and v1 `cases.json` parity.

### Track B — Web Frontend, DB & PDF (Owner: Teammate — Web Engineer)
- `backend/database/migrations/2026_12_04_000001_create_v2_agentic_tables.php` — Adds `cases`, `agent_runs`, `approval_logs`, links `evidence.case_id`, fixes `extracted_entity.confidence` to `decimal(5,2)` + `is_pii_redacted` + `verified_by_human`.
- `backend/app/Http/Controllers/CaseController.php` — Batch upload (3–10 files, SHA-256, anonymous `session_token`), proxy/stream to `agent-service`, HITL approval persistence, multi-evidence PDF generation.
- `backend/resources/views/reports/case_report.blade.php` — Multi-evidence formal PDF template (timeline, OJK legality badge, verified/redacted entities, SHA-256 manifest, HITL Approval Audit Trail stamp).
- `app/page.tsx` — Upgraded Layer 1 Onboarding: multi-file dropzone (3–10 files), PII preference toggle, optional recipient email, and **1-Click Sample Demo Case** button.
- `app/cases/[caseId]/page.tsx` — Unified Case Workspace: **Live Agent Execution Trace** (SSE), **Timeline & Editable Entity Table (HITL Gate 1)**, **3-Tab Draft Preview & Approval Center (HITL Gate 2)**, and **Case Co-Pilot Drawer** (replacing legacy `app/bob/page.tsx`).

---

### Task 1: Scaffold `agent-service/` & Shared Data Contracts (Week 1 — AI Engineer)

**Files:**
- Create: `agent-service/pyproject.toml`
- Create: `agent-service/app/schemas.py`
- Create: `agent-service/app/main.py`
- Test: `agent-service/tests/test_health_and_schemas.py`

**Interfaces:**
- Consumes: none (foundation task)
- Produces: `EvidenceInput`, `EntityItem`, `EvidenceAnalysis`, `CaseStatus` (`INVESTIGATING | AWAITING_VERIFICATION | AWAITING_APPROVAL | REVISION_REQUESTED | EXECUTED | REJECTED`), `HitlApprovalPayload`, FastAPI app `app` with `GET /health`.

- [ ] **Step 1: Write the failing test**
  In `agent-service/tests/test_health_and_schemas.py`: test `GET /health` returns `200 {"status": "ok", "engine": "google-adk-gemini"}` and test `EntityItem(entity_type="phone_number", entity_value="081234567890", confidence=95)` validates `0 <= confidence <= 100` while rejecting `confidence=150`.
- [ ] **Step 2: Run test to verify it fails**
  Run: `cd agent-service && pytest tests/test_health_and_schemas.py -v`
  Expected: FAIL (`ModuleNotFoundError: No module named 'app'`).
- [ ] **Step 3: Implement `pyproject.toml`, `app/schemas.py`, and minimal `app/main.py`**
  Define Pydantic v2 models with strict enums (`NORMAL|HARASSMENT|THREAT|DATA_EXPOSURE|SPAM`, `LOW|MEDIUM|HIGH`, `CaseStatus`) and `GET /health`.
- [ ] **Step 4: Run test to verify it passes**
  Run: `cd agent-service && pytest tests/test_health_and_schemas.py -v`
  Expected: PASS (2 passed).
- [ ] **Step 5: Commit**
  `git add agent-service/ && git commit -m "feat(agent): scaffold FastAPI agent-service and v2 Pydantic contracts"`

---

### Task 2: OJK Legality Checker (`check_ojk_legality`) & Regulation RAG (`retrieve_regulations`) (Week 1 — AI Engineer)

**Files:**
- Create: `agent-service/app/data/ojk_fintech_registry.json`
- Create: `agent-service/app/data/regulations_corpus.json`
- Create: `agent-service/app/tools/ojk_legality.py`
- Create: `agent-service/app/tools/regulation_rag.py`
- Test: `agent-service/tests/test_ojk_and_rag.py`

**Interfaces:**
- Consumes: `LegalityResult`, `RegulationChunk` from `app/schemas.py`
- Produces:
  - `check_ojk_legality(organization_names: list[str]) -> LegalityResult`
  - `retrieve_regulations(categories: list[str], legality_status: str, has_flooding: bool = False) -> list[RegulationChunk]`

- [ ] **Step 1: Write the failing tests**
  In `agent-service/tests/test_ojk_and_rag.py`:
  - `test_legal_ojk_entity_routes_to_appk_and_afpi`: known OJK-licensed entity returns `status="LEGAL_OJK"` and `recommended_channels=["APPK OJK (Kontak 157)", "AFPI"]`.
  - `test_illegal_entity_routes_to_satgas_pasti`: Satgas PASTI entity returns `status="ILEGAL_TERIDENTIFIKASI"` and `recommended_channels=["Satgas PASTI OJK", "Patroli Siber / Komdigi", "LBH"]`.
  - `test_unknown_entity_returns_unregistered`: unknown name returns `status="TIDAK_TERDAFTAR"` with Satgas PASTI warning.
  - `test_rag_returns_grounded_pojk_2023_not_legacy_2020`: `retrieve_regulations(["HARASSMENT", "DATA_EXPOSURE"], "LEGAL_OJK")` returns `POJK No. 22 Tahun 2023` and `UU No. 27 Tahun 2022` (and never legacy `POJK No. 22/POJK.07/2020`).
  - `test_rag_adds_flooding_article_when_has_flooding_true`: `has_flooding=True` includes `POJK No. 22 Tahun 2023 Pasal 62 ayat (2) huruf d`.
- [ ] **Step 2: Run test to verify it fails**
  Run: `cd agent-service && pytest tests/test_ojk_and_rag.py -v`
  Expected: FAIL.
- [ ] **Step 3: Populate `ojk_fintech_registry.json` and `regulations_corpus.json`, and implement `ojk_legality.py` + `regulation_rag.py`**
  Include official OJK P2P list snapshot + Satgas PASTI illegal samples with `updated_at` field; normalize spacing/casing and use fuzzy matching (`difflib.get_close_matches`, threshold `0.84`) for OCR typo resilience. Ground RAG strictly in `regulations_corpus.json` (POJK 22/2023, UU PDP 27/2022, UU ITE 1/2024, KUHP 335, AFPI).
- [ ] **Step 4: Run test to verify it passes**
  Run: `cd agent-service && pytest tests/test_ojk_and_rag.py -v`
  Expected: PASS (5 passed).
- [ ] **Step 5: Commit**
  `git add agent-service/ && git commit -m "feat(agent): add OJK legality lookup tool and grounded regulation RAG"`

---

### Task 3: Cross-Evidence Timeline Correlator (`correlate_case_timeline`) & PII Redactor (Week 2 — AI Engineer)

**Files:**
- Create: `agent-service/app/tools/timeline_correlator.py`
- Create: `agent-service/app/services/redactor.py`
- Test: `agent-service/tests/test_timeline_and_redactor.py`

**Interfaces:**
- Consumes: `EvidenceAnalysis`, `EntityItem` from `app/schemas.py`
- Produces:
  - `correlate_case_timeline(analyses: list[EvidenceAnalysis]) -> TimelineFinding`
  - `redact_text(text: str, redacted_values: list[str]) -> str`

- [ ] **Step 1: Write the failing tests**
  In `agent-service/tests/test_timeline_and_redactor.py`:
  - `test_detects_flooding_across_four_normal_screenshots_same_day`: 4 `NORMAL` evidence items all dated `2026-11-12` return `flooding_detected=True`, `max_contacts_per_day=4`, and emit cross-evidence violation `SPAM_FLOODING`.
  - `test_flags_low_confidence_items_for_hitl_gate_1`: an evidence item with `confidence=55` appears in `needs_human_verification_ids`.
  - `test_redactor_masks_all_selected_pii_values_without_leak`: phone numbers, addresses, and family names in `redacted_values` are replaced with `[DISENSOR]` case-insensitively and normalized phone format (`+62` vs `08`) leaves zero raw occurrences.
- [ ] **Step 2: Run test to verify it fails**
  Run: `cd agent-service && pytest tests/test_timeline_and_redactor.py -v`
  Expected: FAIL.
- [ ] **Step 3: Implement `correlate_case_timeline` and `redact_text`**
  Parse Indonesian & English date strings (`date_time` entities) to calendar date keys, deduplicate `organization`/`phone_number`/`actor`, compute daily frequency count (`> 3` triggers flooding), flag `confidence < 75` for HITL Gate 1, and handle `+62`/`08`/dash phone variants in `redact_text`.
- [ ] **Step 4: Run test to verify it passes**
  Run: `cd agent-service && pytest tests/test_timeline_and_redactor.py -v`
  Expected: PASS (3 passed).
- [ ] **Step 5: Commit**
  `git add agent-service/ && git commit -m "feat(agent): add cross-evidence timeline correlator and PII redactor"`

---

### Task 4: Vision Evidence Analyzer (`analyze_evidence_vision`) with SHA-256 Cache & 429 Fallback (Week 2 — AI Engineer)

**Files:**
- Create: `agent-service/app/prompts/evidence_analyzer.py`
- Create: `agent-service/app/tools/vision_analyzer.py`
- Test: `agent-service/tests/test_vision_analyzer.py`

**Interfaces:**
- Consumes: `EvidenceInput`, `EvidenceAnalysis` from `app/schemas.py`
- Produces: `analyze_evidence_vision(evidence: EvidenceInput, gemini_client=None) -> EvidenceAnalysis`

- [ ] **Step 1: Write the failing tests**
  In `agent-service/tests/test_vision_analyzer.py`:
  - `test_sha256_cache_avoids_duplicate_llm_call`: calling `analyze_evidence_vision` twice with identical `sha256` invokes mocked `gemini_client` exactly once.
  - `test_strips_markdown_json_fences_and_validates_schema`: mocked response wrapped in ```` ```json ... ``` ```` parses into valid `EvidenceAnalysis`.
  - `test_retries_on_429_and_falls_back_gracefully`: mocked `429` error retries once on fallback model before returning structured `status="error"` with `confidence=0` (never unhandled exception).
  - `test_unreadable_image_caps_confidence_at_20`: verifies prompt rule enforcement helper caps unreadable outputs to `NORMAL`/`LOW`/`confidence <= 20`.
- [ ] **Step 2: Run test to verify it fails**
  Run: `cd agent-service && pytest tests/test_vision_analyzer.py -v`
  Expected: FAIL.
- [ ] **Step 3: Implement `evidence_analyzer.py` (exact validated v1 prompt) and `vision_analyzer.py`**
  Use `google-genai` SDK with `response_mime_type="application/json"`, file-backed/in-memory SHA-256 cache, exponential backoff + fallback model (`gemini-3.8-flash` → `gemini-3.5-flash-lite`) on HTTP 429, and pre-seeded deterministic cache entries for the 1-Click Sample Demo files.
- [ ] **Step 4: Run test to verify it passes**
  Run: `cd agent-service && pytest tests/test_vision_analyzer.py -v`
  Expected: PASS (4 passed).
- [ ] **Step 5: Commit**
  `git add agent-service/ && git commit -m "feat(agent): implement vision evidence analyzer with SHA-256 cache and 429 fallback"`

---

### Task 5: Google ADK Investigation Orchestrator (Adaptive Planner + SSE Live Trace), Layer 3 Draft Generator, Case Co-Pilot & HITL Executor (Week 3 — AI Engineer)

**Files:**
- Create: `agent-service/app/tools/complaint_planner.py`
- Create: `agent-service/app/agent/orchestrator.py`
- Create: `agent-service/app/agent/copilot.py`
- Create: `agent-service/app/services/email_dispatcher.py`
- Modify: `agent-service/app/main.py`
- Test: `agent-service/tests/test_orchestrator_and_hitl.py`

**Interfaces:**
- Consumes: Tools 1–4 + `redact_text` from Tasks 2–4
- Produces:
  - `plan_investigation(evidences: list[EvidenceInput]) -> list[str]` (explicit **Reasoning & Task Decomposition** sub-task plan & adaptive branching emitted at start of run)
  - `POST /agent/cases/{case_id}/investigate` → SSE stream (`plan_created`, `tool_start`, `tool_result`, `draft_ready`, `hitl_required`) transitioning case to `AWAITING_VERIFICATION` / `AWAITING_APPROVAL`.
  - `POST /agent/cases/{case_id}/copilot` → Case Co-Pilot (Google ADK) answer + optional revised `DraftPackage` returning status `AWAITING_APPROVAL`.
  - `POST /agent/cases/{case_id}/execute` → Requires `decision == "APPROVED"`; applies `redact_text`, dispatches sandbox email/webhook returning `HTTP 200 OK`, returns final PDF payload + immutable `AuditRecord`.

- [ ] **Step 1: Write the failing tests**
  In `agent-service/tests/test_orchestrator_and_hitl.py`:
  - `test_investigate_emits_adaptive_plan_and_5_tool_trace_events_and_pauses_at_hitl`: full mock investigation emits `plan_created` sub-tasks + all 5 tool names in trace (branching Legal OJK vs Illegal Satgas PASTI) and stops at `AWAITING_APPROVAL` (never executes email).
  - `test_execute_blocked_without_human_approval`: calling `/execute` when status is `INVESTIGATING` or `decision="REJECTED"` returns HTTP `409` / records rejection with zero emails sent.
  - `test_execute_redacts_pii_and_sends_sandbox_email_after_approval`: calling `/execute` with `decision="APPROVED"` and `redacted_entity_values=["081299990000"]` masks PII in both `final_pdf_data` and sent email body, and appends an `AuditRecord`.
  - `test_copilot_revises_draft_and_keeps_hitl_locked`: `/copilot` updates draft text via `update_complaint_draft` tool and keeps case status `AWAITING_APPROVAL`.
- [ ] **Step 2: Run test to verify it fails**
  Run: `cd agent-service && pytest tests/test_orchestrator_and_hitl.py -v`
  Expected: FAIL.
- [ ] **Step 3: Implement `complaint_planner.py`, `orchestrator.py` (with `plan_investigation` + adaptive branching), `copilot.py`, `email_dispatcher.py`, and wire routes in `app/main.py`**
  Register all 5 Python tool functions with Google ADK (`LlmAgent` / `FunctionTool`) with explicit sub-task decomposition (`plan_created` SSE event) and deterministic sequential fallback if ADK model skips a mandatory verification tool; strictly allowlist email/webhook dispatch to sandbox/user recipient; log every tool step and HITL decision.
- [ ] **Step 4: Run test to verify it passes**
  Run: `cd agent-service && pytest tests/ -v`
  Expected: PASS (all unit + HITL contract tests green).
- [ ] **Step 5: Commit**
  `git add agent-service/ && git commit -m "feat(agent): wire Google ADK orchestrator, Case Co-Pilot, and HITL execution guard"`

---

### Task 6: Database Schema v2 Upgrade & Batch Case Upload API (Week 1–2 — Web Engineer)

**Files:**
- Create: `backend/database/migrations/2026_12_04_000001_create_v2_agentic_tables.php`
- Create: `backend/app/Http/Controllers/CaseController.php`
- Modify: `backend/routes/api.php`
- Test: `backend/tests/Feature/CaseUploadAndHitlSchemaTest.php`

**Interfaces:**
- Consumes: `agent-service` HTTP endpoints from Task 5
- Produces:
  - `POST /api/cases` (accepts 1–10 files, computes `SHA-256`, returns `case_id` + `session_token`)
  - `POST /api/cases/demo` (loads 1-Click Sample Demo Case with 4 dummy evidence files)
  - `GET /api/cases/{case_id}` (returns case, evidences, agent_runs, entities, drafts, approval_logs)
  - `POST /api/cases/{case_id}/approve` (persists human entity edits, PII flags, calls `/agent/cases/{case_id}/execute`, logs `approval_logs`)
  - `GET /api/cases/{case_id}/report` (renders multi-evidence PDF with HITL stamp)

- [ ] **Step 1: Write the failing feature tests**
  In `backend/tests/Feature/CaseUploadAndHitlSchemaTest.php`: verify uploading 3 files creates 1 `cases` row and 3 `evidence` rows with `SHA-256` hashes, verify `extracted_entity.confidence` accepts `98.50` without SQL numeric overflow, and verify `/api/cases/{id}/report` rejects unapproved cases unless marked `DRAFT`.
- [ ] **Step 2: Run test to verify it fails**
  Run: `cd backend && php artisan test --filter=CaseUploadAndHitlSchemaTest`
  Expected: FAIL.
- [ ] **Step 3: Implement migration, `CaseController.php`, and routes**
  Fix `extracted_entity.confidence` to `decimal(5,2)`, add `is_pii_redacted` & `verified_by_human`, add `cases`, `agent_runs`, `approval_logs` tables, and remove legacy regulation override in `AiAnalysisService.php`.
- [ ] **Step 4: Run test to verify it passes**
  Run: `cd backend && php artisan test --filter=CaseUploadAndHitlSchemaTest`
  Expected: PASS.
- [ ] **Step 5: Commit**
  `git add backend/ && git commit -m "feat(backend): add v2 case schema, batch upload, and HITL persistence"`

---

### Task 7: Next.js Case Workspace UI, Live Agent Trace & 2-Gate HITL Approval Center (Week 2–3 — Web Engineer)

**Files:**
- Modify: `app/page.tsx` (Layer 1 Batch Upload + PII pref + **1-Click Sample Demo** button)
- Create: `app/cases/[caseId]/page.tsx` (Unified Workspace: Live Trace + Gate 1 + Gate 2 + Case Co-Pilot Drawer)
- Create: `app/components/LiveAgentTrace.tsx`
- Create: `app/components/HitlVerificationPanel.tsx`
- Create: `app/components/ApprovalActionCenter.tsx`
- Create: `app/components/CaseCopilotDrawer.tsx`
- Modify: `app/services/api.ts`
- Remove/Redirect: `app/bob/page.tsx` (redirect cleanly to Case Workspace Co-Pilot; zero `"Bob"` strings in UI)

**Interfaces:**
- Consumes: `/api/cases/*` and SSE `/agent/cases/{case_id}/investigate`
- Produces: Responsive desktop + mobile web flow from Onboarding → Live Agent Trace → Gate 1 Entity/PII Verification → Gate 2 Draft Preview & Approval → Executed Audit Summary.

- [ ] **Step 1: Verify zero `"Bob"` branding & typecheck baseline**
  Run: `npm run build`
  Expected: Baseline compiles (or documents exact starting point).
- [ ] **Step 2: Implement Layer 1 Batch Upload (`app/page.tsx`) + 1-Click Sample Demo trigger**
  Support dragging 1–10 images/PDFs, optional recipient email, default PII masking switch, and prominent **"Coba Kasus Demo (1 Klik)"** button.
- [ ] **Step 3: Implement Case Workspace (`app/cases/[caseId]/page.tsx`) and 4 subcomponents**
  - `LiveAgentTrace`: renders real-time SSE steps (tool name, duration, summary badge).
  - `HitlVerificationPanel` (Gate 1): displays chronological timeline, highlights `confidence < 75` items, lets human edit entity values and toggle `[DISENSOR]` per PII entity.
  - `ApprovalActionCenter` (Gate 2): 3-tab preview (PDF Summary, Email Pengaduan, Balasan Tegas POJK) + explicit **Setujui & Eksekusi**, **Minta Revisi (Co-Pilot)**, and **Tolak** buttons + **Audit Trail** table.
  - `CaseCopilotDrawer`: connected to `/copilot`, shows draft revision updates cleanly.
- [ ] **Step 4: Build & smoke-test UI**
  Run: `npm run lint && npm run build`
  Expected: Exit `0`, zero TypeScript/ESLint errors, zero `"Bob"` references in `app/`.
- [ ] **Step 5: Commit**
  `git add app/ && git commit -m "feat(web): build v2 Case Workspace, Live Agent Trace, HITL Approval Center, and Case Co-Pilot"`

---

### Task 8: Multi-Evidence PDF Template, End-to-End Integration, Deployment & Competition Package (Week 4–5 — Joint)

**Files:**
- Create: `backend/resources/views/reports/case_report.blade.php`
- Create: `agent-service/Dockerfile` (Cloud Run / Render ready)
- Modify: `README.md` (clean v2 architecture, setup, live link, evaluation metrics — remove IBM Granite/Bob mentions)
- Test: `agent-service/tests/test_regression_cases.py` (parity against `tests/evidence_cases/cases.json`)

**Interfaces:**
- Consumes: All Track A & Track B deliverables
- Produces: Live deployed URL (`Link Project`), passing regression metrics, Multi-Evidence PDF with HITL stamp, and Preliminary submission checklist complete before **6 Jan 2027**.

- [ ] **Step 1: Implement `case_report.blade.php` multi-evidence PDF**
  Include case header, OJK legality verdict, chronological timeline, grounded POJK/UU PDP/UU ITE citations (omitting section cleanly for `NORMAL`), verified & PII-redacted entity table, SHA-256 evidence manifest, and **Human-in-the-Loop Approval Audit Stamp**.
- [ ] **Step 2: Run full backend, agent, and frontend verification**
  Run:
  - `cd agent-service && pytest tests/ -v`
  - `cd backend && php artisan test`
  - `npm run build`
  Expected: All suites PASS with zero errors.
- [ ] **Step 3: End-to-end production QA (including 2 Synthetic Demo Modes + Browser Zero-Defect Audit)**
  Walk through BOTH 1-Click Synthetic Demo scenarios (Scenario A: Illegal Pinjol → Satgas PASTI; Scenario B: Legal OJK Pinjol >3x/day Flooding → APPK OJK & AFPI): observe Adaptive Task Decomposition + 5-tool Live Agent Trace → edit 1 entity & toggle PII masking in Gate 1 → ask Case Co-Pilot to revise paragraph 2 → click **Setujui & Eksekusi** in Gate 2 → verify downloaded PDF has `[DISENSOR]` + Audit Trail stamp AND sandbox email/webhook returns `HTTP 200 OK`. Run automated browser check verifying **0 broken images/SVGs**, **0 HTTP 4xx/5xx**, **0 console errors**, and **no login barrier** on desktop & mobile.
- [ ] **Step 4: Deploy to cloud & complete Guidebook Preliminary Package (before 5 Jan 2027)**
  - Deploy `app/` to Vercel, `agent-service/` to Cloud Run / Render, and persistent DB; verify live URL stays active through **30 Jan 2027**.
  - Update `README.md` with all **9 mandatory Guidebook sections** (project header, key feature, tech stack, system prerequisites, variabel lingkungan, getting started, usage example, demo credential, license & acknowledgments) on a **public** GitHub repo.
  - Verify submission compliance: Proposal PDF (`SoftDev_[NamaTim]_[NamaKetuaTim]_Proposal.pdf`, unified cover, 6 chapters max 10 pages, IEEE refs max 1 page, appendix max 5 pages with 3–6 live screenshots, reuse + AI declarations, comparison table vs ChatGPT/manual reporting, quantifiable impact metrics), Poster 4:5 (`>=1080x1350`, QR code to no-login preview), Originality Letter PDF (signed + reuse & AI declarations), and **1-take continuous Video Demo** (`90s–3m`, target `2:30`, >=720p, Unlisted YouTube / public GDrive active until 19 Jan 2027).
- [ ] **Step 5: Commit & update knowledge graph**
  `git add . && git commit -m "feat: finalize BuktiTagih AI v2 deployment, multi-evidence PDF, and competition docs"`
  Run: `graphify update .` (per `AGENTS.md` rule after modifying code).
