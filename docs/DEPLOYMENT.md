# Deployment Guide — BuktiTagih AI v2

Architecture: **Next.js 15 PWA frontend** (Vercel) + **Python FastAPI agent-service** (Render / Railway / Google Cloud Run) + optional **Supabase PostgreSQL**. Target: publicly reachable, zero-login, active through 30 Jan 2027.

## 1. Environment Variables

### Frontend (Vercel Project Settings)

| Variable | Example | Notes |
|---|---|---|
| `NEXT_PUBLIC_AGENT_API_URL` | `https://buktitagih-agent.onrender.com` | Public base URL of the FastAPI service (browser `fetch`). |

### Agent Service (Backend host)

| Variable | Required | Notes |
|---|---|---|
| `ALLOWED_ORIGINS` | Yes | Comma-separated frontend origins, e.g. `https://buktitagih.vercel.app`. Include a preview URL only if needed. |
| `GEMINI_API_KEY` | Optional | Demos work without a key via cached synthetic analyses + deterministic fallback. Set for fresh uploads / live Co-Pilot. |
| `GEMINI_PRIMARY_MODEL` | No | Default `gemini-3.5-flash-lite`. |
| `GEMINI_FALLBACK_MODEL` | No | Default `gemini-3.6-flash`. |
| `GEMINI_MODEL_CASCADE` | No | Default `gemini-3.5-flash,gemini-3.8-flash`. |
| `DATABASE_URL` | No | Supabase Session/Transaction Pooler URI. When empty, SQLite is used at `agent-service/data/cases.db`. |
| `SUPABASE_URL` / `SUPABASE_SERVICE_ROLE_KEY` | No | Server-side metadata only; never expose to the browser. |
| `RATE_LIMIT_MAX_REQUESTS` | No | Default `60` requests per IP per window. |
| `RATE_LIMIT_WINDOW_SECONDS` | No | Default `60` seconds. |
| `RESEND_API_KEY` | No | Optional; official regulator domains are always diverted to sandbox and never sent through Resend. |
| `SANDBOX_ALLOWED_RECIPIENTS` | No | Default `demo-sandbox@buktitagih.local`. |

## 2. Deploy the Agent Service (Render Web Service / Cloud Run)

1. Build command: `pip install -e .` inside `agent-service/`.
2. Start command: `uvicorn app.main:app --host 0.0.0.0 --port $PORT` (Render) or `--port 8080` (Cloud Run).
3. Health check path: `/health`.
4. Set environment variables above. Add `ALLOWED_ORIGINS` with the exact Vercel production URL.
5. For persistent storage on ephemeral hosts (Render free/Cloud Run), configure Supabase:
   - Create a Supabase project.
   - Run `agent-service/supabase/schema.sql` in the SQL editor (or let `PostgresCaseStore` apply it on startup).
   - Set `DATABASE_URL` to the pooler connection string.
6. Verify `GET https://<backend>/health` returns `status: ok`, `rag_corpus_chunks: 16`, and the expected `storage_backend` (`postgresql` or `sqlite`).

> SSE note: keep the host on a platform that supports long-lived streaming responses (Render or Cloud Run). Avoid serverless Python functions for the agent service (bundle size, timeout, ephemeral SQLite).

## 3. Deploy the Frontend (Vercel)

1. Import the repository in Vercel; framework preset **Next.js**, root directory repository root.
2. Set `NEXT_PUBLIC_AGENT_API_URL` to the backend HTTPS URL.
3. Build command `npm run build`, output handled automatically by Next.js.
4. After deployment, confirm:
   - Landing page loads with both 1-click demo cards (requires backend reachable).
   - `manifest.json`, `sw.js`, and `/icons/icon-192.png` return `200`.
   - No mixed-content warnings (backend must be HTTPS).
   - Service worker registers and the app is installable ("Tambahkan ke Layar Utama").

## 4. Sandbox & Safety Checklist

- `/execute` returns `HTTP 409` until Gate 1/2 state is valid; terminal cases remain locked.
- Sending to `@ojk.go.id`, `@polri.go.id`, `@komdigi.go.id`, `@kominfo.go.id`, or `@afpi.or.id` is diverted to `demo-sandbox@buktitagih.local` with `sandbox_diverted: true`.
- PII selected at Gate 1/2 is replaced with `[DISENSOR]` in persisted `draft_package`, `final_pdf_data`, and the email body/receipt; restored Gate 1 selections persist across reloads.
- Rate limiter protects public endpoints; `/health`, `/docs`, `/openapi.json` are exempt.

## 5. Post-Deploy QA

```bash
# Backend
cd agent-service && pytest tests/ -v   # expect 34 passed

# Frontend
npm run lint
npm run build
```

Manual QA: run both 1-click demos, edit one entity + toggle PII at Gate 1, verify the preview updates on PDF/email/reply tabs, save Gate 1, approve Gate 2, confirm the receipt + audit trail (timestamp/actor/action/result/document hash), print PDF, and check the browser console for 0 errors.
