from collections import Counter, defaultdict
from datetime import datetime, timezone
from fastapi import APIRouter, Depends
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
    OfficerDashboardOut,
    OfficerWorkloadOut,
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
    open_items = [c for c in complaints if c.status in OPEN_STATUSES]
    critical = [
        c for c in complaints if c.severity in {"High", "Critical"} and c.status in OPEN_STATUSES
    ]

    resolution_hours = []
    for c in resolved:
        end_dt = c.resolved_at or c.updated_at
        if end_dt and c.created_at:
            diff = (end_dt - c.created_at).total_seconds() / 3600.0
            resolution_hours.append(max(0.5, diff))
    avg_hours = round(sum(resolution_hours) / len(resolution_hours), 1) if resolution_hours else 0.0

    cat_counts = Counter(c.category for c in complaints)
    status_counts = Counter(c.status for c in complaints)

    ward_map = defaultdict(lambda: {"total": 0, "open": 0})
    dept_map = defaultdict(lambda: {"id": None, "total": 0, "resolved": 0, "open": 0})

    for c in complaints:
        ward_map[c.ward]["total"] += 1
        if c.status in OPEN_STATUSES:
            ward_map[c.ward]["open"] += 1

        d_name = departments.get(c.assigned_department, "General Municipal Services")
        dept_map[d_name]["id"] = c.assigned_department
        dept_map[d_name]["total"] += 1
        if c.status == "resolved":
            dept_map[d_name]["resolved"] += 1
        elif c.status in OPEN_STATUSES:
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
