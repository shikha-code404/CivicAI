from fastapi import APIRouter
from app.core.config import get_settings

router = APIRouter(prefix="/health", tags=["Health"])


@router.get("")
def health_check():
    settings = get_settings()
    return {
        "status": "ok",
        "app": settings.APP_NAME,
        "environment": settings.APP_ENV,
        "demo_mode": settings.DEMO_MODE,
        "ai_mode": "demo" if settings.ai_demo_mode else "gemini",
        "database": "sqlite_demo" if settings.effective_database_url.startswith("sqlite") else "postgresql",
    }
