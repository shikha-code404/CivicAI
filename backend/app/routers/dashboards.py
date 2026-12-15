from collections import Counter, defaultdict
from datetime import datetime, timedelta, timezone
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.core.security import get_current_user, require_roles
from app.models.complaint import Complaint, Department, Notification, Profile
from app.routers.complaints import OPEN_STATUSES, _compute_is_overdue, serialize_complaint
from app.schemas.complaint import (
    AdminDashboardOut,
    AnalyticsSummary,
    CategoryCount,
    CitizenDashboardOut,
    DepartmentOut,
    DepartmentPerf,
    HotspotPoint,
    OfficerDashboardOut,
    OfficerWorkloadOut,
    ProfileOut,
    SeverityCount,
    StatusCount,
    TrendPoint,
    WardCount,
)

router = APIRouter(prefix="/dashboard", tags=["Dashboards"])

DEMO_ID_PREFIX = "33333333-3333-3333-3333-"


def _parse_iso_dt(value: Optional[str], end_of_day: bool = False) -> Optional[datetime]:
    if not value or not value.strip():
        return None
    raw = value.strip()
    try:
        dt = datetime.fromisoformat(raw.replace("Z", "+00:00"))
        if len(raw) == 10 and end_of_day:
            dt = dt.replace(hour=23, minute=59, second=59)
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=timezone.utc)
        return dt
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=f"Invalid date format: '{value}'.") from exc


def _as_utc(dt: datetime) -> datetime:
    return dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)


def compute_analytics(
    db: Session,
    date_from: Optional[str] = None,
    date_to: Optional[str] = None,
    category: Optional[str] = None,
    officer_id: Optional[str] = None,
) -> AnalyticsSummary:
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
    departments = {d.id: d.name for d in db.query(Department).all()}
    total = len(complaints)

    if total == 0:
        return AnalyticsSummary(
            total_complaints=0,
            open_complaints=0,
            resolved_complaints=0,
            critical_complaints=0,
            resolution_rate_percent=0.0,
            avg_resolution_hours=0.0,
            demo_record_count=0,
            live_record_count=0,
            by_category=[],
            by_status=[],
            by_severity=[],
            by_ward=[],
            by_department=[],
            weekly_trends=[],
            monthly_trends=[],
            hotspots=[],
        )

    demo_count = sum(1 for c in complaints if c.id.startswith(DEMO_ID_PREFIX))
    live_count = total - demo_count

    resolved = [c for c in complaints if c.status == "resolved"]
    open_items = [c for c in complaints if c.status in OPEN_STATUSES]
    critical = [
        c for c in complaints if c.severity in {"High", "Critical"} and c.status in OPEN_STATUSES
    ]

    resolution_hours = []
    for c in resolved:
        end_dt = c.resolved_at or c.updated_at
        if end_dt and c.created_at:
            diff = (_as_utc(end_dt) - _as_utc(c.created_at)).total_seconds() / 3600.0
            resolution_hours.append(max(0.5, diff))
    avg_hours = round(sum(resolution_hours) / len(resolution_hours), 1) if resolution_hours else 0.0

    cat_counts = Counter(c.category for c in complaints)
    status_counts = Counter(c.status for c in complaints)
    sev_counts = Counter(c.severity for c in complaints)

    ward_map = defaultdict(
        lambda: {"total": 0, "open": 0, "crit_high": 0, "lats": [], "lngs": []}
    )
    dept_map = defaultdict(
        lambda: {"id": None, "total": 0, "resolved": 0, "open": 0, "res_hours": []}
    )

    for c in complaints:
        w = ward_map[c.ward]
        w["total"] += 1
        w["lats"].append(c.latitude)
        w["lngs"].append(c.longitude)
        if c.status in OPEN_STATUSES:
            w["open"] += 1
            if c.severity in {"High", "Critical"}:
                w["crit_high"] += 1

        d_name = departments.get(c.assigned_department, "General Municipal Services")
        dept_map[d_name]["id"] = c.assigned_department
        dept_map[d_name]["total"] += 1
        if c.status == "resolved":
            dept_map[d_name]["resolved"] += 1
            end_dt = c.resolved_at or c.updated_at
            if end_dt and c.created_at:
                dept_map[d_name]["res_hours"].append(
                    max(0.5, (_as_utc(end_dt) - _as_utc(c.created_at)).total_seconds() / 3600.0)
                )
        elif c.status in OPEN_STATUSES:
            dept_map[d_name]["open"] += 1

    # Actual DB-backed weekly trend (last 7 calendar days)
    now = datetime.now(timezone.utc)
    weekly_trends = []
    for offset in range(6, -1, -1):
        day = (now - timedelta(days=offset)).date()
        rep_count = sum(1 for c in complaints if _as_utc(c.created_at).date() == day)
        res_count = sum(
            1
            for c in resolved
            if (c.resolved_at or c.updated_at)
            and _as_utc(c.resolved_at or c.updated_at).date() == day
        )
        weekly_trends.append(
            TrendPoint(label=day.strftime("%b %d"), reported=rep_count, resolved=res_count)
        )

    # Actual DB-backed monthly trend (last 6 calendar months)
    monthly_trends = []
    cur_year, cur_month = now.year, now.month
    months_list = []
    for _ in range(6):
        months_list.append((cur_year, cur_month))
        cur_month -= 1
        if cur_month == 0:
            cur_month = 12
            cur_year -= 1
    for yr, mo in reversed(months_list):
        rep_m = sum(
            1
            for c in complaints
            if _as_utc(c.created_at).year == yr and _as_utc(c.created_at).month == mo
        )
        res_m = sum(
            1
            for c in resolved
            if (c.resolved_at or c.updated_at)
            and _as_utc(c.resolved_at or c.updated_at).year == yr
            and _as_utc(c.resolved_at or c.updated_at).month == mo
        )
        label = datetime(yr, mo, 1).strftime("%b %Y")
        monthly_trends.append(TrendPoint(label=label, reported=rep_m, resolved=res_m))

    hotspots = [
        HotspotPoint(
            ward=w_name,
            latitude=round(sum(vals["lats"]) / len(vals["lats"]), 5),
            longitude=round(sum(vals["lngs"]) / len(vals["lngs"]), 5),
            total=vals["total"],
            open_count=vals["open"],
            critical_or_high=vals["crit_high"],
        )
        for w_name, vals in sorted(ward_map.items(), key=lambda x: (-x[1]["crit_high"], -x[1]["total"]))
    ]

    return AnalyticsSummary(
        total_complaints=total,
        open_complaints=len(open_items),
        resolved_complaints=len(resolved),
        critical_complaints=len(critical),
        resolution_rate_percent=round((len(resolved) / total) * 100, 1),
        avg_resolution_hours=avg_hours,
        demo_record_count=demo_count,
        live_record_count=live_count,
        by_category=[CategoryCount(category=k, count=v) for k, v in cat_counts.most_common()],
        by_status=[StatusCount(status=k, count=v) for k, v in status_counts.items()],
        by_severity=[
            SeverityCount(severity=s, count=sev_counts.get(s, 0))
            for s in ["Critical", "High", "Medium", "Low"]
        ],
        by_ward=[
            WardCount(ward=w, count=vals["total"], open_count=vals["open"])
            for w, vals in sorted(ward_map.items(), key=lambda x: -x[1]["total"])
        ],
        by_department=[
            DepartmentPerf(
                department_id=vals["id"],
                department_name=name,
                total=vals["total"],
                resolved=vals["resolved"],
                open=vals["open"],
                resolution_rate_percent=round((vals["resolved"] / vals["total"]) * 100, 1),
                avg_resolution_hours=(
                    round(sum(vals["res_hours"]) / len(vals["res_hours"]), 1)
                    if vals["res_hours"]
                    else None
                ),
            )
            for name, vals in sorted(dept_map.items(), key=lambda x: -x[1]["total"])
        ],
        weekly_trends=weekly_trends,
        monthly_trends=monthly_trends,
        hotspots=hotspots,
    )


@router.get("/citizen", response_model=CitizenDashboardOut)
def citizen_dashboard(
    db: Session = Depends(get_db),
    current_user: Profile = Depends(get_current_user),
):
    own_complaints = (
        db.query(Complaint)
        .filter(Complaint.citizen_id == current_user.id)
        .order_by(Complaint.created_at.desc())
        .all()
    )
    pending = sum(1 for c in own_complaints if c.status in OPEN_STATUSES)
    resolved = sum(1 for c in own_complaints if c.status == "resolved")
    unread = (
        db.query(Notification)
        .filter(Notification.user_id == current_user.id, Notification.is_read == False)  # noqa: E712
        .count()
    )

    return CitizenDashboardOut(
        total_complaints=len(own_complaints),
        pending_complaints=pending,
        resolved_complaints=resolved,
        recent_complaints=[serialize_complaint(c, viewer=current_user) for c in own_complaints[:5]],
        unread_notifications=unread,
    )


@router.get("/officer", response_model=OfficerDashboardOut)
def officer_dashboard(
    db: Session = Depends(get_db),
    current_user: Profile = Depends(require_roles(["officer", "admin"])),
):
    query = db.query(Complaint)
    if current_user.role == "officer":
        query = query.filter(Complaint.assigned_officer == current_user.id)

    queue = query.order_by(Complaint.created_at.desc()).all()

    pending = sum(1 for c in queue if c.status in OPEN_STATUSES)
    high_priority = sum(
        1 for c in queue if c.severity in {"High", "Critical"} and c.status in OPEN_STATUSES
    )
    overdue = sum(1 for c in queue if _compute_is_overdue(c))

    return OfficerDashboardOut(
        assigned_complaints=len(queue),
        pending_complaints=pending,
        high_priority_complaints=high_priority,
        overdue_complaints=overdue,
        queue=[serialize_complaint(c, viewer=current_user) for c in queue],
    )


@router.get("/admin", response_model=AdminDashboardOut)
def admin_dashboard(
    db: Session = Depends(get_db),
    current_user: Profile = Depends(require_roles(["admin"])),
):
    analytics = compute_analytics(db)
    all_complaints = db.query(Complaint).order_by(Complaint.created_at.desc()).all()
    overdue_items = [c for c in all_complaints if _compute_is_overdue(c)]
    depts = db.query(Department).order_by(Department.name.asc()).all()
    officers = db.query(Profile).filter(Profile.role == "officer").order_by(Profile.full_name.asc()).all()

    workload: list[OfficerWorkloadOut] = []
    for off in officers:
        assigned = [c for c in all_complaints if c.assigned_officer == off.id]
        workload.append(
            OfficerWorkloadOut(
                officer_id=off.id,
                full_name=off.full_name,
                email=off.email,
                department_id=off.department_id,
                assigned_count=len(assigned),
                open_count=sum(1 for c in assigned if c.status in OPEN_STATUSES),
                overdue_count=sum(1 for c in assigned if _compute_is_overdue(c)),
                resolved_count=sum(1 for c in assigned if c.status == "resolved"),
            )
        )

    return AdminDashboardOut(
        analytics=analytics,
        recent_complaints=[serialize_complaint(c, viewer=current_user) for c in all_complaints[:25]],
        overdue_complaints=[serialize_complaint(c, viewer=current_user) for c in overdue_items],
        departments=[DepartmentOut.model_validate(d) for d in depts],
        officers=[ProfileOut.model_validate(o) for o in officers],
        officer_workload=workload,
    )
