from collections import Counter, defaultdict
from datetime import datetime, timezone
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.core.security import get_current_user, require_roles
from app.models.complaint import Complaint, Department, Notification, Profile
from app.routers.complaints import serialize_complaint
from app.schemas.complaint import (
    AdminDashboardOut,
    AnalyticsSummary,
    CategoryCount,
    CitizenDashboardOut,
    DepartmentOut,
    DepartmentPerf,
    OfficerDashboardOut,
    ProfileOut,
    StatusCount,
    WardCount,
)

router = APIRouter(prefix="/dashboard", tags=["Dashboards"])


def compute_analytics(db: Session) -> AnalyticsSummary:
    complaints = db.query(Complaint).all()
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
            by_category=[],
            by_status=[],
            by_ward=[],
            by_department=[],
        )

    resolved = [c for c in complaints if c.status == "resolved"]
    open_items = [c for c in complaints if c.status in {"submitted", "acknowledged", "in_progress"}]
    critical = [
        c for c in complaints if c.severity in {"High", "Critical"} and c.status != "resolved"
    ]

    resolution_hours = []
    for c in resolved:
        if c.updated_at and c.created_at:
            diff = (c.updated_at - c.created_at).total_seconds() / 3600.0
            resolution_hours.append(max(1.0, diff))
    avg_hours = round(sum(resolution_hours) / len(resolution_hours), 1) if resolution_hours else 18.0

    cat_counts = Counter(c.category for c in complaints)
    status_counts = Counter(c.status for c in complaints)

    ward_map = defaultdict(lambda: {"total": 0, "open": 0})
    dept_map = defaultdict(lambda: {"id": None, "total": 0, "resolved": 0, "open": 0})

    for c in complaints:
        ward_map[c.ward]["total"] += 1
        if c.status != "resolved":
            ward_map[c.ward]["open"] += 1

        d_name = departments.get(c.assigned_department, "General Municipal Services")
        dept_map[d_name]["id"] = c.assigned_department
        dept_map[d_name]["total"] += 1
        if c.status == "resolved":
            dept_map[d_name]["resolved"] += 1
        else:
            dept_map[d_name]["open"] += 1

    return AnalyticsSummary(
        total_complaints=total,
        open_complaints=len(open_items),
        resolved_complaints=len(resolved),
        critical_complaints=len(critical),
        resolution_rate_percent=round((len(resolved) / total) * 100, 1),
        avg_resolution_hours=avg_hours,
        by_category=[CategoryCount(category=k, count=v) for k, v in cat_counts.most_common()],
        by_status=[StatusCount(status=k, count=v) for k, v in status_counts.items()],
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
            )
            for name, vals in sorted(dept_map.items(), key=lambda x: -x[1]["total"])
        ],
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
    pending = sum(1 for c in own_complaints if c.status in {"submitted", "acknowledged", "in_progress"})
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
        recent_complaints=[serialize_complaint(c) for c in own_complaints[:5]],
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
    now = datetime.now(timezone.utc)

    pending = sum(1 for c in queue if c.status in {"submitted", "acknowledged", "in_progress"})
    high_priority = sum(
        1 for c in queue if c.severity in {"High", "Critical"} and c.status != "resolved"
    )
    overdue = 0
    for c in queue:
        if c.status not in {"resolved", "rejected"}:
            created = c.created_at if c.created_at.tzinfo else c.created_at.replace(tzinfo=timezone.utc)
            if (now - created).total_seconds() / 3600.0 > 48:
                overdue += 1

    return OfficerDashboardOut(
        assigned_complaints=len(queue),
        pending_complaints=pending,
        high_priority_complaints=high_priority,
        overdue_complaints=overdue,
        queue=[serialize_complaint(c) for c in queue],
    )


@router.get("/admin", response_model=AdminDashboardOut)
def admin_dashboard(
    db: Session = Depends(get_db),
    _: Profile = Depends(require_roles(["admin"])),
):
    analytics = compute_analytics(db)
    recent = db.query(Complaint).order_by(Complaint.created_at.desc()).limit(10).all()
    depts = db.query(Department).order_by(Department.name.asc()).all()
    officers = db.query(Profile).filter(Profile.role == "officer").order_by(Profile.full_name.asc()).all()

    return AdminDashboardOut(
        analytics=analytics,
        recent_complaints=[serialize_complaint(c) for c in recent],
        departments=[DepartmentOut.model_validate(d) for d in depts],
        officers=[ProfileOut.model_validate(o) for o in officers],
    )
