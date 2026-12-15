import asyncio
from collections import Counter, defaultdict
from datetime import datetime, timedelta, timezone
import json
from typing import List, Optional
from sqlalchemy.orm import Session
from app.core.config import get_settings
from app.models.complaint import Complaint
from app.routers.complaints import OPEN_STATUSES
from app.routers.dashboards import _as_utc, _parse_iso_dt, compute_analytics
from app.schemas.complaint import CivicInsightItem, CivicInsightsResponse


async def generate_civic_insights(
    db: Session,
    date_from: Optional[str] = None,
    date_to: Optional[str] = None,
    category: Optional[str] = None,
    officer_id: Optional[str] = None,
) -> CivicInsightsResponse:
    summary = compute_analytics(
        db, date_from=date_from, date_to=date_to, category=category, officer_id=officer_id
    )

    if summary.total_complaints < 3:
        return CivicInsightsResponse(
            sufficient_data=False,
            record_count=summary.total_complaints,
            executive_summary=(
                f"Insufficient data ({summary.total_complaints} matching complaint(s)) for a "
                "reliable trend or hotspot conclusion. Collect at least 3 records or widen the active filters."
            ),
            insights=[],
            analysis_source="deterministic_db",
            is_demo_output=summary.demo_record_count > 0,
        )

    query = db.query(Complaint)
    if officer_id is not None:
        query = query.filter(Complaint.assigned_officer == officer_id)
    dt_from = _parse_iso_dt(date_from, end_of_day=False)
    dt_to = _parse_iso_dt(date_to, end_of_day=True)
    if dt_from:
        query = query.filter(Complaint.created_at >= dt_from)
    if dt_to:
        query = query.filter(Complaint.created_at <= dt_to)
    if category and category != "all":
        query = query.filter(Complaint.category == category)
    complaints = query.all()

    insights: List[CivicInsightItem] = []

    # 1. Recurring pothole areas
    pothole_wards = Counter(c.ward for c in complaints if c.category == "pothole_road_damage")
    for ward, count in pothole_wards.most_common(2):
        if count >= 2:
            insights.append(
                CivicInsightItem(
                    kind="recurring_potholes",
                    title=f"Recurring Potholes in {ward}",
                    detail=f"{count} pothole/road-damage reports recorded in {ward} within the selected window.",
                    severity="warning",
                )
            )

    # 2. Localities with increasing or concentrated garbage complaints
    now = datetime.now(timezone.utc)
    recent_cutoff = now - timedelta(days=7)
    garbage_recent = Counter(
        c.ward
        for c in complaints
        if c.category == "garbage_waste_overflow" and _as_utc(c.created_at) >= recent_cutoff
    )
    garbage_prior = Counter(
        c.ward
        for c in complaints
        if c.category == "garbage_waste_overflow" and _as_utc(c.created_at) < recent_cutoff
    )
    for ward, rec_cnt in garbage_recent.most_common(2):
        prev_cnt = garbage_prior.get(ward, 0)
        if rec_cnt > prev_cnt and rec_cnt >= 1:
            insights.append(
                CivicInsightItem(
                    kind="garbage_trend",
                    title=f"Garbage Reports Rising in {ward}",
                    detail=f"{rec_cnt} garbage overflow report(s) in the last 7 days vs {prev_cnt} in the prior period.",
                    severity="warning",
                )
            )

    # 3. Departments with large unresolved backlogs
    backlog_depts = [d for d in summary.by_department if d.open >= 2 and d.resolution_rate_percent < 50.0]
    if backlog_depts:
        top_backlog = max(backlog_depts, key=lambda d: d.open)
        insights.append(
            CivicInsightItem(
                kind="department_backlog",
                title=f"Unresolved Backlog: {top_backlog.department_name}",
                detail=(
                    f"{top_backlog.open} open ticket(s) out of {top_backlog.total} total "
                    f"({top_backlog.resolution_rate_percent}% resolved)."
                ),
                severity="critical" if top_backlog.open >= 3 else "warning",
            )
        )

    # 4. Categories with slow resolution (computed strictly from resolved tickets)
    cat_res_hours = defaultdict(list)
    for c in complaints:
        if c.status == "resolved":
            end_dt = c.resolved_at or c.updated_at
            if end_dt and c.created_at:
                cat_res_hours[c.category].append(
                    max(0.5, (_as_utc(end_dt) - _as_utc(c.created_at)).total_seconds() / 3600.0)
                )
    if cat_res_hours:
        slowest_cat, hrs_list = max(
            cat_res_hours.items(), key=lambda kv: sum(kv[1]) / len(kv[1])
        )
        avg_cat_hrs = round(sum(hrs_list) / len(hrs_list), 1)
        insights.append(
            CivicInsightItem(
                kind="slow_category",
                title=f"Slowest Resolved Category: {slowest_cat.replace('_', ' ').title()}",
                detail=f"Average resolution time of {avg_cat_hrs} hrs across {len(hrs_list)} resolved ticket(s).",
                severity="info",
            )
        )

    # 5. High-risk civic hotspots
    high_risk_wards = [h for h in summary.hotspots if h.critical_or_high >= 2]
    if high_risk_wards:
        top_hot = high_risk_wards[0]
        insights.append(
            CivicInsightItem(
                kind="civic_hotspot",
                title=f"High-Risk Civic Hotspot: {top_hot.ward}",
                detail=(
                    f"{top_hot.critical_or_high} open High/Critical complaint(s) "
                    f"({top_hot.open_count} total open) in {top_hot.ward}."
                ),
                severity="critical",
            )
        )

    if not insights:
        insights.append(
            CivicInsightItem(
                kind="baseline_status",
                title="No Acute Concentration Detected",
                detail=f"Analyzed {summary.total_complaints} complaint(s); no single ward or department crossed hotspot thresholds.",
                severity="info",
            )
        )

    provenance_note = (
        f"Dataset includes {summary.demo_record_count} demo seed record(s) and {summary.live_record_count} live record(s)."
        if summary.demo_record_count > 0
        else f"Dataset consists of {summary.live_record_count} live database record(s)."
    )
    deterministic_summary = (
        f"Based on {summary.total_complaints} actual database complaint(s), {summary.open_complaints} remain open "
        f"({summary.critical_complaints} High/Critical) and {summary.resolved_complaints} are resolved "
        f"({summary.resolution_rate_percent}% resolution rate; avg {summary.avg_resolution_hours} hrs). "
        f"{insights[0].detail} {provenance_note}"
    )

    settings = get_settings()
    if settings.ai_demo_mode:
        return CivicInsightsResponse(
            sufficient_data=True,
            record_count=summary.total_complaints,
            executive_summary=deterministic_summary,
            insights=insights,
            analysis_source="deterministic_db",
            is_demo_output=True,
        )

    try:
        from google import genai
        from google.genai import types

        client = genai.Client(api_key=settings.GEMINI_API_KEY)
        grounded_payload = {
            "total_complaints": summary.total_complaints,
            "open_complaints": summary.open_complaints,
            "resolved_complaints": summary.resolved_complaints,
            "critical_complaints": summary.critical_complaints,
            "resolution_rate_percent": summary.resolution_rate_percent,
            "avg_resolution_hours": summary.avg_resolution_hours,
            "demo_record_count": summary.demo_record_count,
            "live_record_count": summary.live_record_count,
            "insights": [i.model_dump() for i in insights],
        }
        prompt = (
            "Write a concise 2-3 sentence municipal executive summary strictly from this JSON database summary. "
            "Do NOT invent any numbers, trends, or locations not present in the JSON. "
            "Return ONLY JSON: {\"executive_summary\": string}.\n"
            f"DATA: {json.dumps(grounded_payload)}"
        )
        response = await asyncio.wait_for(
            asyncio.to_thread(
                client.models.generate_content,
                model=settings.GEMINI_MODEL,
                contents=[prompt],
                config=types.GenerateContentConfig(
                    response_mime_type="application/json",
                    temperature=0.1,
                ),
            ),
            timeout=15.0,
        )
        parsed = json.loads(response.text)
        ai_summary = str(parsed.get("executive_summary") or deterministic_summary).strip()
        return CivicInsightsResponse(
            sufficient_data=True,
            record_count=summary.total_complaints,
            executive_summary=ai_summary,
            insights=insights,
            analysis_source="gemini_analytics",
            is_demo_output=False,
        )
    except Exception:
        return CivicInsightsResponse(
            sufficient_data=True,
            record_count=summary.total_complaints,
            executive_summary=deterministic_summary,
            insights=insights,
            analysis_source="deterministic_db",
            is_demo_output=summary.demo_record_count > 0,
        )
