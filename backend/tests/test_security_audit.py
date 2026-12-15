import sys
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.core.config import Settings  # noqa: E402
from app.core.database import Base, get_db  # noqa: E402
from app.main import app  # noqa: E402
from app.services.seed_service import seed_demo_data  # noqa: E402


@pytest.fixture()
def client(tmp_path):
    db_path = tmp_path / "test_security.db"
    engine = create_engine(
        f"sqlite:///{db_path}", connect_args={"check_same_thread": False}, future=True
    )
    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine, future=True)
    Base.metadata.create_all(bind=engine)

    db = TestingSessionLocal()
    seed_demo_data(db)
    db.close()

    def override_get_db():
        session = TestingSessionLocal()
        try:
            yield session
        finally:
            session.close()

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as c:
        yield c
    app.dependency_overrides.clear()


def test_signup_prevents_role_escalation(client):
    resp = client.post(
        "/api/v1/auth/signup",
        json={
            "full_name": "Mallory Attacker",
            "email": "mallory@example.com",
            "password": "StrongPassword123!",
            "role": "admin",
        },
    )
    assert resp.status_code == 201
    assert resp.json()["user"]["role"] == "citizen"


def test_security_headers_and_image_upload_validation(client):
    health = client.get("/api/v1/health")
    assert health.status_code == 200
    assert health.headers["x-content-type-options"] == "nosniff"
    assert health.headers["x-frame-options"] == "DENY"

    login = client.post(
        "/api/v1/auth/login",
        json={"email": "citizen@civicai.demo", "password": "CivicAI123!"},
    )
    headers = {"Authorization": f"Bearer {login.json()['access_token']}"}

    bad_img = client.post(
        "/api/v1/complaints",
        headers=headers,
        json={
            "title": "Malicious SVG Payload",
            "description": "Attempting to store non-raster script payload.",
            "category": "pothole_road_damage",
            "severity": "Low",
            "urgency_score": 25,
            "latitude": 28.61,
            "longitude": 77.21,
            "address": "1 Test Road",
            "ward": "Ward 1",
            "image_url": "data:text/html,<script>alert(1)</script>",
        },
    )
    assert bad_img.status_code == 400


def test_production_jwt_secret_guard():
    prod_bad = Settings(APP_ENV="production", DEMO_MODE=False)
    with pytest.raises(RuntimeError):
        prod_bad.validate_production_security()

    prod_good = Settings(
        APP_ENV="production",
        DEMO_MODE=False,
        APP_JWT_SECRET="custom-strong-secret-value-at-least-32-chars",
    )
    prod_good.validate_production_security()


def test_production_cannot_use_demo_or_implicit_sqlite():
    import secrets

    strong_key = secrets.token_urlsafe(48)
    base = dict(APP_ENV="production", DEMO_MODE=False, DATABASE_URL="",
                SUPABASE_JWT_SECRET="", APP_JWT_SECRET=strong_key)
    for override in [
        {"DEMO_MODE": True}, {}, {"DATABASE_URL": "sqlite:///test.db"},
        {"SUPABASE_JWT_SECRET": strong_key, "APP_JWT_SECRET": Settings.model_fields["APP_JWT_SECRET"].default,
         "DATABASE_URL": "postgresql://db.invalid/app", "SUPABASE_URL": "https://test.invalid"},
    ]:
        with pytest.raises(RuntimeError):
            _ = Settings(_env_file=None, **(base | override)).effective_database_url


def test_auth_errors_do_not_leak_input_or_fall_back_to_guest(client):
    import secrets

    short = secrets.token_hex(2)
    result = client.post("/api/v1/auth/login", json={"email": "user@example.invalid", "password": short})
    assert result.status_code == 422
    assert all("input" not in issue for issue in result.json()["detail"])
    response = client.get("/api/v1/complaints", headers={"Authorization": "Bearer invalid"})
    assert response.status_code == 401
