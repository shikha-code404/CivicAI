from datetime import datetime
from typing import Any, Dict, List, Literal, Optional
from pydantic import BaseModel, Field

ComplaintCategory = Literal[
    "pothole_road_damage",
    "garbage_waste_overflow",
    "broken_streetlight",
    "water_leakage",
    "drainage_sewage",
    "damaged_footpath",
    "traffic_signal_damage",
    "public_property_damage",
    "other_civic_issues",
]

SeverityLabel = Literal["Low", "Medium", "High", "Critical"]
SupportedLanguage = Literal["en", "hi", "mr"]
UserRole = Literal["citizen", "officer", "admin"]

ComplaintStatus = Literal[
    "submitted",
    "under_review",
    "assigned",
    "in_progress",
    "resolved",
    "rejected",
    "reopened",
]

VerificationState = Literal[
    "officer_submitted",
    "citizen_confirmed",
    "disputed",
    "admin_verified",
]


# --- Auth & Profiles ---
class ProfileOut(BaseModel):
    id: str
    full_name: str
    email: str
    phone: Optional[str] = None
    role: UserRole
    preferred_language: SupportedLanguage = "en"
    department_id: Optional[str] = None
    created_at: datetime

    model_config = {"from_attributes": True}


class LoginRequest(BaseModel):
    email: str = Field(..., min_length=3, max_length=255)
    password: str = Field(..., min_length=6, max_length=128)


class SignupRequest(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=150)
    email: str = Field(..., min_length=3, max_length=255)
    password: str = Field(..., min_length=6, max_length=128)
    phone: Optional[str] = Field(default=None, max_length=40)
    role: UserRole = "citizen"
    preferred_language: SupportedLanguage = "en"


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: ProfileOut


# --- Departments ---
class DepartmentCreate(BaseModel):
    name: str = Field(..., min_length=2, max_length=120)
    description: str = Field(default="", max_length=500)


class DepartmentOut(BaseModel):
    id: str
    name: str
    description: str

    model_config = {"from_attributes": True}


# --- Updates & Evidence ---
class ComplaintUpdateCreate(BaseModel):
    comment: str = Field(..., min_length=2, max_length=1000)
    new_status: Optional[ComplaintStatus] = None


class ComplaintUpdateOut(BaseModel):
    id: str
    complaint_id: str
    updated_by: Optional[str] = None
    actor_name: Optional[str] = None
    previous_status: Optional[str] = None
    new_status: str
    comment: str
    created_at: datetime

    model_config = {"from_attributes": True}


class ResolutionEvidenceOut(BaseModel):
    id: str
    complaint_id: str
    image_url: str
    description: str
    verification_state: str = "officer_submitted"
    uploaded_by: Optional[str] = None
    created_at: datetime

    model_config = {"from_attributes": True}


class ResolutionEvidenceCreate(BaseModel):
    image_url: str = Field(..., min_length=10)
    description: str = Field(default="", max_length=500)


class ComplaintReopenRequest(BaseModel):
    reason: str = Field(..., min_length=5, max_length=1000)


class ResolutionVerifyRequest(BaseModel):
    verification_state: Literal["citizen_confirmed", "disputed", "admin_verified"]
    comment: Optional[str] = Field(default=None, max_length=500)


class DuplicatePairOut(BaseModel):
    id: str
    complaint_id: str
    possible_duplicate_id: str
    possible_duplicate_number: Optional[str] = None
    possible_duplicate_title: Optional[str] = None
    similarity_score: float

    model_config = {"from_attributes": True}


# --- Complaints ---
class ComplaintCreate(BaseModel):
    title: str = Field(..., min_length=5, max_length=200)
    description: str = Field(..., min_length=10, max_length=2000)
    category: ComplaintCategory
    severity: SeverityLabel = "Medium"
    urgency_score: int = Field(default=50, ge=0, le=100)
    latitude: float = Field(..., ge=-90, le=90)
    longitude: float = Field(..., ge=-180, le=180)
    address: str = Field(..., min_length=3, max_length=255)
    ward: str = Field(default="Ward 1", min_length=2, max_length=100)
    image_url: Optional[str] = None
    department_name: Optional[str] = None
    ai_analysis: Optional[Dict[str, Any]] = None


class ComplaintStatusUpdate(BaseModel):
    status: ComplaintStatus
    comment: str = Field(..., min_length=3, max_length=1000)
    assigned_officer: Optional[str] = None
    assigned_department: Optional[str] = None
    internal_notes: Optional[str] = Field(default=None, max_length=2000)
    evidence_image_url: Optional[str] = None
    evidence_description: Optional[str] = Field(default=None, max_length=500)
    evidence_not_applicable_reason: Optional[str] = Field(default=None, max_length=300)


class ComplaintAssignRequest(BaseModel):
    assigned_officer: Optional[str] = None
    assigned_department: Optional[str] = None
    comment: str = Field(default="Assigned by municipal administrator.", min_length=3, max_length=500)


class ComplaintOut(BaseModel):
    id: str
    complaint_number: str
    citizen_id: str
    citizen_name: Optional[str] = None
    title: str
    description: str
    category: str
    severity: SeverityLabel
    urgency_score: int
    latitude: float
    longitude: float
    address: str
    ward: str
    image_url: Optional[str] = None
    status: str
    assigned_department: Optional[str] = None
    department_name: Optional[str] = None
    assigned_officer: Optional[str] = None
    officer_name: Optional[str] = None
    ai_analysis: Optional[Dict[str, Any]] = None
    internal_notes: Optional[str] = None
    rejection_reason: Optional[str] = None
    reopen_reason: Optional[str] = None
    resolution_verification_status: str = "unverified"
    sla_due_at: Optional[datetime] = None
    resolved_at: Optional[datetime] = None
    is_overdue: bool = False
    upvotes: int
    created_at: datetime
    updated_at: datetime
    updates: List[ComplaintUpdateOut] = []
    evidence: List[ResolutionEvidenceOut] = []
    possible_duplicates: List[DuplicatePairOut] = []
    coordinates_obfuscated: bool = False

    model_config = {"from_attributes": True}


class NearbyComplaintOut(BaseModel):
    id: str
    complaint_number: str
    title: str
    category: str
    severity: SeverityLabel
    urgency_score: int
    status: str
    ward: str
    address: str
    latitude: float
    longitude: float
    distance_meters: float
    upvotes: int
    created_at: datetime
    is_possible_duplicate: bool = False
    similarity_score: Optional[float] = None
    coordinates_obfuscated: bool = False


class NearbyComplaintsResponse(BaseModel):
    center_latitude: float
    center_longitude: float
    radius_meters: float
    total: int
    items: List[NearbyComplaintOut]


class PaginatedComplaintsOut(BaseModel):
    items: List[ComplaintOut]
    total: int
    page: int
    page_size: int
    total_pages: int


# --- AI Analysis, Duplicate Check & Chat ---
class AIAnalyzeResponse(BaseModel):
    detected_issue: str
    category: ComplaintCategory
    short_title: str
    detailed_description: str
    severity: SeverityLabel
    urgency_score: int = Field(..., ge=0, le=100)
    recommended_department: str
    suggested_action: str
    safety_concerns: List[str]
    confidence_score: float = Field(..., ge=0.0, le=1.0)
    additional_information_required: List[str]
    language: SupportedLanguage = "en"
    analysis_source: Literal["gemini_vision", "demo_fallback"]
    is_demo_output: bool
    ai_initial_severity: SeverityLabel
    ai_initial_urgency_score: int = Field(..., ge=0, le=100)
    applied_urgency_rules: List[str]
    urgency_assessment_basis: str
    fallback_reason: Optional[str] = None


class DuplicateCheckRequest(BaseModel):
    category: str
    latitude: float = Field(..., ge=-90, le=90)
    longitude: float = Field(..., ge=-180, le=180)
    title: Optional[str] = None
    description: Optional[str] = None
    image_data_url: Optional[str] = None
    radius_meters: float = Field(default=400.0, ge=50.0, le=5000.0)


class DuplicateCandidate(BaseModel):
    id: str
    complaint_number: str
    title: str
    category: str
    status: str
    address: str
    distance_meters: float
    similarity_score: float
    text_similarity: float
    image_similarity: float
    hours_since_submitted: float
    upvotes: int


class DuplicateCheckResponse(BaseModel):
    has_potential_duplicates: bool
    possible_duplicate_ids: List[str]
    highest_similarity_score: float
    closest_distance_meters: Optional[float] = None
    duplicate_warning: Optional[str] = None
    candidates: List[DuplicateCandidate]


class AIChatMessage(BaseModel):
    role: Literal["user", "assistant"]
    content: str


class AIChatRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=2000)
    language: SupportedLanguage = "en"
    complaint_draft: Optional[str] = None
    history: List[AIChatMessage] = []


class AIChatResponse(BaseModel):
    reply: str
    suggested_rewrite: Optional[str] = None
    missing_information: List[str] = []
    detected_reference_id: Optional[str] = None
    analysis_source: Literal["gemini_chat", "demo_fallback"]
    is_demo_output: bool


# --- Notifications ---
class NotificationOut(BaseModel):
    id: str
    user_id: str
    complaint_id: Optional[str] = None
    message: str
    is_read: bool
    created_at: datetime

    model_config = {"from_attributes": True}


# --- Analytics & Dashboards ---
class CategoryCount(BaseModel):
    category: str
    count: int


class StatusCount(BaseModel):
    status: str
    count: int


class SeverityCount(BaseModel):
    severity: str
    count: int


class TrendPoint(BaseModel):
    label: str
    reported: int
    resolved: int


class HotspotPoint(BaseModel):
    ward: str
    latitude: float
    longitude: float
    total: int
    open_count: int
    critical_or_high: int


class WardCount(BaseModel):
    ward: str
    count: int
    open_count: int


class DepartmentPerf(BaseModel):
    department_id: Optional[str] = None
    department_name: str
    total: int
    resolved: int
    open: int
    resolution_rate_percent: float
    avg_resolution_hours: Optional[float] = None


class AnalyticsSummary(BaseModel):
    total_complaints: int
    open_complaints: int
    resolved_complaints: int
    critical_complaints: int
    resolution_rate_percent: float
    avg_resolution_hours: float
    demo_record_count: int = 0
    live_record_count: int = 0
    by_category: List[CategoryCount]
    by_status: List[StatusCount]
    by_severity: List[SeverityCount] = []
    by_ward: List[WardCount]
    by_department: List[DepartmentPerf]
    weekly_trends: List[TrendPoint] = []
    monthly_trends: List[TrendPoint] = []
    hotspots: List[HotspotPoint] = []


class CivicInsightItem(BaseModel):
    kind: str
    title: str
    detail: str
    severity: Literal["info", "warning", "critical"] = "info"


class CivicInsightsResponse(BaseModel):
    sufficient_data: bool
    record_count: int
    executive_summary: str
    insights: List[CivicInsightItem]
    analysis_source: Literal["gemini_analytics", "deterministic_db"]
    is_demo_output: bool


class CitizenDashboardOut(BaseModel):
    total_complaints: int
    pending_complaints: int
    resolved_complaints: int
    recent_complaints: List[ComplaintOut]
    unread_notifications: int


class OfficerDashboardOut(BaseModel):
    assigned_complaints: int
    pending_complaints: int
    high_priority_complaints: int
    overdue_complaints: int
    queue: List[ComplaintOut]


class OfficerWorkloadOut(BaseModel):
    officer_id: str
    full_name: str
    email: str
    department_id: Optional[str] = None
    assigned_count: int
    open_count: int
    overdue_count: int
    resolved_count: int


class AdminDashboardOut(BaseModel):
    analytics: AnalyticsSummary
    recent_complaints: List[ComplaintOut]
    overdue_complaints: List[ComplaintOut] = []
    departments: List[DepartmentOut]
    officers: List[ProfileOut]
    officer_workload: List[OfficerWorkloadOut] = []
