import base64
from datetime import datetime, timedelta, timezone
import random
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session, joinedload
from app.core.config import get_settings
from app.core.database import get_db
from app.core.security import get_current_user, get_optional_current_user, require_roles
from app.models.complaint import (
    Complaint,
    ComplaintDuplicate,
    ComplaintUpdate,
    Department,
    Notification,
    Profile,
    ResolutionEvidence,
)
from app.schemas.complaint import (
    ComplaintAssignRequest,
    ComplaintCreate,
    ComplaintOut,
    ComplaintReopenRequest,
    ComplaintStatusUpdate,
    ComplaintUpdateOut,
    DuplicatePairOut,
    NearbyComplaintOut,
    NearbyComplaintsResponse,
    ResolutionEvidenceCreate,
    ResolutionEvidenceOut,
    ResolutionVerifyRequest,
)
from app.services.ai_service import DEPARTMENT_MAP, validate_image_bytes
from app.services.duplicate_service import (
    haversine_meters,
    obfuscate_coordinates,
    record_duplicate_links,
)
from app.services.seed_service import DEMO_ADMIN_ID, DEMO_CITIZEN_ID

router = APIRouter(prefix="/complaints", tags=["Complaints"])

OPEN_STATUSES = {"submitted", "under_review", "assigned", "in_progress", "reopened"}

VALID_TRANSITIONS = {
    "submitted": {"submitted", "under_review", "assigned", "in_progress", "rejected"},
    "under_review": {"under_review", "assigned", "in_progress", "resolved", "rejected"},
    "assigned": {"assigned", "under_review", "in_progress", "resolved", "rejected"},
    "in_progress": {"in_progress", "under_review", "resolved", "rejected"},
    "reopened": {"reopened", "under_review", "assigned", "in_progress", "resolved", "rejected"},
    "resolved": {"resolved"},
    "rejected": {"rejected"},
}


def _should_mask_private(complaint: Complaint, viewer: Optional[Profile]) -> bool:
    if viewer is None:
        return True
    if viewer.role in {"admin", "officer"}:
        return False
    return complaint.citizen_id != viewer.id


def _is_staff(viewer: Optional[Profile]) -> bool:
    return bool(viewer and viewer.role in {"officer", "admin"})


def _compute_is_overdue(complaint: Complaint) -> bool:
    if complaint.status in {"resolved", "rejected"}:
        return False
    now = datetime.now(timezone.utc)
    if complaint.sla_due_at:
        sla = (
            complaint.sla_due_at
            if complaint.sla_due_at.tzinfo
            else complaint.sla_due_at.replace(tzinfo=timezone.utc)
        )
        return now > sla
    created = (
        complaint.created_at
        if complaint.created_at.tzinfo
        else complaint.created_at.replace(tzinfo=timezone.utc)
    )
    return (now - created).total_seconds() / 3600.0 > 48.0


def _validate_evidence_image_url(image_url: str) -> str:
    val = image_url.strip()
    if val.startswith("data:image/"):
        try:
            _, b64 = val.split(",", 1)
            raw = base64.b64decode(b64)
            if len(raw) > 8 * 1024 * 1024:
                raise HTTPException(status_code=400, detail="Evidence image exceeds 8MB limit.")
            validate_image_bytes(raw)
        except HTTPException:
            raise
        except Exception as exc:
            raise HTTPException(status_code=400, detail=f"Invalid evidence image: {exc}") from exc
        return val
    if val.startswith(("https://", "http://")):
        return val
    raise HTTPException(status_code=400, detail="Evidence image must be a valid image data URL or HTTP(S) URL.")


def serialize_complaint(
    complaint: Complaint,
    viewer: Optional[Profile] = None,
    mask_private: Optional[bool] = None,
) -> ComplaintOut:
    mask = _should_mask_private(complaint, viewer) if mask_private is None else mask_private
    staff = _is_staff(viewer) or (mask_private is False and viewer is not None and viewer.role in {"officer", "admin"})

    lat, lng = complaint.latitude, complaint.longitude
    if mask:
        lat, lng = obfuscate_coordinates(lat, lng, complaint.id)

    updates = [
        ComplaintUpdateOut(
            id=u.id,
            complaint_id=u.complaint_id,
            updated_by=None if mask else u.updated_by,
            actor_name="Citizen"
            if (mask and u.actor and u.actor.role == "citizen")
            else (u.actor.full_name if u.actor else None),
            previous_status=u.previous_status,
            new_status=u.new_status,
            comment=u.comment,
            created_at=u.created_at,
        )
        for u in (complaint.updates or [])
    ]

    evidence = [
        ResolutionEvidenceOut.model_validate(ev) for ev in (complaint.evidence or [])
    ]

    possible_duplicates = [
        DuplicatePairOut(
            id=d.id,
            complaint_id=d.complaint_id,
            possible_duplicate_id=d.possible_duplicate_id,
            possible_duplicate_number=(
                d.possible_duplicate.complaint_number if d.possible_duplicate else None
            ),
            possible_duplicate_title=(
                d.possible_duplicate.title if d.possible_duplicate else None
            ),
            similarity_score=d.similarity_score,
        )
        for d in (complaint.duplicates or [])
    ]

    return ComplaintOut(
        id=complaint.id,
        complaint_number=complaint.complaint_number,
        citizen_id="redacted" if mask else complaint.citizen_id,
        citizen_name=None if mask else (complaint.citizen.full_name if complaint.citizen else None),
        title=complaint.title,
        description=complaint.description,
        category=complaint.category,
        severity=complaint.severity,  # type: ignore[arg-type]
        urgency_score=complaint.urgency_score,
        latitude=lat,
        longitude=lng,
        address=complaint.address,
        ward=complaint.ward,
        image_url=complaint.image_url,
        status=complaint.status,
        assigned_department=complaint.assigned_department,
        department_name=complaint.department_rel.name if complaint.department_rel else None,
        assigned_officer=complaint.assigned_officer,
        officer_name=complaint.officer.full_name if complaint.officer else None,
        ai_analysis=complaint.ai_analysis,
        internal_notes=complaint.internal_notes if staff else None,
        rejection_reason=complaint.rejection_reason,
        reopen_reason=complaint.reopen_reason,
        resolution_verification_status=complaint.resolution_verification_status or "unverified",
        sla_due_at=complaint.sla_due_at,
        resolved_at=complaint.resolved_at,
        is_overdue=_compute_is_overdue(complaint),
        upvotes=complaint.upvotes,
        created_at=complaint.created_at,
        updated_at=complaint.updated_at,
        updates=updates,
        evidence=evidence,
        possible_duplicates=possible_duplicates,
        coordinates_obfuscated=mask,
    )


def _generate_complaint_number(db: Session) -> str:
    year = datetime.now(timezone.utc).year
    for _ in range(10):
        num = random.randint(1000, 9999)
        ref = f"CIV-{year}-{num}"
        if not db.query(Complaint).filter(Complaint.complaint_number == ref).first():
            return ref
    return f"CIV-{year}-{int(datetime.now(timezone.utc).timestamp()) % 100000}"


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
        raise HTTPException(status_code=400, detail=f"Invalid date format: '{value}'. Use ISO-8601.") from exc


def _base_complaint_query(db: Session):
    return db.query(Complaint).options(
        joinedload(Complaint.citizen),
        joinedload(Complaint.officer),
        joinedload(Complaint.department_rel),
        joinedload(Complaint.updates).joinedload(ComplaintUpdate.actor),
        joinedload(Complaint.evidence),
        joinedload(Complaint.duplicates).joinedload(ComplaintDuplicate.possible_duplicate),
    )


@router.get("", response_model=List[ComplaintOut])
def list_complaints(
    status_filter: Optional[str] = Query(default=None, alias="status"),
    category: Optional[str] = Query(default=None),
    severity: Optional[str] = Query(default=None),
    ward: Optional[str] = Query(default=None),
    department_id: Optional[str] = Query(default=None),
    date_from: Optional[str] = Query(default=None),
    date_to: Optional[str] = Query(default=None),
    search: Optional[str] = Query(default=None),
    assigned_to_me: bool = Query(default=False),
    mine_only: bool = Query(default=False),
    db: Session = Depends(get_db),
    viewer: Optional[Profile] = Depends(get_optional_current_user),
):
    query = _base_complaint_query(db)
    if status_filter and status_filter != "all":
        query = query.filter(Complaint.status == status_filter)
    if category and category != "all":
        query = query.filter(Complaint.category == category)
    if severity and severity != "all":
        query = query.filter(Complaint.severity == severity)
    if ward and ward != "all":
        query = query.filter(Complaint.ward.ilike(f"%{ward.strip()}%"))
    if department_id and department_id != "all":
        query = query.filter(Complaint.assigned_department == department_id)

    dt_from = _parse_iso_dt(date_from, end_of_day=False)
    dt_to = _parse_iso_dt(date_to, end_of_day=True)
    if dt_from:
        query = query.filter(Complaint.created_at >= dt_from)
    if dt_to:
        query = query.filter(Complaint.created_at <= dt_to)

    if assigned_to_me and viewer:
        query = query.filter(Complaint.assigned_officer == viewer.id)
    if mine_only and viewer:
        query = query.filter(Complaint.citizen_id == viewer.id)

    if search and search.strip():
        term = f"%{search.strip()}%"
        query = query.filter(
            (Complaint.title.ilike(term))
            | (Complaint.complaint_number.ilike(term))
            | (Complaint.address.ilike(term))
            | (Complaint.ward.ilike(term))
        )

    rows = query.order_by(Complaint.created_at.desc()).all()
    return [serialize_complaint(c, viewer=viewer) for c in rows]


@router.get("/nearby", response_model=NearbyComplaintsResponse)
def get_nearby_complaints(
    latitude: float = Query(..., ge=-90, le=90),
    longitude: float = Query(..., ge=-180, le=180),
    radius_meters: float = Query(default=500.0, ge=50.0, le=10000.0),
    category: Optional[str] = Query(default=None),
    status_filter: Optional[str] = Query(default=None, alias="status"),
    reference_complaint_id: Optional[str] = Query(default=None),
    db: Session = Depends(get_db),
    viewer: Optional[Profile] = Depends(get_optional_current_user),
):
    query = _base_complaint_query(db)
    if category and category != "all":
        query = query.filter(Complaint.category == category)
    if status_filter and status_filter != "all":
        query = query.filter(Complaint.status == status_filter)

    dup_scores = {}
    if reference_complaint_id:
        links = (
            db.query(ComplaintDuplicate)
            .filter(ComplaintDuplicate.complaint_id == reference_complaint_id)
            .all()
        )
        dup_scores = {l.possible_duplicate_id: l.similarity_score for l in links}

    items: List[NearbyComplaintOut] = []
    for c in query.all():
        if reference_complaint_id and c.id == reference_complaint_id:
            continue
        dist = haversine_meters(latitude, longitude, c.latitude, c.longitude)
        if dist > radius_meters:
            continue

        mask = _should_mask_private(c, viewer)
        lat, lng = obfuscate_coordinates(c.latitude, c.longitude, c.id) if mask else (c.latitude, c.longitude)
        sim_score = dup_scores.get(c.id)
        is_dup = sim_score is not None or (
            dist <= 400.0 and (not category or c.category == category) and c.status in OPEN_STATUSES
        )

        items.append(
            NearbyComplaintOut(
                id=c.id,
                complaint_number=c.complaint_number,
                title=c.title,
                category=c.category,
                severity=c.severity,  # type: ignore[arg-type]
                urgency_score=c.urgency_score,
                status=c.status,
                ward=c.ward,
                address=c.address,
                latitude=lat,
                longitude=lng,
                distance_meters=round(dist, 1),
                upvotes=c.upvotes,
                created_at=c.created_at,
                is_possible_duplicate=is_dup,
                similarity_score=sim_score,
                coordinates_obfuscated=mask,
            )
        )

    items.sort(key=lambda x: x.distance_meters)
    return NearbyComplaintsResponse(
        center_latitude=latitude,
        center_longitude=longitude,
        radius_meters=radius_meters,
        total=len(items),
        items=items,
    )


@router.post("", response_model=ComplaintOut, status_code=201)
def create_complaint(
    payload: ComplaintCreate,
    db: Session = Depends(get_db),
    current_user: Optional[Profile] = Depends(get_optional_current_user),
):
    settings = get_settings()
    if not current_user:
        if not settings.DEMO_MODE:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Authentication required to submit a complaint.",
            )
        citizen = db.query(Profile).filter(Profile.id == DEMO_CITIZEN_ID).first()
        if not citizen:
            citizen = db.query(Profile).filter(Profile.role == "citizen").first()
        if not citizen:
            raise HTTPException(status_code=400, detail="No demo citizen profile available.")
        citizen_id = citizen.id
    else:
        citizen_id = current_user.id

    dept_name = payload.department_name or DEPARTMENT_MAP.get(payload.category, "General Municipal Services")
    dept = db.query(Department).filter(Department.name == dept_name).first()
    if not dept:
        dept = Department(name=dept_name, description=f"Municipal handling for {dept_name}")
        db.add(dept)
        db.flush()

    image_url = (
        _validate_evidence_image_url(payload.image_url)
        if payload.image_url and payload.image_url.strip()
        else None
    )

    now = datetime.now(timezone.utc)
    sla_hours = 12 if payload.severity == "Critical" else 24 if payload.severity == "High" else 48
    complaint_number = _generate_complaint_number(db)
    complaint = Complaint(
        complaint_number=complaint_number,
        citizen_id=citizen_id,
        title=payload.title.strip(),
        description=payload.description.strip(),
        category=payload.category,
        severity=payload.severity,
        urgency_score=payload.urgency_score,
        latitude=payload.latitude,
        longitude=payload.longitude,
        address=payload.address.strip(),
        ward=payload.ward.strip(),
        image_url=image_url,
        status="submitted",
        assigned_department=dept.id,
        sla_due_at=now + timedelta(hours=sla_hours),
        ai_analysis=payload.ai_analysis,
    )
    db.add(complaint)
    db.flush()

    record_duplicate_links(db, complaint, radius_meters=400.0)

    db.add(
        ComplaintUpdate(
            complaint_id=complaint.id,
            updated_by=citizen_id,
            previous_status=None,
            new_status="submitted",
            comment=f"Complaint {complaint_number} submitted and routed to {dept.name}.",
        )
    )

    admin_user = db.query(Profile).filter(Profile.id == DEMO_ADMIN_ID).first() or db.query(Profile).filter(Profile.role == "admin").first()
    if admin_user:
        db.add(
            Notification(
                user_id=admin_user.id,
                complaint_id=complaint.id,
                message=f"New grievance {complaint_number}: {complaint.title} ({complaint.severity}) in {complaint.ward}.",
            )
        )

    db.commit()
    created = _base_complaint_query(db).filter(Complaint.id == complaint.id).first()
    return serialize_complaint(created, viewer=current_user, mask_private=False)


@router.get("/track/{reference_id}", response_model=ComplaintOut)
def track_complaint(
    reference_id: str,
    db: Session = Depends(get_db),
    viewer: Optional[Profile] = Depends(get_optional_current_user),
):
    complaint = (
        _base_complaint_query(db)
        .filter(Complaint.complaint_number == reference_id.strip().upper())
        .first()
    )
    if not complaint:
        raise HTTPException(status_code=404, detail=f"Complaint '{reference_id}' not found.")
    return serialize_complaint(complaint, viewer=viewer)


@router.get("/{complaint_id}", response_model=ComplaintOut)
def get_complaint(
    complaint_id: str,
    db: Session = Depends(get_db),
    viewer: Optional[Profile] = Depends(get_optional_current_user),
):
    complaint = _base_complaint_query(db).filter(Complaint.id == complaint_id).first()
    if not complaint:
        raise HTTPException(status_code=404, detail="Complaint not found.")
    return serialize_complaint(complaint, viewer=viewer)


@router.patch("/{complaint_id}/assign", response_model=ComplaintOut)
def assign_complaint(
    complaint_id: str,
    payload: ComplaintAssignRequest,
    db: Session = Depends(get_db),
    current_user: Profile = Depends(require_roles(["admin"])),
):
    complaint = _base_complaint_query(db).filter(Complaint.id == complaint_id).first()
    if not complaint:
        raise HTTPException(status_code=404, detail="Complaint not found.")

    if payload.assigned_department:
        dept = db.query(Department).filter(Department.id == payload.assigned_department).first()
        if not dept:
            raise HTTPException(status_code=404, detail="Department not found.")
        complaint.assigned_department = dept.id

    assigned_officer_profile: Optional[Profile] = None
    if payload.assigned_officer:
        assigned_officer_profile = (
            db.query(Profile)
            .filter(Profile.id == payload.assigned_officer, Profile.role == "officer")
            .first()
        )
        if not assigned_officer_profile:
            raise HTTPException(status_code=404, detail="Target officer profile not found.")
        complaint.assigned_officer = assigned_officer_profile.id

    prev_status = complaint.status
    if payload.assigned_officer and complaint.status in {"submitted", "under_review", "reopened"}:
        complaint.status = "assigned"
    complaint.updated_at = datetime.now(timezone.utc)

    db.add(
        ComplaintUpdate(
            complaint_id=complaint.id,
            updated_by=current_user.id,
            previous_status=prev_status,
            new_status=complaint.status,
            comment=payload.comment.strip(),
        )
    )
    db.add(
        Notification(
            user_id=complaint.citizen_id,
            complaint_id=complaint.id,
            message=f"{complaint.complaint_number} assigned to {assigned_officer_profile.full_name if assigned_officer_profile else 'department team'}.",
        )
    )
    if assigned_officer_profile:
        db.add(
            Notification(
                user_id=assigned_officer_profile.id,
                complaint_id=complaint.id,
                message=f"Complaint {complaint.complaint_number} ({complaint.severity}) has been assigned to you.",
            )
        )

    db.commit()
    updated = _base_complaint_query(db).filter(Complaint.id == complaint.id).first()
    return serialize_complaint(updated, viewer=current_user)


@router.patch("/{complaint_id}/status", response_model=ComplaintOut)
def update_complaint_status(
    complaint_id: str,
    payload: ComplaintStatusUpdate,
    db: Session = Depends(get_db),
    current_user: Profile = Depends(require_roles(["officer", "admin"])),
):
    complaint = _base_complaint_query(db).filter(Complaint.id == complaint_id).first()
    if not complaint:
        raise HTTPException(status_code=404, detail="Complaint not found.")

    if current_user.role == "officer" and complaint.assigned_officer != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Officers can only update complaints assigned to them.",
        )

    prev_status = complaint.status
    allowed_next = VALID_TRANSITIONS.get(prev_status, set())
    if payload.status not in allowed_next:
        raise HTTPException(
            status_code=400,
            detail=f"Invalid status transition from '{prev_status}' to '{payload.status}'.",
        )

    clean_comment = payload.comment.strip()
    if payload.status == "rejected":
        if len(clean_comment) < 5:
            raise HTTPException(
                status_code=400,
                detail="A detailed rejection reason (at least 5 characters) is required.",
            )
        complaint.rejection_reason = clean_comment

    if payload.status == "resolved":
        if len(clean_comment) < 5:
            raise HTTPException(
                status_code=400,
                detail="A resolution comment (at least 5 characters) is required.",
            )
        has_existing_evidence = bool(complaint.evidence)
        has_new_evidence = bool(payload.evidence_image_url and payload.evidence_image_url.strip())
        has_na_reason = bool(
            payload.evidence_not_applicable_reason and payload.evidence_not_applicable_reason.strip()
        )
        if not (has_existing_evidence or has_new_evidence or has_na_reason):
            raise HTTPException(
                status_code=400,
                detail="Resolution requires supporting evidence photo or an explicit justification.",
            )
        if has_new_evidence and payload.evidence_image_url:
            validated_url = _validate_evidence_image_url(payload.evidence_image_url)
            db.add(
                ResolutionEvidence(
                    complaint_id=complaint.id,
                    image_url=validated_url,
                    description=(payload.evidence_description or clean_comment).strip(),
                    verification_state="officer_submitted",
                    uploaded_by=current_user.id,
                )
            )
        complaint.resolved_at = datetime.now(timezone.utc)
        complaint.resolution_verification_status = "pending_verification"

    complaint.status = payload.status
    if payload.internal_notes is not None:
        complaint.internal_notes = payload.internal_notes.strip() or None
    if current_user.role == "admin":
        if payload.assigned_officer is not None:
            complaint.assigned_officer = payload.assigned_officer or None
        if payload.assigned_department is not None:
            complaint.assigned_department = payload.assigned_department or None
    complaint.updated_at = datetime.now(timezone.utc)

    db.add(
        ComplaintUpdate(
            complaint_id=complaint.id,
            updated_by=current_user.id,
            previous_status=prev_status,
            new_status=payload.status,
            comment=clean_comment,
        )
    )
    db.add(
        Notification(
            user_id=complaint.citizen_id,
            complaint_id=complaint.id,
            message=f"{complaint.complaint_number} updated to {payload.status.replace('_', ' ').title()}: {clean_comment}",
        )
    )
    db.commit()
    updated = _base_complaint_query(db).filter(Complaint.id == complaint.id).first()
    return serialize_complaint(updated, viewer=current_user)


@router.post("/{complaint_id}/evidence", response_model=ComplaintOut)
def upload_resolution_evidence(
    complaint_id: str,
    payload: ResolutionEvidenceCreate,
    db: Session = Depends(get_db),
    current_user: Profile = Depends(require_roles(["officer", "admin"])),
):
    complaint = _base_complaint_query(db).filter(Complaint.id == complaint_id).first()
    if not complaint:
        raise HTTPException(status_code=404, detail="Complaint not found.")

    if current_user.role == "officer" and complaint.assigned_officer != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Officers can only upload evidence for assigned complaints.",
        )

    validated_url = _validate_evidence_image_url(payload.image_url)
    db.add(
        ResolutionEvidence(
            complaint_id=complaint.id,
            image_url=validated_url,
            description=payload.description.strip(),
            verification_state="officer_submitted",
            uploaded_by=current_user.id,
        )
    )
    if complaint.resolution_verification_status == "unverified":
        complaint.resolution_verification_status = "pending_verification"
    complaint.updated_at = datetime.now(timezone.utc)
    db.commit()

    updated = _base_complaint_query(db).filter(Complaint.id == complaint.id).first()
    return serialize_complaint(updated, viewer=current_user)


@router.post("/{complaint_id}/reopen", response_model=ComplaintOut)
def reopen_complaint(
    complaint_id: str,
    payload: ComplaintReopenRequest,
    db: Session = Depends(get_db),
    current_user: Profile = Depends(get_current_user),
):
    complaint = _base_complaint_query(db).filter(Complaint.id == complaint_id).first()
    if not complaint:
        raise HTTPException(status_code=404, detail="Complaint not found.")

    if current_user.role != "admin" and complaint.citizen_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only the reporting citizen or an administrator can reopen this complaint.",
        )

    if complaint.status not in {"resolved", "rejected"}:
        raise HTTPException(
            status_code=400,
            detail="Only resolved or rejected complaints can be reopened.",
        )

    prev_status = complaint.status
    reason = payload.reason.strip()
    complaint.status = "reopened"
    complaint.reopen_reason = reason
    complaint.resolved_at = None
    complaint.resolution_verification_status = "disputed"
    complaint.updated_at = datetime.now(timezone.utc)

    db.add(
        ComplaintUpdate(
            complaint_id=complaint.id,
            updated_by=current_user.id,
            previous_status=prev_status,
            new_status="reopened",
            comment=f"Complaint reopened by citizen: {reason}",
        )
    )

    if complaint.assigned_officer:
        db.add(
            Notification(
                user_id=complaint.assigned_officer,
                complaint_id=complaint.id,
                message=f"Complaint {complaint.complaint_number} was reopened: {reason}",
            )
        )
    admin_user = db.query(Profile).filter(Profile.role == "admin").first()
    if admin_user:
        db.add(
            Notification(
                user_id=admin_user.id,
                complaint_id=complaint.id,
                message=f"Complaint {complaint.complaint_number} reopened and requires review.",
            )
        )

    db.commit()
    updated = _base_complaint_query(db).filter(Complaint.id == complaint.id).first()
    return serialize_complaint(updated, viewer=current_user)


@router.post("/{complaint_id}/verify-resolution", response_model=ComplaintOut)
def verify_resolution(
    complaint_id: str,
    payload: ResolutionVerifyRequest,
    db: Session = Depends(get_db),
    current_user: Profile = Depends(get_current_user),
):
    complaint = _base_complaint_query(db).filter(Complaint.id == complaint_id).first()
    if not complaint:
        raise HTTPException(status_code=404, detail="Complaint not found.")

    if payload.verification_state == "admin_verified" and current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Only administrators can mark admin_verified.")
    if current_user.role == "citizen" and complaint.citizen_id != current_user.id:
        raise HTTPException(status_code=403, detail="You can only verify your own complaint.")
    if current_user.role == "officer":
        raise HTTPException(status_code=403, detail="Officers cannot self-verify their own resolution.")

    complaint.resolution_verification_status = payload.verification_state
    for ev in complaint.evidence:
        ev.verification_state = payload.verification_state

    note = payload.comment.strip() if payload.comment else f"Resolution verification updated to {payload.verification_state.replace('_', ' ')}."
    db.add(
        ComplaintUpdate(
            complaint_id=complaint.id,
            updated_by=current_user.id,
            previous_status=complaint.status,
            new_status=complaint.status,
            comment=note,
        )
    )
    if complaint.assigned_officer:
        db.add(
            Notification(
                user_id=complaint.assigned_officer,
                complaint_id=complaint.id,
                message=f"{complaint.complaint_number} resolution verification: {payload.verification_state.replace('_', ' ')}.",
            )
        )
    db.commit()
    updated = _base_complaint_query(db).filter(Complaint.id == complaint.id).first()
    return serialize_complaint(updated, viewer=current_user)


@router.post("/{complaint_id}/upvote", response_model=ComplaintOut)
def upvote_complaint(
    complaint_id: str,
    db: Session = Depends(get_db),
    viewer: Optional[Profile] = Depends(get_optional_current_user),
):
    complaint = _base_complaint_query(db).filter(Complaint.id == complaint_id).first()
    if not complaint:
        raise HTTPException(status_code=404, detail="Complaint not found.")

    complaint.upvotes += 1
    db.add(
        ComplaintUpdate(
            complaint_id=complaint.id,
            updated_by=viewer.id if viewer else None,
            previous_status=complaint.status,
            new_status=complaint.status,
            comment=f"Citizen corroborated this issue (total endorsements: {complaint.upvotes}).",
        )
    )
    db.commit()
    updated = _base_complaint_query(db).filter(Complaint.id == complaint.id).first()
    return serialize_complaint(updated, viewer=viewer)
