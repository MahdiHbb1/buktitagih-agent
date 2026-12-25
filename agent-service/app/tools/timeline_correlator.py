"""Cross-evidence chronological correlation and flooding detection tool."""

from __future__ import annotations

import re
from collections import Counter

from app.schemas import EvidenceAnalysis, TimelineEvent, TimelineFinding

_CONFIDENCE_VERIFICATION_FLOOR = 75
_DAILY_FLOODING_LIMIT = 3

_MONTH_MAP: dict[str, int] = {
    "jan": 1, "januari": 1, "january": 1,
    "feb": 2, "februari": 2, "february": 2,
    "mar": 3, "maret": 3, "march": 3,
    "apr": 4, "april": 4,
    "mei": 5, "may": 5,
    "jun": 6, "juni": 6, "june": 6,
    "jul": 7, "juli": 7, "july": 7,
    "agu": 8, "agustus": 8, "aug": 8, "august": 8,
    "sep": 9, "sept": 9, "september": 9,
    "okt": 10, "oktober": 10, "oct": 10, "october": 10,
    "nov": 11, "november": 11,
    "des": 12, "desember": 12, "dec": 12, "december": 12,
}

_ISO_DATE_RE = re.compile(r"\b(20\d{2})[-/](\d{1,2})[-/](\d{1,2})\b")
_DMY_SLASH_RE = re.compile(r"\b(\d{1,2})[-/](\d{1,2})[-/](20\d{2})\b")
_DAY_MONTH_YEAR_RE = re.compile(r"\b(\d{1,2})\s+([A-Za-z]+),?\s+(20\d{2})\b")
_MONTH_DAY_YEAR_RE = re.compile(r"\b([A-Za-z]+)\s+(\d{1,2}),?\s+(20\d{2})\b")
_TIME_HM_RE = re.compile(r"(?<!\d)(\d{1,2})[:.](\d{2})(?!\d)")
_CONTEXTUAL_CLOCK_RE = re.compile(
    r"(?:\b(?:pukul|jam|pkl\.?)\s*(\d{1,2})(?:[:.](\d{2}))?(?!\d)|\b(\d{1,2})[:.](\d{2})\s*(?:wib|wita|wit)\b)",
    flags=re.IGNORECASE,
)


def _extract_hour_minute(raw: str) -> tuple[int, int] | None:
    if not raw:
        return None
    for match in _TIME_HM_RE.finditer(raw):
        hour, minute = int(match.group(1)), int(match.group(2))
        if 0 <= hour <= 23 and 0 <= minute <= 59:
            return hour, minute
    return None


def _has_out_of_hours_clock_mention(text: str) -> bool:
    """Detect out-of-hours clock mentions (20:00-07:59) without matching bare currency numbers."""
    if not text:
        return False
    for match in _CONTEXTUAL_CLOCK_RE.finditer(text):
        hour_str = match.group(1) if match.group(1) is not None else match.group(3)
        minute_str = match.group(2) if match.group(1) is not None else match.group(4)
        hour = int(hour_str)
        minute = int(minute_str) if minute_str is not None else 0
        if 0 <= hour <= 23 and 0 <= minute <= 59 and (hour >= 20 or hour < 8):
            return True
    return False


def _parse_iso_date(raw: str) -> str | None:
    if not raw:
        return None
    if match := _ISO_DATE_RE.search(raw):
        y, m, d = int(match.group(1)), int(match.group(2)), int(match.group(3))
        if 1 <= m <= 12 and 1 <= d <= 31:
            return f"{y:04d}-{m:02d}-{d:02d}"
    if match := _DMY_SLASH_RE.search(raw):
        d, m, y = int(match.group(1)), int(match.group(2)), int(match.group(3))
        if 1 <= m <= 12 and 1 <= d <= 31:
            return f"{y:04d}-{m:02d}-{d:02d}"
    if match := _DAY_MONTH_YEAR_RE.search(raw):
        d, month_str, y = int(match.group(1)), match.group(2).lower(), int(match.group(3))
        if month_num := _MONTH_MAP.get(month_str):
            if 1 <= d <= 31:
                return f"{y:04d}-{month_num:02d}-{d:02d}"
    if match := _MONTH_DAY_YEAR_RE.search(raw):
        month_str, d, y = match.group(1).lower(), int(match.group(2)), int(match.group(3))
        if month_num := _MONTH_MAP.get(month_str):
            if 1 <= d <= 31:
                return f"{y:04d}-{month_num:02d}-{d:02d}"
    return None


def _canonical_phone(value: str) -> str:
    digits = re.sub(r"\D", "", value)
    if digits.startswith("62"):
        return "0" + digits[2:]
    return digits


def correlate_case_timeline(
    analyses: list[EvidenceAnalysis],
    evidence_texts: list[str] | None = None,
) -> TimelineFinding:
    """Correlate multiple evidence analyses chronologically and detect daily flooding.

    Args:
        analyses: List of EvidenceAnalysis items belonging to a single case.

    Returns:
        TimelineFinding summarizing ordered events, daily counts, flooding flags, and HITL flags.
    """
    events: list[TimelineEvent] = []
    day_counter: Counter[str] = Counter()
    needs_verification: list[str] = []

    orgs: dict[str, str] = {}
    actors: dict[str, str] = {}
    phones: dict[str, str] = {}
    out_of_hours_detected = False

    for item in analyses:
        if item.confidence < _CONFIDENCE_VERIFICATION_FLOOR or item.needs_human_verification:
            needs_verification.append(item.evidence_id)
        if _has_out_of_hours_clock_mention(item.reason):
            out_of_hours_detected = True

        first_raw_date: str | None = None
        first_iso_date: str | None = None
        item_dates: set[str] = set()

        for entity in item.entities:
            val = entity.entity_value.strip()
            if not val:
                continue
            if entity.entity_type == "date_time":
                if first_raw_date is None:
                    first_raw_date = val
                hm = _extract_hour_minute(val)
                if hm is not None and (hm[0] >= 20 or hm[0] < 8):
                    out_of_hours_detected = True
                iso = _parse_iso_date(val)
                if iso:
                    if first_iso_date is None:
                        first_iso_date = iso
                    item_dates.add(iso)
            elif entity.entity_type == "organization":
                orgs.setdefault(val.lower(), val)
            elif entity.entity_type == "actor":
                actors.setdefault(val.lower(), val)
            elif entity.entity_type == "phone_number":
                canon = _canonical_phone(val)
                if canon:
                    phones.setdefault(canon, val)

        for iso in item_dates:
            day_counter[iso] += 1

        events.append(
            TimelineEvent(
                evidence_id=item.evidence_id,
                iso_date=first_iso_date,
                raw_date_label=first_raw_date,
                category=item.category,
                severity=item.severity,
                confidence=item.confidence,
            )
        )

    for raw_txt in evidence_texts or []:
        if raw_txt and _has_out_of_hours_clock_mention(raw_txt):
            out_of_hours_detected = True

    events.sort(key=lambda ev: (ev.iso_date is None, ev.iso_date or "", ev.evidence_id))

    contacts_per_day = dict(sorted(day_counter.items()))
    max_contacts = max(contacts_per_day.values(), default=0)
    flooding_detected = max_contacts > _DAILY_FLOODING_LIMIT

    flags: list[str] = []
    if flooding_detected:
        flags.append("SPAM_FLOODING")
    if out_of_hours_detected:
        flags.append("OUT_OF_HOURS_COLLECTION")

    return TimelineFinding(
        ordered_events=events,
        contacts_per_day=contacts_per_day,
        max_contacts_per_day=max_contacts,
        flooding_detected=flooding_detected,
        out_of_hours_detected=out_of_hours_detected,
        cross_evidence_flags=flags,
        needs_human_verification_ids=needs_verification,
        unique_organizations=list(orgs.values()),
        unique_actors=list(actors.values()),
        unique_phone_numbers=list(phones.values()),
    )
