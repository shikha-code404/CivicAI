from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.core.security import require_roles
from app.models.complaint import Profile
from app.routers.dashboards import compute_analytics
from app.schemas.complaint import AnalyticsSummary

router = APIRouter(prefix="/analytics", tags=["Analytics"])


@router.get("", response_model=AnalyticsSummary)
def get_analytics(
    db: Session = Depends(get_db),
    _: Profile = Depends(require_roles(["admin", "officer"])),
):
    return compute_analytics(db)
