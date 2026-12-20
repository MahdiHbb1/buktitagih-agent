# BuktiTagih AI v2 — Product Context (`PRODUCT.md`)

- **Name:** BuktiTagih AI
- **Domain:** Consumer Debt-Collection Digital Forensics & Legal Complaint Assistant (Indonesia Fintech / Pinjaman Daring)
- **Target Audience:** Consumers facing abusive or illegal online loan debt collection, plus legal aid / competition evaluators.
- **Core Capabilities (No Login Required):**
  1. **Anonymous Batch Upload (3–10 evidences):** Computes client-side SHA-256 hashes immediately in the browser, stages raw files in IndexedDB, and uploads them as multipart (`app/kasus/baru/page.tsx`) or launches 2 one-click synthetic simulations (`Pinjol Ilegal Satgas PASTI` and `Fintech Legal Flooding OJK`).
  2. **Step 1 — Autonomous Investigation & Legal Mapping:** Adaptive 5-tool FastAPI agent verifies OJK legality, correlates multi-evidence timestamps (`>3x/day` flooding detection), retrieves Indonesian legal articles (`UU PDP`, `UU ITE`, `POJK 22/2023`, `KUHP`), and streams SSE traces cleanly.
  3. **Step 2 — Human Verification & PII Privacy Control (HITL Gate 1):** Users inspect blurry low-confidence (`<75%`) captures, correct extracted entity strings, and toggle `[DISENSOR]` redaction for sensitive personal data.
  4. **Step 3 — Draft Review, Case Co-Pilot & Safe Execution (HITL Gate 2):** Segmented preview of printable PDF chronology, regulator complaint email, and collector reply; optional revision via **Case Co-Pilot Drawer**; mandatory human approval button; and automatic sandbox diversion (`demo-sandbox@buktitagih.local`) for official regulator domains.
