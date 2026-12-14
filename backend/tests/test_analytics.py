import sys
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.core.database import Base, get_db  # noqa: E402
from app.main import app  # noqa: E402
from app.services.seed_service import seed_demo_data  # noqa: E402


@pytest.fixture()
def client(tmp_path):
    db_path = tmp_path / "test_analytics.db"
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


def _login(client: TestClient, email: str) -> dict:
    resp = client.post("/api/v1/auth/login", json={"email": email, "password": "CivicAI123!"})
    assert resp.status_code == 200
    return {"Authorization": f"Bearer {resp.json()['access_token']}"}


def test_analytics_rbac_and_real_db_metrics(client):
    citizen_h = _login(client, "citizen@civicai.demo")
    admin_h = _login(client, "admin@civicai.demo")

    assert client.get("/api/v1/analytics", headers=citizen_h).status_code == 403

    res = client.get("/api/v1/analytics", headers=admin_h)
    assert res.status_code == 200
    body = res.json()
    assert body["total_complaints"] == 8
    assert body["demo_record_count"] == 8
    assert body["live_record_count"] == 0
    assert len(body["weekly_trends"]) == 7
    assert len(body["monthly_trends"]) == 6
    assert len(body["by_severity"]) == 4
    assert len(body["hotspots"]) >= 3

    # Category filter narrows metrics strictly from DB
    filtered = client.get(
        "/api/v1/analytics",
        params={"category": "pothole_road_damage"},
        headers=admin_h,
    )
    assert filtered.status_code == 200
    assert filtered.json()["total_complaints"] == 1


def test_analytics_insights_and_insufficient_data_guardrail(client):
    admin_h = _login(client, "admin@civicai.demo")

    full_insights = client.get("/api/v1/analytics/insights", headers=admin_h)
    assert full_insights.status_code == 200
    body = full_insights.json()
    assert body["sufficient_data"] is True
    assert body["record_count"] == 8
    assert len(body["insights"]) >= 1
    assert "demo seed" in body["executive_summary"].lower()

    # Insufficient data (< 3 records) must NOT invent trends
    narrow_insights = client.get(
        "/api/v1/analytics/insights",
        params={"category": "water_leakage"},
        headers=admin_h,
    )
    assert narrow_insights.status_code == 200
    narrow = narrow_insights.json()
    assert narrow["sufficient_data"] is False
    assert "insufficient data" in narrow["executive_summary"].lower()
    assert narrow["insights"] == []


def test_analytics_csv_export_and_formula_escaping(client):
    citizen_h = _login(client, "citizen@civicai.demo")
    admin_h = _login(client, "admin@civicai.demo")

    assert client.get("/api/v1/analytics/export", headers=citizen_h).status_code == 403

    # Create a complaint with potential CSV formula payload
    create_resp = client.post(
        "/api/v1/complaints",
        headers=citizen_h,
        json={
            "title": "=CMD|' /C calc'!A0 Pothole",
            "description": "Formula injection test description on main street.",
            "category": "pothole_road_damage",
            "severity": "Medium",
            "urgency_score": 55,
            "latitude": 28.614,
            "longitude": 77.209,
            "address": "10 Main Road",
            "ward": "Ward 1 - Civic Center",
        },
    )
    assert create_resp.status_code == 201

    csv_resp = client.get("/api/v1/analytics/export", headers=admin_h)
    assert csv_resp.status_code == 200
    assert "text/csv" in csv_resp.headers["content-type"]
    assert "'=CMD" in csv_resp.text
    assert "demo_seed" in csv_resp.text
    assert "live_submission" in csv_resp.text
