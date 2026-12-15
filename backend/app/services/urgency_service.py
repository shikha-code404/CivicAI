from dataclasses import dataclass
from typing import List
from app.schemas.complaint import ComplaintCategory, SeverityLabel

SEVERITY_RANK = {"Low": 1, "Medium": 2, "High": 3, "Critical": 4}
RANK_TO_SEVERITY = {1: "Low", 2: "Medium", 3: "High", 4: "Critical"}


@dataclass
class UrgencyAssessment:
    severity: SeverityLabel
    urgency_score: int
    applied_rules: List[str]
    assessment_basis: str


def apply_urgency_rules(
    category: ComplaintCategory,
    ai_severity: SeverityLabel,
    ai_score: int,
    detected_issue: str,
    description: str,
    safety_concerns: List[str],
    user_hint: str = "",
) -> UrgencyAssessment:
    """
    Apply deterministic safety & municipal triage rules on top of Gemini's estimate.
    Never downgrades an immediate life-safety hazard; elevates severity & score when
    verified hazard indicators are present.
    """
    text = " ".join([detected_issue, description, " ".join(safety_concerns), user_hint]).lower()

    final_score = max(0, min(100, ai_score))
    final_rank = SEVERITY_RANK.get(ai_severity, 2)
    applied_rules: List[str] = []

    # Rule 1: Exposed electrical wiring / live wire / electrocution hazard -> Critical (>= 92)
    electrical_keywords = [
        "exposed wiring",
        "exposed wire",
        "live wire",
        "electrocution",
        "sparking",
        "short circuit",
        "fallen power line",
        "open electrical",
    ]
    if any(kw in text for kw in electrical_keywords):
        final_rank = max(final_rank, SEVERITY_RANK["Critical"])
        final_score = max(final_score, 94)
        applied_rules.append("RULE_EXPOSED_ELECTRICAL_CRITICAL (floor: Critical, score >= 94)")

    # Rule 2: Open manhole / sinkhole / structural collapse -> Critical (>= 90)
    collapse_keywords = ["open manhole", "sinkhole", "collapsed road", "bridge crack", "gas leak"]
    if any(kw in text for kw in collapse_keywords):
        final_rank = max(final_rank, SEVERITY_RANK["Critical"])
        final_score = max(final_score, 90)
        applied_rules.append("RULE_SEVERE_INFRASTRUCTURE_HAZARD (floor: Critical, score >= 90)")

    # Rule 3: Traffic signal damage or major road obstruction -> High (>= 78)
    obstruction_keywords = [
        "major road obstruction",
        "blocking traffic",
        "road blocked",
        "highway",
        "intersection",
        "signal failure",
        "traffic signal",
    ]
    if category == "traffic_signal_damage" or any(kw in text for kw in obstruction_keywords):
        final_rank = max(final_rank, SEVERITY_RANK["High"])
        final_score = max(final_score, 78)
        applied_rules.append("RULE_TRAFFIC_OBSTRUCTION_HIGH (floor: High, score >= 78)")

    # Rule 4: Major water leakage affecting roads / main burst / flooding -> High (>= 76)
    water_road_keywords = [
        "major water leakage",
        "main burst",
        "pipe burst",
        "flooding road",
        "affecting roads",
        "submerged",
        "sewage overflow",
    ]
    if (category in {"water_leakage", "drainage_sewage"}) and any(
        kw in text for kw in water_road_keywords
    ):
        final_rank = max(final_rank, SEVERITY_RANK["High"])
        final_score = max(final_score, 76)
        applied_rules.append("RULE_MAJOR_WATER_OR_SEWAGE_HIGH (floor: High, score >= 76)")

    # Rule 5: Small pothole baseline -> Medium (score 48-65 unless already higher)
    if category == "pothole_road_damage" and any(
        kw in text for kw in ["small pothole", "minor pothole", "shallow pothole"]
    ):
        if final_rank < SEVERITY_RANK["Medium"]:
            final_rank = SEVERITY_RANK["Medium"]
        final_score = max(final_score, 52)
        if final_rank == SEVERITY_RANK["Medium"]:
            final_score = min(final_score, 65)
        applied_rules.append("RULE_SMALL_POTHOLE_MEDIUM (baseline: Medium, 52-65)")

    # Rule 6: Minor garbage issue -> Low or Medium (capped at Medium <= 48 if explicitly minor)
    if not applied_rules and final_rank < SEVERITY_RANK["Critical"] and category == "garbage_waste_overflow" and any(
        kw in text for kw in ["minor garbage", "small litter", "single bag", "minor waste"]
    ):
        if final_rank > SEVERITY_RANK["Medium"]:
            final_rank = SEVERITY_RANK["Medium"]
        final_score = min(final_score, 45)
        applied_rules.append("RULE_MINOR_GARBAGE_CAP (cap: Low/Medium, <= 45)")

    if not applied_rules:
        applied_rules.append("RULE_DEFAULT_CONSISTENCY_CHECK (aligned score with severity band)")
        # Ensure score is consistent with severity band
        if final_rank == 4:
            final_score = max(final_score, 85)
        elif final_rank == 3:
            final_score = max(65, min(84, final_score))
        elif final_rank == 2:
            final_score = max(35, min(64, final_score))
        else:
            final_score = min(34, final_score)

    severity_label: SeverityLabel = RANK_TO_SEVERITY[final_rank]  # type: ignore[assignment]
    basis = (
        f"AI initial estimate: {ai_severity} ({ai_score}/100). "
        f"Deterministic rule engine output: {severity_label} ({final_score}/100) "
        f"via {', '.join(applied_rules)}."
    )

    return UrgencyAssessment(
        severity=severity_label,
        urgency_score=final_score,
        applied_rules=applied_rules,
        assessment_basis=basis,
    )
