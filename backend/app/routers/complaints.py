from datetime import datetime, timezone
import random
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.models.complaint import Complaint, ComplaintTimeline, Notification
from app.schemas.complaint import ComplaintCreate, ComplaintOut, ComplaintStatusUpdate
from app.services.ai_service import DEPARTMENT_MAP

router = APIRouter(prefix="/complaints", tags=["Complaints"])


def _generate_reference_id(db: Session) -> str:
    year = datetime.now(timezone.utc).year
    for _ in range(10):
        num = random.randint(1000, 9999)
        ref = f"CIV-{year}-{num}"
        if not db.query(Complaint).filter(Complaint.reference_id == ref).first():
            return ref
    return f"CIV-{year}-{int(datetime.now(timezone.utc).timestamp()) % 100000}"


@router.get("", response_model=List[ComplaintOut])
def list_complaints(
    status: Optional[str] = Query(default=None),
    category: Optional[str] = Query(default=None),
    urgency: Optional[str] = Query(default=None),
    search: Optional[str] = Query(default=None),
    db: Session = Depends(get_db),
):
    query = db.query(Complaint)
    if status and status != "all":
        query = query.filter(Complaint.status == status)
    if category and category != "all":
        query = query.filter(Complaint.category == category)
    if urgency and urgency != "all":
        query = query.filter(Complaint.urgency == urgency)
    if search:
        term = f"%{search.strip()}%"
        query = query.filter(
            (Complaint.title.ilike(term))
            | (Complaint.reference_id.ilike(term))
            | (Complaint.address.ilike(term))
            | (Complaint.ward.ilike(term))
        )
    return query.order_by(Complaint.created_at.desc()).all()


@router.post("", response_model=ComplaintOut, status_code=201)
def create_complaint(payload: ComplaintCreate, db: Session = Depends(get_db)):
    ref_id = _generate_reference_id(db)
    department = payload.department or DEPARTMENT_MAP.get(payload.category, "General Municipal Services")

    complaint = Complaint(
        reference_id=ref_id,
        title=payload.title.strip(),
        description=payload.description.strip(),
        category=payload.category,
        urgency=payload.urgency,
        status="submitted",
        department=department,
        ward=payload.ward.strip(),
        address=payload.address.strip(),
        latitude=payload.latitude,
        longitude=payload.longitude,
        image_url=payload.image_url,
        citizen_name=payload.citizen_name.strip(),
        citizen_contact=payload.citizen_contact,
        ai_confidence=payload.ai_confidence,
        ai_summary=payload.ai_summary,
    )
    db.add(complaint)
    db.flush()

    db.add(
        ComplaintTimeline(
            complaint_id=complaint.id,
            status="submitted",
            note=f"Complaint {ref_id} submitted and assigned to {department}.",
            actor=complaint.citizen_name,
        )
    )
    db.add(
        Notification(
            complaint_reference=ref_id,
            title="New Grievance Registered",
            message=f"{ref_id}: {complaint.title} ({complaint.urgency.upper()}) in {complaint.ward}.",
            type="warning" if complaint.urgency in {"high", "critical"} else "info",
        )
    )
    db.commit()
    db.refresh(complaint)
    return complaint


@router.get("/track/{reference_id}", response_model=ComplaintOut)
def track_complaint(reference_id: str, db: Session = Depends(get_db)):
    complaint = (
        db.query(Complaint)
        .filter(Complaint.reference_id == reference_id.strip().upper())
        .first()
    )
    if not complaint:
        raise HTTPException(status_code=404, detail=f"Complaint '{reference_id}' not found.")
    return complaint


@router.get("/{complaint_id}", response_model=ComplaintOut)
def get_complaint(complaint_id: int, db: Session = Depends(get_db)):
    complaint = db.query(Complaint).filter(Complaint.id == complaint_id).first()
    if not complaint:
        raise HTTPException(status_code=404, detail="Complaint not found.")
    return complaint


@router.patch("/{complaint_id}/status", response_model=ComplaintOut)
def update_complaint_status(
    complaint_id: int,
    payload: ComplaintStatusUpdate,
    db: Session = Depends(get_db),
):
    complaint = db.query(Complaint).filter(Complaint.id == complaint_id).first()
    if not complaint:
        raise HTTPException(status_code=404, detail="Complaint not found.")

    complaint.status = payload.status
    if payload.assigned_officer is not None:
        complaint.assigned_officer = payload.assigned_officer.strip() or None
    if payload.resolution_notes is not None:
        complaint.resolution_notes = payload.resolution_notes.strip() or None
    if payload.resolution_photo_url is not None:
        complaint.resolution_photo_url = payload.resolution_photo_url
    if payload.internal_notes is not None:
        complaint.internal_notes = payload.internal_notes.strip() or None
    complaint.updated_at = datetime.now(timezone.utc)

    db.add(
        ComplaintTimeline(
            complaint_id=complaint.id,
            status=payload.status,
            note=payload.note.strip(),
            actor=payload.actor.strip(),
        )
    )
    db.add(
        Notification(
            complaint_reference=complaint.reference_id,
            title=f"Status Updated: {payload.status.replace('_', ' ').title()}",
            message=f"{complaint.reference_id} updated by {payload.actor}: {payload.note.strip()}",
            type="success" if payload.status == "resolved" else "info",
        )
    )
    db.commit()
    db.refresh(complaint)
    return complaint


@router.post("/{complaint_id}/upvote", response_model=ComplaintOut)
def upvote_complaint(complaint_id: int, db: Session = Depends(get_db)):
    complaint = db.query(Complaint).filter(Complaint.id == complaint_id).first()
    if not complaint:
        raise HTTPException(status_code=404, detail="Complaint not found.")

    complaint.upvotes += 1
    db.add(
        ComplaintTimeline(
            complaint_id=complaint.id,
            status=complaint.status,
            note=f"Citizen corroborated this issue (total endorsements: {complaint.upvotes}).",
            actor="Community Upvote",
        )
    )
    db.commit()
    db.refresh(complaint)
    return complaint
