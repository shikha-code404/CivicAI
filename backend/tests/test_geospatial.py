import sys
from datetime import datetime, timedelta, timezone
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
    db_path = tmp_path / "test_geo.db"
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


def _login_headers(client: TestClient, email: str, password: str = "CivicAI123!") -> dict:
    resp = client.post("/api/v1/auth/login", json={"email": email, "password": password})
    assert resp.status_code == 200, resp.text
    token = resp.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


def test_configurable_duplicate_radius(client):
    # CIV-2026-1001 is at (28.6139, 77.2090). (28.6152, 77.2090) is ~144m north.
    narrow = client.post(
        "/api/v1/ai/check-duplicates",
        json={
            "category": "pothole_road_damage",
            "latitude": 28.6152,
            "longitude": 77.2090,
            "title": "Deep pothole near metro",
            "radius_meters": 80.0,
        },
    )
    assert narrow.status_code == 200
    assert narrow.json()["has_potential_duplicates"] is False

    wider = client.post(
        "/api/v1/ai/check-duplicates",
        json={
            "category": "pothole_road_damage",
            "latitude": 28.6152,
            "longitude": 77.2090,
            "title": "Deep pothole near metro",
            "radius_meters": 300.0,
        },
    )
    assert wider.status_code == 200
    body = wider.json()
    assert body["has_potential_duplicates"] is True
    assert "CIV-2026-1001" in body["possible_duplicate_ids"]


def test_nearby_complaints_endpoint_and_filters(client):
    resp = client.get(
        "/api/v1/complaints/nearby",
        params={"latitude": 28.6139, "longitude": 77.2090, "radius_meters": 1500},
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["total"] >= 2
    distances = [item["distance_meters"] for item in data["items"]]
    assert distances == sorted(distances)

    # Filter by category
    cat_resp = client.get(
        "/api/v1/complaints/nearby",
        params={
            "latitude": 28.6139,
            "longitude": 77.2090,
            "radius_meters": 2000,
            "category": "water_leakage",
        },
    )
    assert cat_resp.status_code == 200
    assert all(i["category"] == "water_leakage" for i in cat_resp.json()["items"])


def test_public_map_privacy_obfuscates_coordinates_and_pii(client):
    public_resp = client.get("/api/v1/complaints")
    assert public_resp.status_code == 200
    public_items = public_resp.json()
    assert len(public_items) >= 5

    c1_pub = next(c for c in public_items if c["complaint_number"] == "CIV-2026-1001")
    assert c1_pub["citizen_name"] is None
    assert c1_pub["citizen_id"] == "redacted"
    assert c1_pub["coordinates_obfuscated"] is True
    # Exact seeded coordinate is (28.6139, 77.2090); public map must not expose exact pin
    assert (c1_pub["latitude"], c1_pub["longitude"]) != (28.6139, 77.2090)

    # Officer receives exact coordinates
    officer_headers = _login_headers(client, "officer@civicai.demo")
    officer_resp = client.get("/api/v1/complaints", headers=officer_headers)
    assert officer_resp.status_code == 200
    c1_off = next(c for c in officer_resp.json() if c["complaint_number"] == "CIV-2026-1001")
    assert c1_off["coordinates_obfuscated"] is False
    assert c1_off["latitude"] == pytest.approx(28.6139, abs=1e-5)
    assert c1_off["longitude"] == pytest.approx(77.2090, abs=1e-5)


def test_complaints_date_severity_and_officer_assigned_filters(client):
    officer_headers = _login_headers(client, "officer@civicai.demo")
    today = datetime.now(timezone.utc).date()
    future_from = (today + timedelta(days=2)).isoformat()

    empty_resp = client.get("/api/v1/complaints", params={"date_from": future_from})
    assert empty_resp.status_code == 200
    assert empty_resp.json() == []

    crit_resp = client.get("/api/v1/complaints", params={"severity": "Critical"})
    assert crit_resp.status_code == 200
    assert len(crit_resp.json()) >= 1
    assert all(c["severity"] == "Critical" for c in crit_resp.json())

    assigned_resp = client.get(
        "/api/v1/complaints",
        params={"assigned_to_me": True},
        headers=officer_headers,
    )
    assert assigned_resp.status_code == 200
    assert len(assigned_resp.json()) >= 1
    assert all(c["officer_name"] == "Eng. Rajesh Verma" for c in assigned_resp.json())


def test_complaint_creation_records_possible_duplicates(client):
    citizen_headers = _login_headers(client, "citizen@civicai.demo")
    create_resp = client.post(
        "/api/v1/complaints",
        headers=citizen_headers,
        json={
            "title": "Large Pothole Near Central Metro Gate 2",
            "description": "Deep asphalt pothole near metro gate causing traffic hazard.",
            "category": "pothole_road_damage",
            "severity": "High",
            "urgency_score": 76,
            "latitude": 28.6140,
            "longitude": 77.2091,
            "address": "MG Road, Central Metro Gate 2",
            "ward": "Ward 4 - Central",
        },
    )
    assert create_resp.status_code == 201, create_resp.text
    created = create_resp.json()
    dup_numbers = [d["possible_duplicate_number"] for d in created["possible_duplicates"]]
    assert "CIV-2026-1001" in dup_numbers
