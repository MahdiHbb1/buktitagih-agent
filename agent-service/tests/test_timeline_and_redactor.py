from app.schemas import EntityItem, EvidenceAnalysis, SeverityLevel, ViolationCategory
from app.services.redactor import redact_dict, redact_text
from app.tools.timeline_correlator import correlate_case_timeline


def _make_analysis(
    evidence_id: str,
    date_str: str,
    category: ViolationCategory = ViolationCategory.NORMAL,
    severity: SeverityLevel = SeverityLevel.LOW,
    confidence: int = 90,
    org: str | None = "PinjamAman Resmi",
    actor: str | None = None,
    phone: str | None = None,
) -> EvidenceAnalysis:
    entities = [
        EntityItem(entity_type="date_time", entity_value=date_str, confidence=92),
    ]
    if org:
        entities.append(EntityItem(entity_type="organization", entity_value=org, confidence=91))
    if actor:
        entities.append(EntityItem(entity_type="actor", entity_value=actor, confidence=88))
    if phone:
        entities.append(EntityItem(entity_type="phone_number", entity_value=phone, confidence=94))
    return EvidenceAnalysis(
        evidence_id=evidence_id,
        category=category,
        severity=severity,
        reason="Pengingat tagihan.",
        confidence=confidence,
        entities=entities,
    )


def test_detects_flooding_across_four_normal_screenshots_same_day() -> None:
    analyses = [
        _make_analysis("ev-1", "12 Nov 2026 08:15"),
        _make_analysis("ev-2", "2026-11-12 10:30"),
        _make_analysis("ev-3", "Thu, Nov 12, 2026 at 14:20"),
        _make_analysis("ev-4", "12/11/2026 19:45"),
    ]
    finding = correlate_case_timeline(analyses)
    assert finding.flooding_detected is True
    assert finding.max_contacts_per_day == 4
    assert "SPAM_FLOODING" in finding.cross_evidence_flags


def test_flags_low_confidence_items_for_hitl_gate_1() -> None:
    analyses = [
        _make_analysis("ev-blurry", "10 Nov 2026", confidence=55),
        _make_analysis("ev-clear", "11 Nov 2026", confidence=88),
    ]
    finding = correlate_case_timeline(analyses)
    assert finding.needs_human_verification_ids == ["ev-blurry"]


def test_chronological_sort_and_entity_deduplication() -> None:
    analyses = [
        _make_analysis(
            "ev-late",
            "15 Nov 2026",
            org="PinjamAman Resmi",
            actor="Andi",
            phone="081234567890",
        ),
        _make_analysis(
            "ev-early",
            "03 Nov 2026",
            org="PinjamAman Resmi",
            actor="Andi",
            phone="+62 812-3456-7890",
        ),
    ]
    finding = correlate_case_timeline(analyses)
    assert [ev.evidence_id for ev in finding.ordered_events] == ["ev-early", "ev-late"]
    assert finding.unique_organizations == ["PinjamAman Resmi"]
    assert finding.unique_actors == ["Andi"]
    assert len(finding.unique_phone_numbers) == 1


def test_redactor_masks_phone_variants_and_pii_values_without_leak() -> None:
    text = (
        "Korban Rina Hartono (081234567890 / +62 812-3456-7890 / 6281234567890) "
        "beralamat di Jl. Merpati No. 12 Bandung."
    )
    masked = redact_text(
        text,
        ["Rina Hartono", "+62 812-3456-7890", "Jl. Merpati No. 12 Bandung"],
    )
    assert "Rina Hartono" not in masked
    assert "081234567890" not in masked
    assert "6281234567890" not in masked
    assert "Jl. Merpati No. 12 Bandung" not in masked
    assert masked.count("[DISENSOR]") >= 4


def test_redact_dict_masks_nested_structures_without_mutating_input() -> None:
    original = {
        "subject": "Pengaduan atas nama Rina Hartono",
        "details": ["Hubungi 081234567890", {"address": "Jl. Merpati No. 12"}],
    }
    redacted = redact_dict(original, ["Rina Hartono", "081234567890", "Jl. Merpati No. 12"])
    assert original["subject"] == "Pengaduan atas nama Rina Hartono"
    assert redacted["subject"] == "Pengaduan atas nama [DISENSOR]"
    assert redacted["details"][0] == "Hubungi [DISENSOR]"
    assert redacted["details"][1]["address"] == "[DISENSOR]"
