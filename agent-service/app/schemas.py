"""Shared Pydantic v2 contracts for Vaultmark v2 Agent Service."""

from __future__ import annotations

from datetime import datetime, timezone
from enum import Enum
from typing import Literal

from pydantic import BaseModel, Field


class ViolationCategory(str, Enum):
    """Supported debt-collection violation categories."""

    NORMAL = "NORMAL"
    HARASSMENT = "HARASSMENT"
    THREAT = "THREAT"
    DATA_EXPOSURE = "DATA_EXPOSURE"
    SPAM = "SPAM"


class SeverityLevel(str, Enum):
    """Severity rating assigned to an evidence item."""

    LOW = "LOW"
    MEDIUM = "MEDIUM"
    HIGH = "HIGH"


class LegalityStatus(str, Enum):
    """OJK / Satgas PASTI legality classification for suspected lender."""

    LEGAL_OJK = "LEGAL_OJK"
    ILEGAL_TERIDENTIFIKASI = "ILEGAL_TERIDENTIFIKASI"
    TIDAK_TERDAFTAR = "TIDAK_TERDAFTAR"


class CaseStatus(str, Enum):
    """Explicit HITL workflow states guarding external action execution."""

    INVESTIGATING = "INVESTIGATING"
    AWAITING_VERIFICATION = "AWAITING_VERIFICATION"
    AWAITING_APPROVAL = "AWAITING_APPROVAL"
    REVISION_REQUESTED = "REVISION_REQUESTED"
    EXECUTED = "EXECUTED"
    REJECTED = "REJECTED"


EntityType = Literal[
    "actor",
    "victim",
    "date_time",
    "phone_number",
    "organization",
    "location",
    "key_event",
]


class EvidenceInput(BaseModel):
    """Single uploaded evidence item passed to the vision analyzer."""

    evidence_id: str = Field(min_length=1, max_length=128)
    file_name: str = Field(min_length=1, max_length=255)
    mime_type: str = Field(min_length=1, max_length=100)
    sha256: str = Field(min_length=64, max_length=64)
    raw_text: str | None = Field(default=None, max_length=12_000)
    content_base64: str | None = Field(default=None, max_length=8_000_000)


class EvidenceUploadMeta(BaseModel):
    """Small JSON metadata accompanying a validated multipart evidence upload."""

    evidence_id: str = Field(min_length=1, max_length=128)
    file_name: str = Field(min_length=1, max_length=255)
    mime_type: str = Field(default="", max_length=100)
    sha256: str | None = Field(default=None, min_length=64, max_length=64)


class EntityItem(BaseModel):
    """Structured entity extracted from an evidence item."""

    entity_type: EntityType
    entity_value: str = Field(min_length=1)
    confidence: int = Field(ge=0, le=100)
    is_pii_redacted: bool = False
    verified_by_human: bool = False
    original_value: str | None = None
    evidence_id: str | None = None


class RegulationChunk(BaseModel):
    """Grounded legal citation retrieved from the hybrid regulation RAG corpus."""

    chunk_id: str = Field(min_length=1)
    law: str = Field(min_length=1)
    article: str = Field(min_length=1)
    note: str = Field(min_length=1)
    citation_snippet: str = ""
    sanction_or_remedy: str = ""
    applicable_categories: list[ViolationCategory] = Field(default_factory=list)
    applies_to_legality: list[LegalityStatus] = Field(default_factory=list)
    keywords: list[str] = Field(default_factory=list)
    relevance_score: float = 0.0
    match_reason: str = ""


class EvidenceAnalysis(BaseModel):
    """Analysis result for one piece of collection evidence."""

    evidence_id: str = Field(min_length=1)
    category: ViolationCategory
    severity: SeverityLevel
    reason: str = Field(min_length=1)
    confidence: int = Field(ge=0, le=100)
    entities: list[EntityItem] = Field(default_factory=list)
    regulation_reference: list[RegulationChunk] = Field(default_factory=list)
    needs_human_verification: bool = False
    status: Literal["success", "error"] = "success"


class LegalityResult(BaseModel):
    """Result from checking suspected lender names against OJK / Satgas PASTI data."""

    query_names: list[str]
    matched_name: str | None = None
    status: LegalityStatus
    is_synthetic_demo: bool = False
    recommended_channels: list[str]
    rationale: str


class TimelineEvent(BaseModel):
    """Chronologically ordered evidence summary entry."""

    evidence_id: str
    iso_date: str | None = None
    raw_date_label: str | None = None
    category: ViolationCategory
    severity: SeverityLevel
    confidence: int = Field(ge=0, le=100)


class TimelineFinding(BaseModel):
    """Cross-evidence correlation output including daily contact frequency."""

    ordered_events: list[TimelineEvent]
    contacts_per_day: dict[str, int]
    max_contacts_per_day: int = 0
    flooding_detected: bool = False
    out_of_hours_detected: bool = False
    cross_evidence_flags: list[str] = Field(default_factory=list)
    needs_human_verification_ids: list[str] = Field(default_factory=list)
    unique_organizations: list[str] = Field(default_factory=list)
    unique_actors: list[str] = Field(default_factory=list)
    unique_phone_numbers: list[str] = Field(default_factory=list)


class MitigationStep(BaseModel):
    """Immediate consumer safety / digital hygiene step tailored to case findings."""

    priority: Literal["SEGERA", "PENTING", "PENCEGAHAN"]
    title: str
    action_detail: str


class NextStepAction(BaseModel):
    """Ordered external reporting or legal escalation step."""

    step_order: int = Field(ge=1)
    channel_name: str
    contact_or_portal: str
    what_to_send: str
    why_this_channel: str


class CaseGuidance(BaseModel):
    """Plain-language interpretation, mitigation plan, and next steps grounded in RAG findings."""

    risk_level: Literal["KRITIS", "TINGGI", "SEDANG", "RENDAH"]
    plain_summary: str
    key_violations_explained: list[str] = Field(default_factory=list)
    immediate_mitigation: list[MitigationStep] = Field(default_factory=list)
    next_steps: list[NextStepAction] = Field(default_factory=list)
    safety_boundaries: list[str] = Field(default_factory=list)
    generated_by: Literal["gemini", "grounded-deterministic"] = "grounded-deterministic"


class DraftPackage(BaseModel):
    """Layer 3 generated drafts awaiting Human-in-the-Loop approval."""

    pdf_summary_title: str
    pdf_chronology: str
    email_recipient_channel: str
    email_subject: str
    email_body: str
    reply_draft_to_collector: str
    pii_candidates: list[str] = Field(default_factory=list)


class HitlVerifyPayload(BaseModel):
    """Human verification and PII redaction payload submitted at HITL Gate 1."""

    redacted_entity_values: list[str] = Field(default_factory=list)
    edited_entities: list[EntityItem] = Field(default_factory=list)
    held_evidence_ids: list[str] = Field(default_factory=list)
    reviewer_note: str | None = None


class HitlApprovalPayload(BaseModel):
    """Explicit human decision submitted at HITL Gate 1 & Gate 2."""

    decision: Literal["APPROVED", "REVISED", "REJECTED"]
    confirm_facts: bool = False
    confirm_privacy: bool = False
    confirm_sandbox: bool = False
    recipient_email: str | None = Field(default=None, max_length=254)
    redacted_entity_values: list[str] = Field(default_factory=list, max_length=100)
    edited_entities: list[EntityItem] = Field(default_factory=list, max_length=100)
    reviewer_note: str | None = Field(default=None, max_length=1000)


class AuditRecord(BaseModel):
    """Immutable audit log of a Human-in-the-Loop decision."""

    case_id: str
    gate_name: str
    decision: Literal["APPROVED", "REVISED", "REJECTED"]
    redacted_count: int = 0
    decided_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    reviewer_note: str | None = None
    actor: str = "human:pelapor-anonim"
    action: str = ""
    result: str = ""
    document_hash: str | None = None
