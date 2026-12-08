# Changelog

All notable changes to **BuktiTagih AI** (`MahdiHbb1/buktitagih-agent`) are documented in this file.

## [2.0.0] - 2026-12-08

### Added
- **3-Layer Autonomous Agent Service (`agent-service/`):** FastAPI + Pydantic v2 pipeline executing 6 traced tools via Server-Sent Events (`analyze_evidence_vision`, `check_ojk_legality`, `correlate_case_timeline`, `retrieve_regulations`, `synthesize_case_guidance`, `prepare_complaint_plan`).
- **Hybrid TF-IDF + Metadata Regulation RAG:** Expanded 16-chunk grounded Indonesian fintech legal corpus covering `POJK No. 22/2023`, `POJK No. 10/2022`, `UU PDP No. 27/2022`, `UU ITE No. 1/2024`, `UU P2SK No. 4/2023`, `KUHP`, and `Kode Etik AFPI`.
- **Resilient Multimodal Vision Analyzer:** Direct base64 upload support (`Part.from_bytes`), client-side + server-side SHA-256 deduplication, unreadable evidence safeguard (`confidence <= 20` -> HITL Gate 1 escalation), and fast fail-over (`HttpRetryOptions(attempts=1)`) across active Gemini models (`gemini-3.5-flash-lite`, `gemini-3.6-flash`, `gemini-3.5-flash`, `gemini-3.8-flash`).
- **Plain-Language Guidance & Mitigation (`CaseGuidance`):** Risk classification (`KRITIS`/`TINGGI`/`SEDANG`/`RENDAH`), immediate digital safety actions, explicit non-action boundaries, and official reporting steps (`Satgas PASTI OJK`, `APPK OJK 157`, `Patroli Siber Polri & Komdigi`, `AFPI`, `LBH`).
- **Mandatory 2-Gate HITL & Sandbox Guard:** HTTP `409 Conflict` enforcement on unapproved executions, granular `[DISENSOR]` PII redaction across PDFs & emails, immutable SQLite audit trail, and automatic sandbox diversion (`demo-sandbox@buktitagih.local`) for official regulator domains.
- **RAG-Backed Case Co-Pilot Drawer:** Context-aware interactive assistant for legal Q&A, mitigation clarification, and safe draft revisions while keeping external dispatch locked.
- **Modern Legal Press UI & Custom Monogram B Brand:** Zero-login anonymous onboarding, 2 one-click 100%-synthetic simulation scenarios, guided 3-step horizontal workspace stepper, WCAG AA Light & Dark theme toggle, self-hosted variable typography (`Source Serif 4`, `Public Sans`, `JetBrains Mono`), and custom `100/100` SVG Monogram B mark.

### Changed
- Retired legacy `Bob` / IBM Granite branding in favor of **Case Co-Pilot** (`google-genai`).
- Fixed Chromium `overflow-x: hidden` scroll locking via `overflow-x: clip`.
- Excluded `.next/` build artifacts and sensitive test image archives from version control.

### Verified
- `28/28` automated Python `pytest` cases passing in `agent-service/tests/`.
- `0` ESLint warnings/errors and clean `next build` production compilation.
- Live Google AI Studio E2E check (`gemini-3.5-flash-lite` + Hybrid RAG + Co-Pilot) and live Chrome E2E walkthrough with zero console or network errors.
