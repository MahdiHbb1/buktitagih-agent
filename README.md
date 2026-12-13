<div align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="public/logo-buktitagih-dark.svg" />
    <source media="(prefers-color-scheme: light)" srcset="public/logo-buktitagih.svg" />
    <img src="public/logo-buktitagih.svg" alt="BuktiTagih AI Monogram B Logo" width="84" height="84" />
  </picture>
  <h1>BuktiTagih AI</h1>
  <p>
    <strong>Agentic Digital-Forensics &amp; Human-in-the-Loop Legal Companion for Consumer Debt-Collection Protection.</strong>
  </p>
  <p>
    Turn scattered chat, SMS, and call-log evidence into OJK-verified, PII-redacted, regulation-grounded complaint packages — in under 3 minutes, without creating an account.
  </p>

  <p>
    <a href="https://github.com/MahdiHbb1/buktitagih-agent/actions/workflows/ci.yml"><img src="https://github.com/MahdiHbb1/buktitagih-agent/actions/workflows/ci.yml/badge.svg" alt="CI Status" /></a>
    <a href="#quickstart-30-seconds"><img src="docs/badges/nextjs-15.svg" alt="Next.js 15" /></a>
    <a href="#architecture"><img src="docs/badges/fastapi.svg" alt="FastAPI Agent Service" /></a>
    <a href="#hybrid-rag--ai-engineering-highlights"><img src="docs/badges/gemini.svg" alt="Google Gemini 3.5 Flash" /></a>
    <a href="#hybrid-rag--ai-engineering-highlights"><img src="docs/badges/hybrid-rag.svg" alt="Hybrid RAG 16 Laws" /></a>
    <a href=".github/workflows/ci.yml"><img src="docs/badges/pytest.svg" alt="Pytest 31/31 Passing" /></a>
    <a href="DESIGN.md"><img src="docs/badges/wcag-aa.svg" alt="WCAG AA Contrast Verified" /></a>
    <a href="LICENSE"><img src="docs/badges/license-mit.svg" alt="License MIT" /></a>
  </p>

  <p>
    <a href="#quickstart-30-seconds"><strong>Quickstart</strong></a> ·
    <a href="#judge--reviewer-highlights"><strong>Judge Highlights</strong></a> ·
    <a href="#guided-3-step-walkthrough"><strong>Walkthrough</strong></a> ·
    <a href="#architecture"><strong>Architecture</strong></a> ·
    <a href="#api-reference"><strong>API Docs</strong></a>
  </p>
</div>

<p align="center">
  <img src="docs/screenshots/landing-light.png" alt="BuktiTagih AI Landing Page — Modern Legal Press Light UI" width="100%" />
</p>

> [!IMPORTANT]
> **Forensic Documentation Aid, Not Formal Legal Counsel:** BuktiTagih AI structures user evidence, verifies fintech licensing metadata, and retrieves grounded Indonesian statutory citations. Official regulator emails are automatically diverted to a local sandbox (`demo-sandbox@buktitagih.local`) during evaluation so zero unsolicited emails are ever sent to OJK, Polri, or Komdigi.

---

## Judge & Reviewer Highlights

1. **Zero Login Wall + 2 One-Click 100%-Synthetic Simulations:** Open `http://127.0.0.1:3000` and test full autonomous investigation immediately — either an **Illegal Lender (`PinjamKilat Abadi` → Satgas PASTI + Polri + Komdigi)** with an intentional blurry screenshot (`demo-a-ev-3`), or a **Licensed OJK Fintech Flooding case (`PinjamAman Resmi` → APPK OJK + AFPI)** exceeding `3x/day` contacts.
2. **6-Tool Autonomous Agent with Live SSE Streaming:** Instead of a single fragile prompt, [`orchestrator.py`](agent-service/app/agent/orchestrator.py) decomposes multi-evidence intake (`1–10` files) into 6 observable tool steps with live execution timings (`ms`).
3. **Human-in-the-Loop Execution Guard (`HTTP 409` Lock & 3-Point Gate 2 Checklist):** External dispatch (`POST /execute`) is strictly blocked at the backend state machine until humans verify blurry items, toggle per-entity `[DISENSOR]` PII masking (HITL Gate 1), check all 3 explicit confirmation boxes, and click **Setujui & Eksekusi Laporan** (HITL Gate 2) — plus **Salin Format Portal APPK OJK** for direct regulator submission.
4. **Plain-Language Guidance, Immediate Mitigation & Next Steps:** Every case outputs actionable consumer safety steps (*archive without deleting chats, revoke mobile contact permissions, refuse extortion transfers*), explicit *Do Not Do* boundaries, and ordered official channels.
5. **Architecture Decisions & Measured Evaluation Worksheet:** Backed by 5 ADRs ([`docs/adr/`](docs/adr/README.md)), a reproducible 24-case synthetic evaluation benchmark ([`evaluation-worksheet.md`](docs/evaluation-worksheet.md)), and hybrid deployment blueprints ([`DEPLOYMENT.md`](docs/DEPLOYMENT.md)).

---

## Real-World Urgency & Verified Quality Benchmarks

| Metric | Value | Source / Verification Method |
|---|---|---|
| **Consumer Fintech Complaints (Indonesia 2025)** | **21,886 fintech complaints** (out of 56,620 total financial consumer complaints) | OJK Consumer Complaints Report (1 Jan – 28 Dec 2025) |
| **Legal Knowledge Base Coverage** | **16 grounded Indonesian statutory chunks** (`POJK 22/2023`, `POJK 10/2022`, `UU PDP 27/2022`, `UU ITE 1/2024`, `UU P2SK 4/2023`, `KUHP`, `AFPI`) | [`regulations_corpus.json`](agent-service/app/data/regulations_corpus.json) |
| **Automated Backend Test Suite** | **31 / 31 tests passing** (Vision SHA-256 cache, `429` fallback, Hybrid RAG scoring, flooding correlation, PII redaction, HITL guard, Co-Pilot, public rate limiter) | `cd agent-service && pytest tests/ -v` |
| **24-Case Synthetic Benchmark** | **100% schema/blurry/legality/RAG integrity & `0.0%` post-HITL PII leakage** (`10.06 ms` mean deterministic backend latency) | [`evaluation-worksheet.md`](docs/evaluation-worksheet.md) (`python scripts/run_evaluation_benchmark.py`) |
| **Frontend Build & Design Lint** | **0 ESLint warnings/errors**, **0 Impeccable detector findings**, **0 broken SVGs/images** | `npm run lint && npm run build` |
| **Accessibility Contrast (Light & Dark)** | **16.96:1** (`#0F172A` on `#FAF9F6`) & **18.33:1** (`#F8FAFC` on `#0B0F17`) | Verified across 13 color pairs (`WCAG AA`) |
| **Live AI Studio E2E Verification** | **THREAT / HIGH (`100%` confidence)** extraction + `uu-ite-pasal-29` (`87.83%` RAG score) + Co-Pilot JSON edit in `4.51s` | Verified against live Google AI Studio key |

---

## Architecture

<p align="center">
  <img src="docs/team/buktitagih-v2-concept-diagram.png" alt="BuktiTagih AI v2 Three-Layer Agentic Architecture" width="95%" />
</p>

```mermaid
flowchart LR
    U[User / Reviewer<br/>1-10 Files or 1-Click Demo] --> FE[Next.js 15 Workspace<br/>Browser SHA-256 + Base64 Intake]
    FE -->|SSE Stream| ORC[6-Tool Agent Orchestrator<br/>FastAPI + Python]

    subgraph Tools[Autonomous Investigation Pipeline]
        T1[1. Multimodal Vision + SHA-256 Cache<br/>Gemini Cascade]
        T2[2. OJK / Satgas PASTI<br/>Legality Router]
        T3[3. Cross-Evidence Timeline<br/>Flooding >3x/day Detector]
        T4[4. Hybrid RAG Retriever<br/>TF-IDF + Metadata 16 Laws]
        T5[5. Guidance Synthesizer<br/>Mitigation & Next Steps]
        T6[6. Draft Planner<br/>PDF / Email / Reply]
        T1 --> T2 --> T3 --> T4 --> T5 --> T6
    end

    ORC --> Tools
    Tools -->|Stops at Gate 1| H1[HITL Gate 1<br/>Entity Edit & PII Redactor]
    H1 <-->|Ask / Revise| CP[Case Co-Pilot Drawer<br/>RAG-Grounded Q&A]
    H1 --> H2[HITL Gate 2<br/>Explicit Approval & Sandbox Dispatch]
    H2 --> OUT[Printable PDF Package +<br/>Immutable SQLite Audit Trail]
```

---

## Guided 3-Step Walkthrough

### Step 1 — Instant Verdict, Plain-Language Mitigation & Next Steps
Once the 6-tool pipeline completes, consumers receive an understandable risk assessment (`KRITIS` / `TINGGI` / `SEDANG` / `RENDAH`), immediate digital-safety actions, *Yang Sebaiknya Dihindari* warnings, ordered reporting portals (`Satgas PASTI OJK`, `APPK OJK 157`, `Patroli Siber Polri`, `Komdigi`, `AFPI`, `LBH`), and Hybrid RAG legal citations with relevance scores.

<p align="center">
  <img src="docs/screenshots/workspace-step1-guidance.png" alt="Step 1 Investigation Results, Mitigation, and Official Channels" width="92%" />
</p>

### Step 2 & Case Co-Pilot — Verify Blurry Captures, Redact PII & Revise Drafts
Users can inspect low-confidence (`<75%`) blurry screenshots, edit extracted entity fields, toggle `[DISENSOR]` privacy redaction per entity, and open the **Case Co-Pilot Drawer** at any time to clarify statutory violations or adjust draft wording without unlocking external dispatch.

<p align="center">
  <img src="docs/screenshots/copilot-drawer.png" alt="RAG-Grounded Case Co-Pilot Drawer" width="92%" />
</p>

### Step 3 — Draft Inspection, Gate 2 Checklist, APPK OJK Copy & Audit Trail
Reviewers switch cleanly between **Ringkasan Paket PDF**, **Email Pengaduan**, and **Balasan ke Penagih**, verify live `[DISENSOR]` masking and UU PDP transparency disclosures, copy redaction-safe text via **Salin Format Portal APPK OJK**, check all 3 mandatory Gate 2 confirmations (or reject with audit note), and trigger safe sandbox execution with full audit logging and print-ready PDF output.

<p align="center">
  <img src="docs/screenshots/workspace-step3-hitl.png" alt="Step 3 Draft Review and HITL Approval Center" width="92%" />
</p>

---

## Hybrid RAG & AI Engineering Highlights

- **Resilient Gemini Model Cascade (`google-genai`):** Configured with fast failover (`HttpOptions(timeout=12_000, retry_options=HttpRetryOptions(attempts=1))`) across **`gemini-3.5-flash-lite` → `gemini-3.6-flash` → `gemini-3.5-flash` → `gemini-3.8-flash`**, preventing single-model `503 UNAVAILABLE` or `429 RESOURCE_EXHAUSTED` stalls from hanging user requests.
- **Hybrid TF-IDF + Metadata Regulation RAG ([`regulation_rag.py`](agent-service/app/tools/regulation_rag.py)):** Combines `scikit-learn` bigram `TfidfVectorizer` cosine similarity over 16 curated legal articles (`citation_snippet`, `sanction_or_remedy`, `keywords`) with strict `ViolationCategory` + `LegalityStatus` filtering — preventing hallucinated or repealed regulations.
- **Multimodal Evidence Support:** Uploaded JPG, PNG, and PDF files (up to `4 MB`) are SHA-256 hashed and base64-encoded on the client, then passed as `Part.from_bytes(...)` to Gemini Vision; repeated uploads hit the in-memory SHA-256 cache with `0` extra token cost.

---

## Quickstart (30 Seconds)

### Prerequisites
- **Node.js `20+`** and **`npm`**
- **Python `3.11+`** and **`pip`**
- **Google AI Studio API Key** *(optional for the 2 one-click synthetic demos; required only for analyzing brand-new uploaded screenshots/PDFs)*

### 1. Clone & Start the Python Agent Service (`port 8001`)

```bash
git clone https://github.com/MahdiHbb1/buktitagih-agent.git
cd buktitagih-agent/agent-service

python -m pip install -e ".[dev]"

# Optional for live non-demo screenshot/PDF uploads & live Gemini Co-Pilot:
cp .env.example .env
# Edit .env and set GEMINI_API_KEY=<your_google_ai_studio_key>

uvicorn app.main:app --host 127.0.0.1 --port 8001
```

### 2. Start the Next.js 15 Workspace (`port 3000`)

In a second terminal from the repository root:

```bash
npm install
npm run build
npx next start -H 127.0.0.1 -p 3000
```

Open **`http://127.0.0.1:3000`** in your browser. Click either simulation card on the landing page to walk through the complete 3-step investigation & HITL pipeline immediately.

### Running Tests, Benchmark & Lint

```bash
# Backend unit & integration tests (31/31 tests)
cd agent-service
pytest tests/ -v

# Reproducible 24-case synthetic evaluation benchmark
python scripts/run_evaluation_benchmark.py

# Frontend lint & production build check (from repository root)
npm run lint
npm run build
```

For production deployment (**Next.js 15 PWA on Vercel + FastAPI Agent Service on Render/Railway/Cloud Run**), follow [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md).

---

## API Reference

FastAPI interactive Swagger UI is available at `http://127.0.0.1:8001/docs` when running locally.

| Method & Path | Description |
|---|---|
| `GET /health` | Runtime diagnostics (`gemini_api_configured`, `genai_sdk_installed`, `primary_model`, `rag_engine`, `rag_corpus_chunks`, `pii_redaction_stage`, `rate_limit_rpm`). |
| `GET /agent/demo-scenarios` | Lists the 2 zero-login, 100%-synthetic demo scenarios. |
| `POST /agent/cases/{case_id}/investigate` | Runs the 6-tool investigation pipeline (`stream: true` for SSE trace, or `stream: false` for JSON). |
| `GET /agent/cases/{case_id}` | Hydrates persisted SQLite case state, entities, guidance, drafts, and audit logs. |
| `POST /agent/cases/{case_id}/copilot` | Invokes the Hybrid RAG-backed Case Co-Pilot for legal explanations or HITL-safe draft edits. |
| `POST /agent/cases/{case_id}/execute` | Enforces Gate 1/2 verification (`409 Conflict` if invalid state), applies `[DISENSOR]` redaction, logs audit record, and executes sandbox email dispatch. |

---

## Repository Structure

```text
buktitagih-agent/
├── agent-service/                  # Python FastAPI 3-layer agentic backend
│   ├── app/
│   │   ├── agent/                  # 6-tool SSE orchestrator, HITL guard & Case Co-Pilot
│   │   ├── data/                   # OJK registry, 16-chunk legal corpus, synthetic demos
│   │   ├── prompts/                # Forensic Vision & Case Co-Pilot system prompts
│   │   ├── services/               # PII redactor, SQLite case_store, sandbox emailer
│   │   ├── tools/                  # Vision, OJK lookup, Timeline, Hybrid RAG, Guidance, Drafts
│   │   ├── main.py                 # FastAPI entrypoint + .env loader + /health diagnostics
│   │   └── schemas.py              # Pydantic v2 contracts
│   ├── scripts/                    # Reproducible 24-case synthetic evaluation benchmark
│   ├── tests/                      # 31 unit & integration pytest specs
│   ├── Dockerfile                  # Production Python container for Render / Railway / Cloud Run
│   └── pyproject.toml
├── app/                            # Next.js 15 App Router frontend ("Modern Legal Press" UI + PWA)
│   ├── cases/[caseId]/             # Guided 3-step horizontal workspace & CSS module
│   ├── components/                 # BrandLogo, Lucide BuktiIcons, ThemeToggle, Trace, HITL, Co-Pilot
│   ├── services/agentApi.ts        # Typed SSE client, Web Crypto SHA-256, base64 encoder
│   ├── globals.css                 # Light/Dark WCAG AA design tokens & self-hosted fonts
│   ├── layout.tsx                  # Self-hosted fonts & PWA manifest wiring
│   └── page.tsx                    # Zero-login anonymous batch upload & 1-click simulations
├── docs/
│   ├── adr/                        # 5 Architecture Decision Records (ADRs)
│   ├── badges/                     # Self-hosted flat-square SVG badges
│   ├── screenshots/                # Synthetic UI captures shown in README
│   ├── superpowers/                # V2 agentic architecture specs & implementation plans
│   ├── team/                       # Team brief & Archify architecture PNG
│   ├── DEPLOYMENT.md               # Vercel frontend + Python backend hosting guide
│   ├── evaluation-worksheet.md     # Measured 24-case benchmark & 10-run QA checklist
│   └── mentoring-synthesis.md      # Applied hackathon mentoring takeaways
├── public/
│   ├── favicon.svg
│   ├── logo-buktitagih.svg
│   ├── logo-buktitagih-dark.svg
│   └── manifest.json               # Web App Manifest (PWA)
├── .github/workflows/ci.yml        # Automated Pytest + ESLint/Next build CI
├── vercel.json                     # Vercel Next.js 15 deployment configuration
├── CHANGELOG.md
├── CONTRIBUTING.md
├── DESIGN.md                       # Verified color tokens, typography & brand specification
├── LICENSE                         # MIT License
└── PRODUCT.md                      # Product context & feature contracts
```

---

## Privacy & Safety Guarantees

- **Transparent Post-Extraction / Pre-Export PII Redaction (`UU PDP 27/2022`):** Vision analysis reads uploaded evidence context first; human-selected PII and Indonesian phone variants are then masked to `[DISENSOR]` across `final_pdf_data`, dispatched emails, persisted `draft_package` records, and **Salin Format Portal APPK OJK** exports (`0.0%` post-HITL leakage across 24 benchmark cases).
- **Public Endpoint Rate Limiting Without Login Friction:** Unauthenticated endpoints enforce a configurable per-IP sliding-window limit (`RATE_LIMIT_MAX_REQUESTS=60/min`) returning `HTTP 429` against burst spam while keeping the zero-login consumer workflow friction-free.
- **No Real Spam to Regulators:** Official domains (`@ojk.go.id`, `@polri.go.id`, `@komdigi.go.id`, `@kominfo.go.id`, `@afpi.or.id`) are automatically intercepted by `SandboxEmailDispatcher` and diverted to `demo-sandbox@buktitagih.local`.
- **No Real Victim Screenshots in Git:** `.gitignore` strictly blocks `.env` files, local SQLite `.db` stores, and real screenshot test directories.

---

<div align="center">
  Built with ❤️ for consumer protection and human-centered Agentic AI · Licensed under <a href="LICENSE">MIT</a>
</div>
