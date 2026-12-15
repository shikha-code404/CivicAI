import csv
import io
from typing import Optional
from fastapi import APIRouter, Depends, Query
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session, joinedload
from app.core.database import get_db
from app.core.security import require_roles
from app.models.complaint import Complaint, Profile
from app.routers.dashboards import DEMO_ID_PREFIX, _parse_iso_dt, compute_analytics
from app.schemas.complaint import AnalyticsSummary, CivicInsightsResponse
from app.services.analytics_intelligence_service import generate_civic_insights

router = APIRouter(prefix="/analytics", tags=["Analytics"])


def _safe_csv_cell(value: object) -> str:
    text = "" if value is None else str(value)
    if text and text[0] in ("=", "+", "-", "@", "\t", "\r"):
        return "'" + text
    return text


@router.get("", response_model=AnalyticsSummary)
def get_analytics(
    date_from: Optional[str] = Query(default=None),
    date_to: Optional[str] = Query(default=None),
    category: Optional[str] = Query(default=None),
    db: Session = Depends(get_db),
    viewer: Profile = Depends(require_roles(["admin", "officer"])),
):
    return compute_analytics(
        db, date_from=date_from, date_to=date_to, category=category,
        officer_id=viewer.id if viewer.role == "officer" else None,
    )


@router.get("/insights", response_model=CivicInsightsResponse)
async def get_analytics_insights(
    date_from: Optional[str] = Query(default=None),
    date_to: Optional[str] = Query(default=None),
    category: Optional[str] = Query(default=None),
    db: Session = Depends(get_db),
    viewer: Profile = Depends(require_roles(["admin", "officer"])),
):
    return await generate_civic_insights(
        db, date_from=date_from, date_to=date_to, category=category,
        officer_id=viewer.id if viewer.role == "officer" else None,
    )


@router.get("/export")
def export_analytics_csv(
    date_from: Optional[str] = Query(default=None),
    date_to: Optional[str] = Query(default=None),
    category: Optional[str] = Query(default=None),
    status_filter: Optional[str] = Query(default=None, alias="status"),
    db: Session = Depends(get_db),
    viewer: Profile = Depends(require_roles(["admin", "officer"])),
):
    query = db.query(Complaint).options(
        joinedload(Complaint.department_rel),
        joinedload(Complaint.officer),
    )
    if viewer.role == "officer":
        query = query.filter(Complaint.assigned_officer == viewer.id)
    dt_from = _parse_iso_dt(date_from, end_of_day=False)
    dt_to = _parse_iso_dt(date_to, end_of_day=True)
    if dt_from:
        query = query.filter(Complaint.created_at >= dt_from)
    if dt_to:
        query = query.filter(Complaint.created_at <= dt_to)
    if category and category != "all":
        query = query.filter(Complaint.category == category)
    if status_filter and status_filter != "all":
        query = query.filter(Complaint.status == status_filter)

    rows = query.order_by(Complaint.created_at.desc()).all()

    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(
        [
            "complaint_number",
            "title",
            "category",
            "severity",
            "urgency_score",
            "status",
            "ward",
            "address",
            "department",
            "assigned_officer",
            "upvotes",
            "record_origin",
            "created_at",
            "updated_at",
        ]
    )
    for c in rows:
        origin = "demo_seed" if c.id.startswith(DEMO_ID_PREFIX) else "live_submission"
        writer.writerow(
            [
                _safe_csv_cell(c.complaint_number),
                _safe_csv_cell(c.title),
                _safe_csv_cell(c.category),
                _safe_csv_cell(c.severity),
                _safe_csv_cell(c.urgency_score),
                _safe_csv_cell(c.status),
                _safe_csv_cell(c.ward),
                _safe_csv_cell(c.address),
                _safe_csv_cell(c.department_rel.name if c.department_rel else "Unassigned"),
                _safe_csv_cell(c.officer.full_name if c.officer else "Unassigned"),
                _safe_csv_cell(c.upvotes),
                origin,
                _safe_csv_cell(c.created_at.isoformat() if c.created_at else ""),
                _safe_csv_cell(c.updated_at.isoformat() if c.updated_at else ""),
            ]
        )

    buf.seek(0)
    return StreamingResponse(
        iter([buf.getvalue()]),
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": 'attachment; filename="civicai_complaints_export.csv"'},
    )
