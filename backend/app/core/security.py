import hashlib
import hmac
import secrets
from datetime import datetime, timedelta, timezone
from typing import Iterable, Optional
import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session
from app.core.config import get_settings
from app.core.database import get_db
from app.models.complaint import Profile

bearer_scheme = HTTPBearer(auto_error=False)


def hash_password(password: str) -> str:
    salt = secrets.token_hex(16)
    dk = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt.encode("utf-8"), 100_000)
    return f"{salt}${dk.hex()}"


def verify_password(password: str, stored_hash: Optional[str]) -> bool:
    if not stored_hash or "$" not in stored_hash:
        return False
    salt, hex_digest = stored_hash.split("$", 1)
    dk = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt.encode("utf-8"), 100_000)
    return hmac.compare_digest(dk.hex(), hex_digest)


def create_access_token(user: Profile, expires_hours: int = 24) -> str:
    settings = get_settings()
    secret = settings.APP_JWT_SECRET
    now = datetime.now(timezone.utc)
    payload = {
        "sub": user.id,
        "iss": "civicai",
        "aud": "civicai-api",
        "email": user.email,
        "role": user.role,
        "full_name": user.full_name,
        "iat": int(now.timestamp()),
        "exp": int((now + timedelta(hours=expires_hours)).timestamp()),
    }
    return jwt.encode(payload, secret, algorithm="HS256")


def decode_access_token(token: str) -> dict:
    settings = get_settings()
    issuers = [(settings.APP_JWT_SECRET, "civicai", "civicai-api")]
    if settings.SUPABASE_JWT_SECRET.strip() and settings.SUPABASE_URL.strip():
        issuers.append((
            settings.SUPABASE_JWT_SECRET.strip(),
            settings.SUPABASE_URL.rstrip("/") + "/auth/v1",
            "authenticated",
        ))
    for secret, issuer, audience in issuers:
        try:
            return jwt.decode(
                token,
                secret,
                algorithms=["HS256"],
                issuer=issuer,
                audience=audience,
                options={"require": ["sub", "exp", "iss", "aud"]},
            )
        except jwt.InvalidTokenError:
            continue
    raise HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Invalid or expired authentication token.",
        headers={"WWW-Authenticate": "Bearer"},
    )


def get_current_user(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> Profile:
    if not credentials or not credentials.credentials:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required. Provide a Bearer JWT token.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    payload = decode_access_token(credentials.credentials)
    user_id = payload.get("sub")
    if not user_id:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token missing subject claim.",
        )

    profile = db.query(Profile).filter(Profile.id == user_id).first()
    if not profile and payload.get("iss") != "civicai" and payload.get("email"):
        # Auto-provision profile on first verified Supabase JWT login
        app_meta = payload.get("app_metadata") or {}
        user_meta = payload.get("user_metadata") or {}
        role = app_meta.get("role") or "citizen"
        if role not in {"citizen", "officer", "admin"}:
            role = "citizen"
        profile = Profile(
            id=user_id,
            full_name=user_meta.get("full_name") or payload["email"].split("@")[0],
            email=payload["email"],
            role=role,
            preferred_language=user_meta.get("preferred_language", "en"),
        )
        db.add(profile)
        db.commit()
        db.refresh(profile)

    if not profile:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User profile not found.",
        )
    return profile


def get_optional_current_user(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> Optional[Profile]:
    if not credentials or not credentials.credentials:
        return None
    # A rejected session must never submit under the shared guest identity.
    return get_current_user(credentials=credentials, db=db)


def require_roles(allowed_roles: Iterable[str]):
    allowed = set(allowed_roles)

    def _checker(current_user: Profile = Depends(get_current_user)) -> Profile:
        if current_user.role not in allowed:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Access denied. Required role: {', '.join(sorted(allowed))}.",
            )
        return current_user

    return _checker
