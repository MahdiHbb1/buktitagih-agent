# ADR-005: Gemini Model Cascade, SHA-256 Cache & Strategi Deploy Hybrid Vercel

- **Status:** Accepted
- **Tanggal:** 2026-12-13
- **Konteks:** Pada live demo kompetisi 10 menit, kegagalan jaringan atau *rate-limit* (`429 RESOURCE_EXHAUSTED` / `503 UNAVAILABLE`) dari satu model AI dapat menggagalkan demonstrasi. Selain itu, proyek harus bisa di-deploy publik dengan biaya terjangkau/gratis dan aktif hingga 30 Januari 2027.

## Pilihan Arsitektur Deploy
1. **Full Monolith Vercel Serverless (Frontend + Python Serverless di Vercel):**
   - Vercel memang mendukung Python Functions (`api/*.py`), **namun** paket `agent-service` memakai `scikit-learn` + `numpy` + `google-genai` + SQLite lokal `cases.db` + **Server-Sent Events (`SSE`) streaming**. Di Vercel Serverless biasa, bundle Python rawan menyentuh batas ukuran `250 MB` jika menyertakan wheel sains berat, SQLite di `/tmp` bersifat *ephemeral* (hilang antar cold-start), dan fungsi Serverless standar punya batas timeout ketat.
2. **Arsitektur Terpisah / Hybrid (Dipilih):**
   - **Frontend Web (`Next.js 15` + PWA) → Vercel:** Nol konfigurasi rumit, CDN global cepat, mendukung Next.js App Router secara native.
   - **Backend Agent Service (`FastAPI Python`) → Render / Railway / Google Cloud Run:** Menjaga koneksi SSE jangka panjang tetap stabil, memuat `scikit-learn` + `google-genai` tanpa kendala bundle serverless, dan mendukung disk persisten (`SQLite` volume atau `PostgreSQL/Supabase`).

## Keputusan Ketahanan AI & Cache
- **Client-side SHA-256 + Server Cache:** Berkas bukti di-hash `SHA-256` di browser lewat Web Crypto API; pengunggahan ulang berkas yang sama dan skenario demo 1-klik langsung mengenai cache di server (`0` pemanggilan token tambahan).
- **Gemini Fast-Failover Cascade:** `GoogleGenAIClient` disetel `HttpOptions(timeout=15_000, retry_options=HttpRetryOptions(attempts=1))` dan melakukan failover otomatis lintas `gemini-3.5-flash-lite` → `gemini-3.6-flash` → `gemini-3.5-flash` → `gemini-3.8-flash` bila terkena `429/503`. Jika semua model tidak tersedia, sistem menurunkan ke fallback deterministik tanpa menjatuhkan aplikasi.

## Konsekuensi
- **Positif:** Frontend mendapat kestabilan CDN Vercel sekaligus mempertahankan arsitektur agentic Python yang cepat, persisten, dan siap SSE.
- **Kebutuhan Operasional:** Rekan tim cukup menyetel variabel lingkungan `NEXT_PUBLIC_AGENT_API_URL` di Vercel dan `ALLOWED_ORIGINS` (URL Vercel produksi) + `GEMINI_API_KEY` di host backend Python (detail lengkap di [`docs/DEPLOYMENT.md`](../DEPLOYMENT.md)).
