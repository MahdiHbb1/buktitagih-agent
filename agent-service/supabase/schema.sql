-- BuktiTagih AI v2 — Normalized PostgreSQL / Supabase Schema
-- Covers PRD Section 7 & ADR-001/ADR-004 (Decimal(5,2) confidence fix + HITL audit trail)

CREATE TABLE IF NOT EXISTS cases (
    case_id TEXT PRIMARY KEY,
    status TEXT NOT NULL,
    suspected_org TEXT,
    ojk_legality_status TEXT,
    recommended_channel TEXT,
    payload_json JSONB NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS evidence (
    evidence_id TEXT NOT NULL,
    case_id TEXT NOT NULL REFERENCES cases(case_id) ON DELETE CASCADE,
    file_name TEXT NOT NULL,
    mime_type TEXT NOT NULL,
    sha256 CHAR(64) NOT NULL,
    file_path TEXT,
    raw_text TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (case_id, evidence_id)
);

CREATE TABLE IF NOT EXISTS extracted_entities (
    id BIGSERIAL PRIMARY KEY,
    case_id TEXT NOT NULL REFERENCES cases(case_id) ON DELETE CASCADE,
    evidence_id TEXT NOT NULL,
    entity_type TEXT NOT NULL,
    entity_value TEXT NOT NULL,
    confidence NUMERIC(5, 2) NOT NULL,
    is_pii_redacted BOOLEAN NOT NULL DEFAULT FALSE,
    verified_by_human BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE IF NOT EXISTS agent_runs (
    run_id BIGSERIAL PRIMARY KEY,
    case_id TEXT NOT NULL REFERENCES cases(case_id) ON DELETE CASCADE,
    plan_steps JSONB NOT NULL DEFAULT '[]'::jsonb,
    status TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS agent_steps (
    id BIGSERIAL PRIMARY KEY,
    case_id TEXT NOT NULL REFERENCES cases(case_id) ON DELETE CASCADE,
    step_order INTEGER NOT NULL,
    event_type TEXT NOT NULL,
    tool_name TEXT,
    detail TEXT,
    summary TEXT,
    duration_ms INTEGER,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS analyses (
    id BIGSERIAL PRIMARY KEY,
    case_id TEXT NOT NULL REFERENCES cases(case_id) ON DELETE CASCADE,
    evidence_id TEXT NOT NULL,
    category TEXT NOT NULL,
    severity TEXT NOT NULL,
    reason TEXT NOT NULL,
    confidence NUMERIC(5, 2) NOT NULL,
    needs_human_verification BOOLEAN NOT NULL DEFAULT FALSE,
    status TEXT NOT NULL DEFAULT 'success'
);

CREATE TABLE IF NOT EXISTS drafts (
    case_id TEXT PRIMARY KEY REFERENCES cases(case_id) ON DELETE CASCADE,
    pdf_summary_title TEXT NOT NULL,
    pdf_chronology TEXT NOT NULL,
    email_recipient_channel TEXT NOT NULL,
    email_subject TEXT NOT NULL,
    email_body TEXT NOT NULL,
    reply_draft_to_collector TEXT NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS approval_logs (
    id BIGSERIAL PRIMARY KEY,
    case_id TEXT NOT NULL REFERENCES cases(case_id) ON DELETE CASCADE,
    gate_name TEXT NOT NULL,
    decision TEXT NOT NULL,
    redacted_count INTEGER NOT NULL DEFAULT 0,
    reviewer_note TEXT,
    actor TEXT NOT NULL DEFAULT 'human:pelapor-anonim',
    action TEXT NOT NULL DEFAULT '',
    result TEXT NOT NULL DEFAULT '',
    document_hash TEXT,
    decided_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Forward-compatible migration for existing databases created before audit fields were added
ALTER TABLE approval_logs ADD COLUMN IF NOT EXISTS actor TEXT NOT NULL DEFAULT 'human:pelapor-anonim';
ALTER TABLE approval_logs ADD COLUMN IF NOT EXISTS action TEXT NOT NULL DEFAULT '';
ALTER TABLE approval_logs ADD COLUMN IF NOT EXISTS result TEXT NOT NULL DEFAULT '';
ALTER TABLE approval_logs ADD COLUMN IF NOT EXISTS document_hash TEXT;

CREATE TABLE IF NOT EXISTS regulations (
    chunk_id TEXT PRIMARY KEY,
    law TEXT NOT NULL,
    article TEXT NOT NULL,
    note TEXT NOT NULL,
    citation_snippet TEXT NOT NULL DEFAULT '',
    sanction_or_remedy TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS legality_registry (
    id BIGSERIAL PRIMARY KEY,
    entity_name TEXT NOT NULL,
    company_name TEXT,
    legality_status TEXT NOT NULL,
    is_synthetic_demo BOOLEAN NOT NULL DEFAULT FALSE,
    snapshot_updated_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_cases_updated_at ON cases (updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_evidence_sha256 ON evidence (sha256);
CREATE INDEX IF NOT EXISTS idx_approval_logs_case_id ON approval_logs (case_id);
