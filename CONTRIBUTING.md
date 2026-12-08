# Contributing to BuktiTagih AI (`buktitagih-agent`)

Thank you for contributing! This project follows a clean 2-track collaboration structure designed for fast, conflict-free delivery:

## 1. Team Ownership Split
- **AI & Backend Track (`agent-service/`):**
  - Gemini multimodal prompts & model cascade (`app/tools/vision_analyzer.py`)
  - Hybrid TF-IDF + metadata legal corpus & retriever (`app/data/regulations_corpus.json`, `app/tools/regulation_rag.py`)
  - Plain-language mitigation synthesis & Case Co-Pilot (`app/tools/guidance_synthesizer.py`, `app/agent/copilot.py`)
  - Mandatory HITL state machine, PII redactor, & pytest suite (`app/agent/orchestrator.py`, `tests/`)
- **Frontend & UX Track (`app/`, `public/`):**
  - Anonymous intake & client-side SHA-256 hashing (`app/page.tsx`, `app/services/agentApi.ts`)
  - Guided 3-step workspace & HITL Gate UI (`app/cases/[caseId]/`, `app/components/`)
  - Accessible design tokens & theme contrast (`DESIGN.md`, `app/globals.css`)

## 2. Branch & Conventional Commit Rules
Keep commits small, single-purpose, and formatted using Conventional Commits:
- `feat(scope): ...` — New capability or component
- `fix(scope): ...` — Bug fix
- `refactor(scope): ...` — Structural cleanup without behavior change
- `test(scope): ...` — Unit or integration test updates
- `docs(scope): ...` — Documentation, specs, or README updates
- `ci(scope): ...` — CI/CD workflow updates

## 3. Privacy & Security Hygiene (Mandatory)
- **Never commit real victim screenshots, real KTP data, or API keys** (`.env` files are gitignored).
- All examples, demos, and test fixtures must remain 100% synthetic.
- Regulator domains (`@ojk.go.id`, `@polri.go.id`, `@komdigi.go.id`, `@afpi.or.id`) must never be contacted directly during development or demos.

## 4. Pre-PR Verification Checklist
Run both suites locally before pushing:

```bash
# Backend checks (28 tests)
cd agent-service
python -m pytest tests/ -v

# Frontend checks (from repository root)
npm run lint
npm run build
```
