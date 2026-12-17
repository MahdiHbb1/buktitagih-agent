/**
 * Typed client for BuktiTagih AI v2 Python FastAPI Agent Service.
 * Mirrors contracts in agent-service/app/schemas.py.
 */

export type ViolationCategory = 'NORMAL' | 'HARASSMENT' | 'THREAT' | 'DATA_EXPOSURE' | 'SPAM';
export type SeverityLevel = 'LOW' | 'MEDIUM' | 'HIGH';
export type LegalityStatus = 'LEGAL_OJK' | 'ILEGAL_TERIDENTIFIKASI' | 'TIDAK_TERDAFTAR';
export type CaseStatus =
  | 'INVESTIGATING'
  | 'AWAITING_VERIFICATION'
  | 'AWAITING_APPROVAL'
  | 'REVISION_REQUESTED'
  | 'EXECUTED'
  | 'REJECTED';

export type EntityType =
  | 'actor'
  | 'victim'
  | 'date_time'
  | 'phone_number'
  | 'organization'
  | 'location'
  | 'key_event';

export interface EvidenceInputPayload {
  evidence_id: string;
  file_name: string;
  mime_type: string;
  sha256: string;
  file_path?: string | null;
  raw_text?: string | null;
  content_base64?: string | null;
}

export interface EntityItem {
  entity_type: EntityType;
  entity_value: string;
  confidence: number;
  is_pii_redacted?: boolean;
  verified_by_human?: boolean;
  original_value?: string | null;
  evidence_id?: string | null;
}

export interface RegulationChunk {
  chunk_id: string;
  law: string;
  article: string;
  note: string;
  citation_snippet?: string;
  sanction_or_remedy?: string;
  applicable_categories: ViolationCategory[];
  applies_to_legality: LegalityStatus[];
  relevance_score?: number;
  match_reason?: string;
}

export interface MitigationStep {
  priority: 'SEGERA' | 'PENTING' | 'PENCEGAHAN';
  title: string;
  action_detail: string;
}

export interface NextStepAction {
  step_order: number;
  channel_name: string;
  contact_or_portal: string;
  what_to_send: string;
  why_this_channel: string;
}

export interface CaseGuidance {
  risk_level: 'KRITIS' | 'TINGGI' | 'SEDANG' | 'RENDAH';
  plain_summary: string;
  key_violations_explained: string[];
  immediate_mitigation: MitigationStep[];
  next_steps: NextStepAction[];
  safety_boundaries: string[];
  generated_by: 'gemini' | 'grounded-deterministic';
}

export interface EvidenceAnalysis {
  evidence_id: string;
  category: ViolationCategory;
  severity: SeverityLevel;
  reason: string;
  confidence: number;
  entities: EntityItem[];
  regulation_reference: RegulationChunk[];
  needs_human_verification: boolean;
  status: 'success' | 'error';
}

export interface LegalityResult {
  query_names: string[];
  matched_name: string | null;
  status: LegalityStatus;
  is_synthetic_demo: boolean;
  recommended_channels: string[];
  rationale: string;
}

export interface TimelineEvent {
  evidence_id: string;
  iso_date: string | null;
  raw_date_label: string | null;
  category: ViolationCategory;
  severity: SeverityLevel;
  confidence: number;
}

export interface TimelineFinding {
  ordered_events: TimelineEvent[];
  contacts_per_day: Record<string, number>;
  max_contacts_per_day: number;
  flooding_detected: boolean;
  cross_evidence_flags: string[];
  needs_human_verification_ids: string[];
  unique_organizations: string[];
  unique_actors: string[];
  unique_phone_numbers: string[];
}

export interface DraftPackage {
  pdf_summary_title: string;
  pdf_chronology: string;
  email_recipient_channel: string;
  email_subject: string;
  email_body: string;
  reply_draft_to_collector: string;
  pii_candidates: string[];
}

export interface AuditRecord {
  case_id: string;
  gate_name: string;
  decision: 'APPROVED' | 'REVISED' | 'REJECTED';
  redacted_count: number;
  decided_at: string;
  reviewer_note?: string | null;
  actor?: string;
  action?: string;
  result?: string;
  document_hash?: string | null;
}

export interface ExecutionReceipt {
  http_status: number;
  mode: string;
  message_id: string;
  recipient: string;
  requested_recipient?: string | null;
  sandbox_diverted: boolean;
  subject: string;
  body: string;
  dispatched_at: string;
}

export interface TraceEvent {
  event: string;
  timestamp: string;
  case_id?: string;
  steps?: string[];
  tool_name?: string;
  detail?: string;
  duration_ms?: number;
  summary?: string;
  branch?: string;
  recommended_channels?: string[];
  rationale?: string;
  pii_candidates?: string[];
  status?: CaseStatus;
  needs_human_verification_ids?: string[];
  message?: string;
}

export interface GateOneRedactionState {
  redacted_entity_values: string[];
  held_evidence_ids: string[];
  saved_at?: string;
}

export interface CaseRecord {
  case_id: string;
  status: CaseStatus;
  evidences: EvidenceInputPayload[];
  plan_steps: string[];
  trace_events: TraceEvent[];
  analyses: EvidenceAnalysis[];
  legality: LegalityResult;
  timeline: TimelineFinding & { held_evidence_ids?: string[] };
  regulations: RegulationChunk[];
  guidance?: CaseGuidance | null;
  draft_package: DraftPackage;
  audit_logs: AuditRecord[];
  execution_receipt: ExecutionReceipt | null;
  final_pdf_data: Record<string, unknown> | null;
  gate_one_redaction?: GateOneRedactionState | null;
}

export interface DemoScenario {
  scenario_id: string;
  title: string;
  description: string;
  is_synthetic_demo: boolean;
  evidences: EvidenceInputPayload[];
}

export interface CopilotResponse {
  case_id: string;
  status: CaseStatus;
  draft_updated: boolean;
  reply: string;
  draft_package: DraftPackage;
  audit_logs: AuditRecord[];
}

export interface HitlVerifyRequest {
  redacted_entity_values: string[];
  edited_entities: EntityItem[];
  held_evidence_ids: string[];
  reviewer_note?: string | null;
}

export interface HitlApprovalRequest {
  decision: 'APPROVED' | 'REJECTED';
  recipient_email?: string | null;
  redacted_entity_values: string[];
  edited_entities: EntityItem[];
  reviewer_note?: string | null;
}

const AGENT_API_BASE = (
  process.env.NEXT_PUBLIC_AGENT_API_URL || 'http://127.0.0.1:8001'
).replace(/\/+$/, '');

export async function computeSha256Hex(file: File): Promise<string> {
  const buffer = await file.arrayBuffer();
  const hashBuffer = await crypto.subtle.digest('SHA-256', buffer);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
}

export async function readTextSnippetIfPlain(file: File): Promise<string | null> {
  if (file.type === 'text/plain' || /\.txt$/i.test(file.name)) {
    const text = await file.text();
    return text.slice(0, 6000);
  }
  return `Bukti gambar/dokumen terlampir: ${file.name} (${file.type || 'unknown'})`;
}

export async function readFileAsBase64(file: File, maxBytes = 4 * 1024 * 1024): Promise<string | null> {
  if (file.type === 'text/plain' || /\.txt$/i.test(file.name)) {
    return null;
  }
  if (file.size > maxBytes) {
    return null;
  }
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result || null);
    };
    reader.onerror = () => resolve(null);
    reader.readAsDataURL(file);
  });
}

export async function listDemoScenarios(): Promise<DemoScenario[]> {
  const res = await fetch(`${AGENT_API_BASE}/agent/demo-scenarios`, {
    cache: 'no-store',
  });
  if (!res.ok) {
    throw new Error(`Gagal memuat skenario demo (HTTP ${res.status})`);
  }
  return res.json();
}

export async function getCase(caseId: string): Promise<CaseRecord> {
  const res = await fetch(`${AGENT_API_BASE}/agent/cases/${encodeURIComponent(caseId)}`, {
    cache: 'no-store',
  });
  if (!res.ok) {
    const detail = await res.text();
    throw new Error(detail || `Kasus tidak ditemukan (HTTP ${res.status})`);
  }
  return res.json();
}

export async function investigateCaseStream(
  caseId: string,
  payload: { evidences?: EvidenceInputPayload[]; demo_scenario_id?: string | null },
  onEvent: (event: TraceEvent) => void,
): Promise<CaseRecord> {
  const res = await fetch(
    `${AGENT_API_BASE}/agent/cases/${encodeURIComponent(caseId)}/investigate`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...payload, stream: true }),
    },
  );

  if (!res.ok || !res.body) {
    const errText = await res.text();
    throw new Error(errText || `Gagal menjalankan investigasi agen (HTTP ${res.status})`);
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder('utf-8');
  let buffer = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    const blocks = buffer.split('\n\n');
    buffer = blocks.pop() ?? '';

    for (const block of blocks) {
      const lines = block.split('\n');
      let dataLine = '';
      for (const line of lines) {
        if (line.startsWith('data: ')) {
          dataLine += line.slice(6);
        }
      }
      if (dataLine) {
        try {
          const parsed = JSON.parse(dataLine) as TraceEvent;
          onEvent(parsed);
        } catch {
          // Ignore malformed SSE chunk
        }
      }
    }
  }

  return getCase(caseId);
}

export async function askCopilot(caseId: string, message: string): Promise<CopilotResponse> {
  const res = await fetch(
    `${AGENT_API_BASE}/agent/cases/${encodeURIComponent(caseId)}/copilot`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message }),
    },
  );
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(errText || `Case Co-Pilot gagal merespons (HTTP ${res.status})`);
  }
  return res.json();
}

export async function verifyCaseGateOne(
  caseId: string,
  payload: HitlVerifyRequest,
): Promise<CaseRecord> {
  const res = await fetch(
    `${AGENT_API_BASE}/agent/cases/${encodeURIComponent(caseId)}/verify`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    },
  );
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(errText || `Verifikasi Gate 1 ditolak (HTTP ${res.status})`);
  }
  return res.json();
}

export async function executeCaseApproval(
  caseId: string,
  payload: HitlApprovalRequest,
): Promise<CaseRecord> {
  const res = await fetch(
    `${AGENT_API_BASE}/agent/cases/${encodeURIComponent(caseId)}/execute`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    },
  );
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(errText || `Eksekusi HITL ditolak (HTTP ${res.status})`);
  }
  return res.json();
}
