from typing import Optional
from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.schemas.complaint import (
    AIAnalyzeResponse,
    AIChatRequest,
    AIChatResponse,
    DuplicateCheckRequest,
    DuplicateCheckResponse,
    SupportedLanguage,
)
from app.services.upload_service import validate_image_url
from app.services.ai_service import analyze_civic_image
from app.services.chat_service import run_ai_chat
from app.services.duplicate_service import find_duplicate_candidates

router = APIRouter(prefix="/ai", tags=["AI & Duplicate Detection"])

MAX_IMAGE_BYTES = 8 * 1024 * 1024


@router.post("/analyze-image", response_model=AIAnalyzeResponse)
async def analyze_image(
    file: UploadFile = File(...),
    hint: Optional[str] = Form(default=None),
    language: SupportedLanguage = Form(default="en"),
):
    content_type = file.content_type or ""
    if not content_type.startswith("image/"):
        raise HTTPException(status_code=400, detail="Uploaded file must be an image.")

    image_bytes = await file.read(MAX_IMAGE_BYTES + 1)
    if not image_bytes:
        raise HTTPException(status_code=400, detail="Uploaded image is empty.")
    if len(image_bytes) > MAX_IMAGE_BYTES:
        raise HTTPException(status_code=400, detail="Image exceeds 8MB limit.")

    try:
        return await analyze_civic_image(
            image_bytes=image_bytes,
            mime_type=content_type,
            filename=file.filename or "upload.jpg",
            user_hint=hint,
            language=language,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.post("/check-duplicates", response_model=DuplicateCheckResponse)
def check_duplicates(payload: DuplicateCheckRequest, db: Session = Depends(get_db)):
    if payload.image_data_url:
        validate_image_url(payload.image_data_url)
    return find_duplicate_candidates(
        db=db,
        category=payload.category,
        latitude=payload.latitude,
        longitude=payload.longitude,
        title=payload.title,
        description=payload.description,
        image_data_url=payload.image_data_url,
        radius_meters=payload.radius_meters,
        public=True,
    )


@router.post("/chat", response_model=AIChatResponse)
async def ai_chat(payload: AIChatRequest, db: Session = Depends(get_db)):
    return await run_ai_chat(payload, db)
