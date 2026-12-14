import uuid
from datetime import datetime, timezone
from sqlalchemy import (
    Boolean,
    Column,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    JSON,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import relationship
from app.core.database import Base


def utcnow():
    return datetime.now(timezone.utc)


def new_uuid() -> str:
    return str(uuid.uuid4())


class Profile(Base):
    __tablename__ = "profiles"

    id = Column(String(36), primary_key=True, default=new_uuid)
    full_name = Column(String(150), nullable=False)
    email = Column(String(255), unique=True, index=True, nullable=False)
    phone = Column(String(40), nullable=True)
    role = Column(String(20), nullable=False, default="citizen")  # citizen | officer | admin
    preferred_language = Column(String(10), nullable=False, default="en")
    department_id = Column(String(36), ForeignKey("departments.id", ondelete="SET NULL"), nullable=True)
    password_hash = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)


class Department(Base):
    __tablename__ = "departments"

    id = Column(String(36), primary_key=True, default=new_uuid)
    name = Column(String(120), unique=True, nullable=False)
    description = Column(Text, nullable=False, default="")


class Complaint(Base):
    __tablename__ = "complaints"

    id = Column(String(36), primary_key=True, default=new_uuid)
    complaint_number = Column(String(32), unique=True, index=True, nullable=False)
    citizen_id = Column(String(36), ForeignKey("profiles.id", ondelete="CASCADE"), index=True, nullable=False)
    title = Column(String(200), nullable=False)
    description = Column(Text, nullable=False)
    category = Column(String(64), index=True, nullable=False)
    severity = Column(String(20), index=True, nullable=False, default="Medium")
    urgency_score = Column(Integer, nullable=False, default=50)
    latitude = Column(Float, nullable=False)
    longitude = Column(Float, nullable=False)
    address = Column(String(255), nullable=False)
    image_url = Column(Text, nullable=True)
    status = Column(String(32), index=True, nullable=False, default="submitted")
    assigned_department = Column(String(36), ForeignKey("departments.id", ondelete="SET NULL"), nullable=True)
    assigned_officer = Column(String(36), ForeignKey("profiles.id", ondelete="SET NULL"), index=True, nullable=True)
    ai_analysis = Column(JSON, nullable=True)
    internal_notes = Column(Text, nullable=True)
    rejection_reason = Column(Text, nullable=True)
    reopen_reason = Column(Text, nullable=True)
    resolution_verification_status = Column(String(32), nullable=False, default="unverified")
    sla_due_at = Column(DateTime(timezone=True), nullable=True)
    resolved_at = Column(DateTime(timezone=True), nullable=True)
    ward = Column(String(100), nullable=False, default="Ward 1")
    upvotes = Column(Integer, nullable=False, default=1)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    citizen = relationship("Profile", foreign_keys=[citizen_id])
    officer = relationship("Profile", foreign_keys=[assigned_officer])
    department_rel = relationship("Department", foreign_keys=[assigned_department])
    updates = relationship(
        "ComplaintUpdate",
        back_populates="complaint",
        cascade="all, delete-orphan",
        order_by="ComplaintUpdate.created_at.asc()",
    )
    evidence = relationship(
        "ResolutionEvidence",
        back_populates="complaint",
        cascade="all, delete-orphan",
        order_by="ResolutionEvidence.created_at.asc()",
    )
    duplicates = relationship(
        "ComplaintDuplicate",
        foreign_keys="ComplaintDuplicate.complaint_id",
        back_populates="complaint",
        cascade="all, delete-orphan",
    )


class ComplaintUpdate(Base):
    __tablename__ = "complaint_updates"

    id = Column(String(36), primary_key=True, default=new_uuid)
    complaint_id = Column(String(36), ForeignKey("complaints.id", ondelete="CASCADE"), index=True, nullable=False)
    updated_by = Column(String(36), ForeignKey("profiles.id", ondelete="SET NULL"), nullable=True)
    previous_status = Column(String(32), nullable=True)
    new_status = Column(String(32), nullable=False)
    comment = Column(Text, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    complaint = relationship("Complaint", back_populates="updates")
    actor = relationship("Profile", foreign_keys=[updated_by])


class ComplaintDuplicate(Base):
    __tablename__ = "complaint_duplicates"
    __table_args__ = (
        UniqueConstraint("complaint_id", "possible_duplicate_id", name="uq_complaint_duplicate_pair"),
    )

    id = Column(String(36), primary_key=True, default=new_uuid)
    complaint_id = Column(String(36), ForeignKey("complaints.id", ondelete="CASCADE"), nullable=False)
    possible_duplicate_id = Column(String(36), ForeignKey("complaints.id", ondelete="CASCADE"), nullable=False)
    similarity_score = Column(Float, nullable=False)

    complaint = relationship("Complaint", foreign_keys=[complaint_id], back_populates="duplicates")
    possible_duplicate = relationship("Complaint", foreign_keys=[possible_duplicate_id])


class Notification(Base):
    __tablename__ = "notifications"

    id = Column(String(36), primary_key=True, default=new_uuid)
    user_id = Column(String(36), ForeignKey("profiles.id", ondelete="CASCADE"), index=True, nullable=False)
    complaint_id = Column(String(36), ForeignKey("complaints.id", ondelete="CASCADE"), nullable=True)
    message = Column(Text, nullable=False)
    is_read = Column(Boolean, nullable=False, default=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)


class ResolutionEvidence(Base):
    __tablename__ = "resolution_evidence"

    id = Column(String(36), primary_key=True, default=new_uuid)
    complaint_id = Column(String(36), ForeignKey("complaints.id", ondelete="CASCADE"), nullable=False)
    image_url = Column(Text, nullable=False)
    description = Column(Text, nullable=False, default="")
    verification_state = Column(String(32), nullable=False, default="officer_submitted")
    uploaded_by = Column(String(36), ForeignKey("profiles.id", ondelete="SET NULL"), nullable=True)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    complaint = relationship("Complaint", back_populates="evidence")
    uploader = relationship("Profile", foreign_keys=[uploaded_by])
