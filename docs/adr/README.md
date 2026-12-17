# Architecture Decision Records (ADRs) — BuktiTagih AI v2

Kumpulan Architecture Decision Records (ADR) ini mendokumentasikan pilihan arsitektur inti pada **BuktiTagih AI v2** untuk menghadapi tinjauan teknis dan sesi tanya-jawab (*Code Ownership*) **Tech League 2026 GDGoC IPB**.

| ID | Keputusan Arsitektur | Status | Dampak Utama |
|---|---|---|---|
| [ADR-001](./ADR-001-six-tool-agentic-orchestrator.md) | 6-Tool Autonomous Orchestrator & Pemisahan AI vs Deterministik | Accepted | Mencegah halusinasi perhitungan/regulasi; menyediakan live SSE trace nyata |
| [ADR-002](./ADR-002-hybrid-tfidf-metadata-rag.md) | Hybrid TF-IDF + Metadata Regulation RAG (16 Pasal Hukum RI) | Accepted | Sitasi hukum terverifikasi (`POJK 22/2023`, `UU PDP 27/2022`, `UU ITE 1/2024`) tanpa halusinasi |
| [ADR-003](./ADR-003-anonymous-session-zero-login.md) | Sesi Anonim Tanpa Login Wall + Rate Limiting Publik | Accepted | Melindungi privasi korban panik, lolos syarat zero-login juri/voting, & tahan spam |
| [ADR-004](./ADR-004-two-gate-hitl-and-pii-redaction.md) | Dua Gerbang HITL (`HTTP 409` Guard), Transparansi PII UU PDP, & Sandbox | Accepted | 0% kebocoran PII pasca-sensor (`[DISENSOR]`) & 0 spam ke instansi pemerintah |
| [ADR-005](./ADR-005-gemini-cascade-sha256-cache-and-deployment.md) | Gemini Model Cascade + SHA-256 Cache & Strategi Deploy Hybrid Vercel | Accepted | Bebas macet `429/503`, hemat token, dan siap deploy gratis/murah sampai pasca-Awarding |
