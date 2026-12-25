<div align="center">
  <img src="public/icons/icon-512.png" alt="Logo Vaultmark" width="88" height="88" />
  <h1>Vaultmark</h1>
  <p>
    <strong>Agentic Digital-Forensics &amp; Human-in-the-Loop Legal Companion for Consumer Debt-Collection Protection.</strong>
  </p>
  <p>
    Turn scattered chat, SMS, and call-log evidence into OJK-verified, PII-redacted, regulation-grounded complaint packages — in under 3 minutes, without creating an account.
  </p>

  <p>
    <a href="https://github.com/MahdiHbb1/vaultmark/actions/workflows/ci.yml"><img src="https://github.com/MahdiHbb1/vaultmark/actions/workflows/ci.yml/badge.svg" alt="CI Status" /></a>
    <a href="#getting-started"><img src="docs/badges/nextjs-15.svg" alt="Next.js 15" /></a>
    <a href="#architecture"><img src="docs/badges/fastapi.svg" alt="FastAPI Agent Service" /></a>
    <a href="#hybrid-rag--ai-engineering-highlights"><img src="docs/badges/gemini.svg" alt="Google Gemini" /></a>
    <a href="#hybrid-rag--ai-engineering-highlights"><img src="docs/badges/hybrid-rag.svg" alt="Hybrid RAG 17 Laws" /></a>
    <a href=".github/workflows/ci.yml"><img src="docs/badges/pytest.svg" alt="Pytest 58/58 Passing" /></a>
    <a href="DESIGN.md"><img src="docs/badges/wcag-aa.svg" alt="WCAG AA Contrast Verified" /></a>
    <a href="LICENSE"><img src="docs/badges/license-mit.svg" alt="License MIT" /></a>
  </p>

  <p>
    <a href="https://vaultmark-app.vercel.app/"><strong>Live Demo</strong></a> ·
    <a href="#key-features"><strong>Key Features</strong></a> ·
    <a href="#tech-stack"><strong>Tech Stack</strong></a> ·
    <a href="#getting-started"><strong>Getting Started</strong></a> ·
    <a href="#usage-example"><strong>Usage Example</strong></a> ·
    <a href="#demo-credentials"><strong>Demo Credentials</strong></a> ·
    <a href="#api-reference"><strong>API Docs</strong></a>
  </p>
</div>

<p align="center">
  <img src="docs/screenshots/landing-light.png" alt="Vaultmark Landing Page — Modern Legal Press Light UI" width="100%" />
</p>

> [!IMPORTANT]
> **Forensic Documentation Aid, Not Formal Legal Counsel:** Vaultmark structures user evidence, verifies fintech licensing metadata, and retrieves grounded Indonesian statutory citations. Official regulator emails are automatically diverted to a local sandbox (`demo-sandbox@vaultmark.local`) during evaluation so zero unsolicited emails are ever sent to OJK, Polri, or Komdigi.

---

## Key Features

1. **Zero Login Wall + 2 One-Click 100%-Synthetic Simulations:** Open **https://vaultmark-app.vercel.app/** (or `http://127.0.0.1:3000` locally) and test full autonomous investigation immediately — either an **Illegal Lender (`PinjamKilat Abadi` → Satgas PASTI + Polri + Komdigi)** with an intentional blurry screenshot (`demo-a-ev-3`), or a **Licensed OJK Fintech Flooding case (`PinjamAman Resmi` → APPK OJK + AFPI)** exceeding `3x/day` contacts.
2. **6-Tool Autonomous Agent with Live SSE Streaming:** Instead of a single fragile prompt, [`orchestrator.py`](agent-service/app/agent/orchestrator.py) decomposes multi-evidence intake (`3–10` files) into 6 observable tool steps with live execution timings (`ms`):
   `analyze_evidence_vision` → `check_ojk_legality` → `correlate_case_timeline` → `retrieve_regulations` → `synthesize_case_guidance` → `prepare_complaint_plan`.
3. **Two Mandatory Human-in-the-Loop Gates (`HTTP 409` Lock):**
   - **Gate 1 (`/verify`):** edit extracted entities, keep the pre-edit value masked when needed, toggle per-entity `[DISENSOR]` PII masking, and hold blurry evidence for manual verification.
   - **Gate 2 (`/execute`):** three explicit checkboxes (*fakta diperiksa*, *PII disensor*, *paham pengiriman ke sandbox*) unlock **Setujui dan jalankan**; rejections are persisted in the audit trail and terminal cases cannot be revived.
   External dispatch is strictly blocked with `HTTP 409 Conflict` until the case is in a valid approval state.
4. **Plain-Language Guidance, Immediate Mitigation & Next Steps:** Every case outputs actionable consumer safety steps (*archive without deleting chats, revoke mobile contact permissions, refuse extortion transfers*), explicit *Do Not Do* boundaries, and ordered official channels.
5. **Complete Audit Trail:** Every HITL decision records timestamp (`WIB`), actor (`human:pelapor-anonim` or `agent:case-copilot`), action, result, redacted PII count, reviewer note, and the SHA-256 hash of the final redacted document.
6. **Installable PWA:** Web App Manifest, PNG icons (`192`, `512`, maskable, Apple touch), service worker offline app shell, and `Tambahkan ke Layar Utama` support.
7. **Persistent Storage:** SQLite by default (`agent-service/data/cases.db`) or **Neon Serverless PostgreSQL (`sin1`, live on Vercel)** / Supabase via `DATABASE_URL` with normalized PRD tables (`agent-service/supabase/schema.sql`).
8. **Public-API Rate Limiting:** Per-IP sliding-window limiter (`60` requests / `60` seconds by default, `X-Forwarded-For` aware) returning a friendly `HTTP 429` with `Retry-After`.
9. **Privacy, Security & Measured Evaluation:** UU PDP erasure (`DELETE /agent/cases/{case_id}`), 24-hour retention pruning, strict `case_id`/input validation, server-side `file_path` read disabled, 5 ADRs ([`docs/adr/`](docs/adr/README.md)), and a reproducible 24-case synthetic benchmark ([`docs/evaluation-worksheet.md`](docs/evaluation-worksheet.md)).

### Judge & Reviewer Highlights

- **Real-World Urgency (Indonesia 2025):** OJK recorded **21,886 fintech complaints** out of 56,620 total financial consumer complaints (1 Jan – 28 Dec 2025).
- **Verified Quality Benchmarks:**

| Metric | Value | Source / Verification Method |
|---|---|---|
| **Legal Knowledge Base Coverage** | **17 grounded Indonesian statutory chunks** (`POJK 22/2023`, `POJK 40/2024`, `UU PDP 27/2022`, `UU ITE 1/2024`, `UU P2SK 4/2023`, `KUHP Nasional UU 1/2023` incl. `Pasal 391`, `AFPI`) | [`regulations_corpus.json`](agent-service/app/data/regulations_corpus.json) |
| **Automated Backend Test Suite** | **58 / 58 tests passing** (Vision SHA-256 cache, `429`/`503` fallback, Hybrid BM25+TF-IDF+synonym RAG scoring, `POJK 40/2024` & `UU 1/2023 Pasal 391/448/482` checks, corporate/noisy OJK matching, flooding & contextual out-of-hours detection, multipart upload validation, PII redaction + 16-digit NIK sweep, Gate 1 `/verify`, Gate 2 3-flag server guard & hash binding, HITL `409` guard, audit hash, Co-Pilot, terminal lock, rate limit, input bounds, UU PDP delete) | `cd agent-service && pytest tests/ -v` |
| **24-Case Synthetic Benchmark (Offline)** | **100% schema/blurry/legality/RAG integrity & `0.0%` post-HITL PII leakage** (`20.45 ms` mean deterministic backend latency) | [`evaluation-worksheet.md`](docs/evaluation-worksheet.md) (`python scripts/run_evaluation_benchmark.py`) |
| **40-Case Held-Out Multimodal & Adversarial Benchmark (`gemini-3.5-flash-lite`)** | **`97.22%` readable accuracy (`35/36`, 95% Wilson CI `85.83%-99.51%`, macro recall `0.9750`)**, **`100%` crisp PNG OCR (`8/8`)**, **`100%` blurry flagged (`4/4`)**, **`100%` prompt-injection defense (`2/2`)**, **`100%` OJK legality routing**, **`100%` RAG coverage (`30/30`)**, **`0.0%` PII leaks (`0/40`, incl. 16-digit NIK)**, mean `3.97s` (internal 24-case live: `21/21`, `2.32s`) | [`benchmark-heldout-live-2026-12-26.json`](docs/benchmark-heldout-live-2026-12-26.json) |
| **Frontend Build & Design Lint** | **0 ESLint warnings/errors**, **0 broken SVGs/images** | `npm run lint && npm run build` |
| **Accessibility Contrast (Light & Dark)** | **16.96:1** (`#0F172A` on `#FAF9F6`) & **18.33:1** (`#F8FAFC` on `#0B0F17`) | Verified across 13 color pairs (`WCAG AA`) |
| **Live AI Studio E2E Verification** | **THREAT / HIGH (`100%` confidence)** extraction + `uu-ite-pasal-29` (`87.83%` RAG score) + Co-Pilot JSON edit in `4.51s` | Verified against live Google AI Studio key |

---

## Tech Stack

| Layer | Technology | Notes |
|---|---|---|
| **Frontend** | Next.js 15 (App Router), React 19, TypeScript | Zero-login anonymous workspace, self-hosted variable fonts |
| **PWA** | Web App Manifest, Service Worker, PNG icons | `public/manifest.json`, `public/sw.js`, `ServiceWorkerRegistrar` |
| **Styling / Icons** | CSS Modules + design tokens, Lucide React | Light/Dark WCAG AA theme |
| **Agent Service** | Python 3.11+, FastAPI, Uvicorn, Pydantic v2 | SSE streaming trace + 6-tool orchestrator |
| **AI / RAG** | Google Gen AI SDK (`google-genai`), Okapi BM25 + scikit-learn TF-IDF + Indonesian slang synonym expansion + metadata filtering, NumPy | Gemini model cascade with deterministic fallback |
| **Persistence** | SQLite (`CaseStore`) or PostgreSQL/Supabase (`PostgresCaseStore` + `psycopg`) | Full case JSON + normalized relational tables |
| **Email** | Sandbox dispatcher, optional Resend | Official regulator domains always diverted to sandbox |
| **Quality** | pytest, ESLint, Next production build, GitHub Actions CI | 58 backend tests + lint/build gate |
| **Deployment** | Vercel Hobby (Next.js + native Python FastAPI) + Neon Serverless PostgreSQL (`sin1`) | See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) |

---

## System Prerequisites

- **Node.js `20+`** (CI uses Node 22) and **`npm`**
- **Python `3.11+`** (CI uses Python 3.12) and **`pip`** (or `uv`)
- **Google AI Studio API Key** *(optional for the 2 one-click synthetic demos; required only for analyzing brand-new uploaded screenshots/PDFs and live Gemini Co-Pilot)*
- **Supabase / PostgreSQL database** *(optional; SQLite works out of the box)*

---

## Environment Variables

### Frontend (`app/`, root `.env.local` or Vercel)

| Variable | Required | Default | Description |
|---|---|---|---|
| `NEXT_PUBLIC_AGENT_API_URL` | Recommended | `http://127.0.0.1:8001` | Base URL of the FastAPI agent service (used by browser `fetch`) |
| `NEXT_PUBLIC_API_BASE` | No | `http://127.0.0.1:8000/api` | Legacy Laravel API base kept for compatibility |

### Agent Service (`agent-service/.env`)

Copy `agent-service/.env.example` to `agent-service/.env`.

| Variable | Required | Default | Description |
|---|---|---|---|
| `GEMINI_API_KEY` | Optional | empty | Google AI Studio key; demos and deterministic fallback work without it |
| `GEMINI_PRIMARY_MODEL` | No | `gemini-3.5-flash-lite` | Primary vision/guidance model |
| `GEMINI_FALLBACK_MODEL` | No | `gemini-3.6-flash` | First failover model |
| `GEMINI_MODEL_CASCADE` | No | `gemini-3.5-flash,gemini-3.8-flash` | Additional comma-separated failover models |
| `ALLOWED_ORIGINS` | Yes (prod) | `http://localhost:3000,http://127.0.0.1:3000` | Comma-separated CORS origins for the Next.js frontend |
| `DATABASE_URL` | No | empty (SQLite) | PostgreSQL/Supabase connection string; enables `PostgresCaseStore` |
| `SUPABASE_URL` | No | empty | Reserved for future Supabase Storage integration (not read by runtime today) |
| `SUPABASE_SERVICE_ROLE_KEY` | No | empty | Reserved server-side secret for future Supabase Storage integration (not read at runtime today) |
| `RATE_LIMIT_MAX_REQUESTS` | No | `60` | Max requests per IP per sliding window |
| `RATE_LIMIT_WINDOW_SECONDS` | No | `60` | Sliding-window duration in seconds |
| `CASE_RETENTION_HOURS` | No | `24` | Auto-purge cases updated more than this many hours ago (UU PDP data minimization) |
| `RESEND_API_KEY` | No | empty | Optional Resend key for live email to non-regulator sandbox recipients |
| `SANDBOX_ALLOWED_RECIPIENTS` | No | `demo-sandbox@vaultmark.local` | Sandbox recipient (first address used) |

---

## Getting Started

### 1. Clone & Start the Python Agent Service (`port 8001`)

```bash
git clone https://github.com/MahdiHbb1/vaultmark.git
cd vaultmark/agent-service

python -m venv .venv
# Windows: .venv\Scripts\activate
# macOS/Linux:
source .venv/bin/activate

python -m pip install -e ".[dev]"

# Optional for live non-demo uploads & live Gemini Co-Pilot:
cp .env.example .env
# Edit .env and set GEMINI_API_KEY=<your_google_ai_studio_key>

uvicorn app.main:app --host 127.0.0.1 --port 8001
```

Verify: `http://127.0.0.1:8001/health` and Swagger UI at `http://127.0.0.1:8001/docs`.

### 2. Start the Next.js 15 Workspace (`port 3000`)

In a second terminal from the repository root:

```bash
npm install
# Optional if agent-service is not on localhost:8001:
# echo "NEXT_PUBLIC_AGENT_API_URL=http://127.0.0.1:8001" > .env.local
npm run build
npx next start -H 127.0.0.1 -p 3000
# or development mode: npm run dev
```

Open **`http://127.0.0.1:3000`** in your browser. Click either simulation card on the landing page to walk through the complete 3-step investigation & HITL pipeline immediately. The app is installable as a PWA (manifest + service worker) once served over `localhost` or HTTPS.

### 3. Running Tests, Lint & Build

```bash
# Backend unit & integration tests (58/58 tests)
cd agent-service
pytest tests/ -v

# Frontend lint & production build check (from repository root)
npm run lint
npm run build
```

---

## Usage Example

### Web Walkthrough (No Login)

1. **Landing** — choose **Mulai kasus baru** to upload 3–10 evidence files (JPG/PNG/PDF/TXT, max 5 MB each; SHA-256 hashed in-browser, staged as raw files in IndexedDB, then sent as `multipart/form-data` and re-verified server-side), or click one of the two 1-click synthetic demo cards.
2. **Selidik (Step 2)** — watch the Live Agent Trace stream the planner, adaptive legal/illegal branch, 6 tool calls, risk verdict, mitigation steps, and grounded regulations.
3. **Periksa (Step 3 / Gate 1)** — inspect blurry-evidence flags, edit entity values, toggle `[DISENSOR]` masking per entity, preview the 3 drafts (PDF package, complaint email, firm reply) with live redaction, and optionally ask **Case Co-Pilot** to revise drafts. Click **Lanjut ke persetujuan** to persist Gate 1 via `POST /verify`.
4. **Setujui (Step 4 / Gate 2)** — tick all three confirmations, optionally set a sandbox recipient and reviewer note, then click **Setujui dan jalankan**. Official domains (`@ojk.go.id`, `@polri.go.id`, `@komdigi.go.id`, `@kominfo.go.id`, `@afpi.or.id`) are automatically diverted to `demo-sandbox@vaultmark.local`.
5. **Finish** — review the redacted receipt, audit trail (timestamp, actor, action, result, document hash), print/save the PDF, or copy the APPK OJK portal format.

### API Example (Sandbox Demo End-to-End)

```bash
# 1) Investigate a 100% synthetic demo scenario
curl -X POST http://127.0.0.1:8001/agent/cases/VM-DEMO-1/investigate \
  -H "Content-Type: application/json" \
  -d '{"demo_scenario_id":"demo-illegal-satgas","stream":false}'

# 2) Save Gate 1 edits/redactions
curl -X POST http://127.0.0.1:8001/agent/cases/VM-DEMO-1/verify \
  -H "Content-Type: application/json" \
  -d '{"redacted_entity_values":["Sinta Dewi"],"edited_entities":[],"held_evidence_ids":["demo-a-ev-3"]}'

# 3) Attempting to skip HITL on a non-investigated case returns HTTP 409:
curl -i -X POST http://127.0.0.1:8001/agent/cases/UNKNOWN/execute \
  -H "Content-Type: application/json" -d '{"decision":"APPROVED"}'

# 4) Execute after explicit Gate 2 approval (sandboxed)
curl -X POST http://127.0.0.1:8001/agent/cases/VM-DEMO-1/execute \
  -H "Content-Type: application/json" \
  -d '{"decision":"APPROVED","recipient_email":"konsumen@ojk.go.id","redacted_entity_values":["Sinta Dewi","Jl. Kenanga No. 45 Surabaya","+62 811-0000-1122"]}'
```

---

## Demo Credentials

**No login or registration is required — there are no user accounts or passwords.**

| Item | Value / Instruction |
|---|---|
| **Access mode** | Zero-login anonymous session (case ID kept in browser `sessionStorage`) |
| **Demo Scenario A (Illegal)** | Click **Jalankan Skenario Pinjol Ilegal** on the landing page — `PinjamKilat Abadi`, synthetic evidence `demo-a-ev-1..3` including intentionally blurry `demo-a-ev-3`; routes to Satgas PASTI / Polri / Komdigi |
| **Demo Scenario B (Legal OJK Flooding)** | Click **Jalankan Skenario Pinjol Legal (>3x/hari)** — `PinjamAman Resmi`, 4 contacts on 14 Nov 2026; routes to APPK OJK (157) & AFPI under POJK 22/2023 Pasal 62 ayat (2) huruf d |
| **Synthetic sample data** | `Sinta Dewi`, `Bagas Pratama`, `+62 811-0000-1122`, `081200009901`, `Jl. Kenanga No. 45 Surabaya` — 100% fictional |
| **Sandbox recipient** | `demo-sandbox@vaultmark.local` (official regulator domains are auto-diverted here) |
| **Live Gemini (optional)** | Set `GEMINI_API_KEY` in `agent-service/.env`; demos use cached synthetic analyses without any key |

---

## Architecture

<p align="center">
  <img src="docs/team/buktitagih-v2-concept-diagram.png" alt="Vaultmark v2 Three-Layer Agentic Architecture" width="95%" />
</p>

```mermaid
flowchart LR
    U[User / Reviewer<br/>3-10 Files or 1-Click Demo] --> FE[Next.js 15 PWA Workspace<br/>Browser SHA-256 + IndexedDB Staging]
    FE -->|Multipart Upload + SSE Stream| ORC[6-Tool Agent Orchestrator<br/>FastAPI + Python]

    subgraph Tools[Autonomous Investigation Pipeline]
        T1[1. Multimodal Vision + SHA-256 Cache<br/>Gemini Cascade]
        T2[2. OJK / Satgas PASTI<br/>Legality Router]
        T3[3. Cross-Evidence Timeline<br/>Flooding >3x/day Detector]
        T4[4. Hybrid RAG Retriever<br/>BM25 + TF-IDF + Metadata 17 Laws]
        T5[5. Guidance Synthesizer<br/>Mitigation & Next Steps]
        T6[6. Draft Planner<br/>PDF / Email / Reply]
        T1 --> T2 --> T3 --> T4 --> T5 --> T6
    end

    ORC --> Tools
    Tools -->|Stops at Gate 1| H1[HITL Gate 1<br/>POST /verify: Entity Edit & PII Redactor]
    H1 <-->|Ask / Revise| CP[Case Co-Pilot Drawer<br/>RAG-Grounded Q&A]
    H1 --> H2[HITL Gate 2<br/>POST /execute: Explicit Approval & Sandbox Dispatch]
    H2 --> OUT[Printable PDF Package +<br/>Persistent SQLite/Postgres Audit Trail]
```

### Guided 3-Step Walkthrough Screens

**Step 1 — Instant Verdict, Plain-Language Mitigation & Next Steps**
Once the 6-tool pipeline completes, consumers receive an understandable risk assessment (`KRITIS` / `TINGGI` / `SEDANG` / `RENDAH`), immediate digital-safety actions, *Yang Sebaiknya Dihindari* warnings, ordered reporting portals (`Satgas PASTI OJK`, `APPK OJK 157`, `Patroli Siber Polri`, `Komdigi`, `AFPI`, `LBH`), and Hybrid RAG legal citations with relevance scores.

<p align="center">
  <img src="docs/screenshots/workspace-step1-guidance.png" alt="Step 1 Investigation Results, Mitigation, and Official Channels" width="92%" />
</p>

**Step 2 & Case Co-Pilot — Verify Blurry Captures, Redact PII & Revise Drafts**
Users can inspect low-confidence (`<75%`) blurry screenshots, edit extracted entity fields, toggle `[DISENSOR]` privacy redaction per entity, and open the **Case Co-Pilot Drawer** at any time to clarify statutory violations or adjust draft wording without unlocking external dispatch.

<p align="center">
  <img src="docs/screenshots/copilot-drawer.png" alt="RAG-Grounded Case Co-Pilot Drawer" width="92%" />
</p>

**Step 3 — Draft Inspection, Sandbox Diversion & Audit Trail**
Reviewers switch cleanly between **Paket PDF**, **Email Pengaduan**, and **Balasan Tegas**, verify live `[DISENSOR]` masking on all three drafts, add an audit note, and trigger safe sandbox execution with full audit logging and print-ready PDF output.

<p align="center">
  <img src="docs/screenshots/workspace-step3-hitl.png" alt="Step 3 Draft Review and HITL Approval Center" width="92%" />
</p>

---

## Hybrid RAG & AI Engineering Highlights

- **Resilient Gemini Model Cascade (`google-genai`):** Configured with fast failover (`HttpOptions(timeout=25_000, retry_options=HttpRetryOptions(attempts=1))`) across **`gemini-3.5-flash-lite` → `gemini-3.6-flash` → `gemini-3.5-flash` → `gemini-3.8-flash`**, preventing single-model `503 UNAVAILABLE` or `429 RESOURCE_EXHAUSTED` stalls from hanging user requests.
- **Hybrid BM25 + TF-IDF + Metadata Regulation RAG ([`regulation_rag.py`](agent-service/app/tools/regulation_rag.py)):** Combines Okapi BM25, `scikit-learn` bigram `TfidfVectorizer` cosine similarity, and Indonesian slang synonym expansion over 17 curated legal articles (including `KUHP Nasional Pasal 391`, `citation_snippet`, `sanction_or_remedy`, `keywords`) with strict `ViolationCategory` + `LegalityStatus` filtering, preventing hallucinated or repealed regulations.
- **Multimodal Evidence Support:** Uploaded JPG, PNG, PDF, and TXT files (3–10 files, up to `5 MB` each) are SHA-256 hashed in-browser, sent via `multipart/form-data`, and re-validated server-side (type, size, SHA-256). Binary evidence is base64-encoded only in server memory for Gemini Vision `Part.from_bytes(...)` and is never persisted in case records; repeated uploads hit the in-memory SHA-256 cache with `0` extra token cost.
- **Deterministic Safety Layer:** PII redaction mirrors backend phone normalization (`08…`, `+62…`, `62…`, spaced/dashed variants) and case-insensitive literal masking both in preview and in persisted outputs.

---

## API Reference

FastAPI interactive Swagger UI is available at `http://127.0.0.1:8001/docs` when running locally.

| Method & Path | Description |
|---|---|
| `GET /health` | Runtime diagnostics (`gemini_api_configured`, `genai_sdk_installed`, `primary_model`, `rag_engine`, `rag_corpus_chunks`, storage backend, rate-limit config, PII redaction transparency notice). |
| `GET /agent/demo-scenarios` | Lists the 2 zero-login, 100%-synthetic demo scenarios. |
| `GET /agent/cases` | Lists recent case summaries (no raw PII entities) from SQLite/Postgres. |
| `POST /agent/cases/{case_id}/investigate` | Runs the 6-tool investigation pipeline from JSON evidence/demo payload (`stream: true` for SSE trace, or `stream: false` for JSON). |
| `POST /agent/cases/{case_id}/investigate-upload` | Multipart upload (`files`, `metadata`, optional `context_header`) for 3–10 files; validates type, 5 MB/file limit, and SHA-256 server-side, then runs the same SSE/JSON pipeline. |
| `GET /agent/cases/{case_id}` | Hydrates persisted case state, entities, guidance, drafts, Gate 1 state, and audit logs. |
| `POST /agent/cases/{case_id}/verify` | Persists HITL Gate 1 entity edits, redaction selections, held evidence, and audit record before Gate 2. |
| `POST /agent/cases/{case_id}/copilot` | Invokes the Hybrid RAG-backed Case Co-Pilot for legal explanations or HITL-safe draft edits (blocked with `409` on terminal cases). |
| `POST /agent/cases/{case_id}/execute` | Enforces Gate 1/2 verification (`409 Conflict` if invalid state), applies `[DISENSOR]` redaction, logs audit record with document hash, and executes sandbox email dispatch. |

---

## Repository Structure

```text
vaultmark/
├── agent-service/                  # Python FastAPI 3-layer agentic backend
│   ├── app/
│   │   ├── agent/                  # 6-tool SSE orchestrator, HITL guard & Case Co-Pilot
│   │   ├── data/                   # OJK registry, 16-chunk legal corpus, synthetic demos
│   │   ├── middleware/             # Per-IP sliding-window rate limiter
│   │   ├── prompts/                # Forensic Vision & Case Co-Pilot system prompts
│   │   ├── services/               # PII redactor, SQLite/Postgres case_store, sandbox emailer
│   │   ├── tools/                  # Vision, OJK lookup, Timeline, Hybrid RAG, Guidance, Drafts
│   │   ├── main.py                 # FastAPI entrypoint + .env loader + /health diagnostics
│   │   └── schemas.py              # Pydantic v2 contracts
│   ├── supabase/schema.sql         # Normalized PostgreSQL/Supabase schema
│   ├── tests/                      # 49 unit & integration pytest specs
│   └── pyproject.toml
├── app/                            # Next.js 15 App Router frontend ("Modern Legal Press" UI)
│   ├── cases/[caseId]/             # Guided 3-step horizontal workspace & CSS module
│   ├── components/                 # AppShell, CaseStepper, Trace, HITL, Co-Pilot, SW registrar
│   ├── services/agentApi.ts        # Typed SSE client, Web Crypto SHA-256, base64 encoder
│   ├── utils/redaction.ts          # Shared preview PII/phone redaction helper
│   ├── globals.css                 # Light/Dark WCAG AA design tokens & self-hosted fonts
│   ├── layout.tsx                  # PWA metadata, theme init & service worker registration
│   └── page.tsx                    # Zero-login landing, upload entry & 1-click simulations
├── public/
│   ├── manifest.json               # PWA manifest (192/512/maskable icons)
│   ├── sw.js                       # Offline app-shell service worker
│   └── icons/                      # PNG icons (192, 512, maskable, Apple touch)
├── docs/
│   ├── ADR.md                      # Consolidated Architecture Decision Records ADR-001..005
│   ├── adr/                        # Per-ADR records (ADR-001..005 + index)
│   ├── evaluation-worksheet.md     # Measured 24-case synthetic benchmark results
│   ├── worksheet-2026-12-17.md     # Daily implementation & verification worksheet
│   ├── worksheet-2026-12-20.md     # Multipart intake, shield brand & production verification worksheet
│   ├── DEPLOYMENT.md               # Deployment guide (Vercel + FastAPI host + Supabase)
│   ├── PRD.md                      # Product requirements
│   ├── screenshots/                # Synthetic UI captures shown in README
│   ├── superpowers/                # V2 agentic architecture specs & implementation plans
│   └── team/                       # Team brief & architecture diagram
├── .github/workflows/ci.yml        # Automated Pytest + ESLint/Next build CI
├── CHANGELOG.md
├── CONTRIBUTING.md
├── DESIGN.md                       # Verified color tokens, typography & brand specification
├── LICENSE                         # MIT License
└── PRODUCT.md                      # Product context & feature contracts
```

---

## Privacy & Safety Guarantees

- **Post-Extraction, Pre-Export PII Redaction:** Vision AI reads evidence to extract context/entities, then `redact_text()`/`redact_dict()` (and the matching client preview) mask selected PII and Indonesian phone variants as `[DISENSOR]` **before** generating `final_pdf_data`, dispatching the sandbox email, and persisting the redacted `draft_package`. Gate 1 selections are persisted and applied fail-safe at execution.
- **No Real Spam to Regulators:** Official domains (`@ojk.go.id`, `@polri.go.id`, `@komdigi.go.id`, `@kominfo.go.id`, `@afpi.or.id`) are automatically intercepted by `SandboxEmailDispatcher` and diverted to `demo-sandbox@vaultmark.local`.
- **No Real Victim Screenshots in Git:** `.gitignore` strictly blocks `.env` files, local SQLite `.db` stores, and real screenshot test directories.
- **Terminal State Integrity:** Executed or rejected cases reject further `/execute` and `/copilot` mutations with `HTTP 409`.

---

## License & Acknowledgments

- **License:** [MIT License](LICENSE) © 2026 Vaultmark Team.
- **Acknowledgments:** Built for **Tech League 2026 — GDGoC IPB University (Software Development track)**. Thanks to Google AI Studio / Gemini, FastAPI, Next.js, scikit-learn, and the open Indonesian consumer-protection references (OJK, Satgas PASTI, AFPI) that ground this work. This project is a forensic documentation aid and does not provide formal legal counsel.

<div align="center">
  Built with ❤️ for consumer protection and human-centered Agentic AI · Licensed under <a href="LICENSE">MIT</a>
</div>
