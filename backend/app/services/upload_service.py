import base64

from fastapi import HTTPException

from app.core.config import get_settings
from app.services.ai_service import validate_image_bytes


def validate_image_url(image_url: str) -> str:
    val = image_url.strip()
    if val.startswith("data:image/"):
        try:
            header, b64 = val.split(",", 1)
            if header not in {"data:image/png;base64", "data:image/jpeg;base64", "data:image/webp;base64"}:
                raise HTTPException(status_code=400, detail="Use a JPEG, PNG or WebP image.")
            if len(b64) > ((8 * 1024 * 1024 + 2) // 3) * 4:
                raise HTTPException(status_code=400, detail="Evidence image exceeds 8MB limit.")
            raw = base64.b64decode(b64, validate=True)
            if len(raw) > 8 * 1024 * 1024:
                raise HTTPException(status_code=400, detail="Evidence image exceeds 8MB limit.")
            validate_image_bytes(raw, header[5:-7])
        except HTTPException:
            raise
        except Exception as exc:
            raise HTTPException(status_code=400, detail="Invalid evidence image.") from exc
        return val
    storage = get_settings().SUPABASE_URL.strip().rstrip("/")
    if storage.startswith("https://") and val.startswith(storage + "/storage/v1/object/"):
        return val
    raise HTTPException(status_code=400, detail="Evidence must be an uploaded image.")
