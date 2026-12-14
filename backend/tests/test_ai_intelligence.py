import base64
import io
import json
import sys
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import MagicMock, patch

import pytest
from fastapi.testclient import TestClient
from PIL import Image
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

# Ensure backend root is importable
BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.core.database import Base, get_db  # noqa: E402
from app.main import app  # noqa: E402
from app.services.seed_service import seed_demo_data  # noqa: E402
from app.services.urgency_service import apply_urgency_rules  # noqa: E402


def _make_png_bytes(color=(120, 120, 120), size=(32, 32)) -> bytes:
    buf = io.BytesIO()
    img = Image.new("RGB", size, color=color)
    img.save(buf, format="PNG")
    return buf.getvalue()


@pytest.fixture()
def test_client(tmp_path):
    db_path = tmp_path / "test_civicai.db"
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
    with TestClient(app) as client:
        yield client
    app.dependency_overrides.clear()


# 1. Urgency Rule Engine Tests
def test_urgency_rules_exposed_electrical_wiring_is_critical():
    res = apply_urgency_rules(
        category="broken_streetlight",
        ai_severity="Medium",
        ai_score=50,
        detected_issue="Fallen street pole with exposed wiring",
        description="Live electrical cable touching wet pavement",
        safety_concerns=["Electrocution risk"],
    )
    assert res.severity == "Critical"
    assert res.urgency_score >= 94
    assert any("ELECTRICAL" in r for r in res.applied_rules)


def test_urgency_rules_major_water_leakage_is_high():
    res = apply_urgency_rules(
        category="water_leakage",
        ai_severity="Medium",
        ai_score=55,
        detected_issue="Major water leakage affecting roads",
        description="Main burst flooding road lanes",
        safety_concerns=["Hydroplaning risk"],
    )
    assert res.severity == "High"
    assert res.urgency_score >= 76


def test_urgency_rules_small_pothole_is_medium():
    res = apply_urgency_rules(
        category="pothole_road_damage",
        ai_severity="Low",
        ai_score=30,
        detected_issue="Small pothole near curb",
        description="Shallow pothole on residential lane",
        safety_concerns=[],
    )
    assert res.severity == "Medium"
    assert 52 <= res.urgency_score <= 65


def test_urgency_rules_minor_garbage_capped_low_or_medium():
    res = apply_urgency_rules(
        category="garbage_waste_overflow",
        ai_severity="High",
        ai_score=80,
        detected_issue="Minor garbage near bench",
        description="Single bag of minor waste",
        safety_concerns=[],
    )
    assert res.severity in {"Low", "Medium"}
    assert res.urgency_score <= 45


# 2. Invalid Image Validation Tests
def test_analyze_rejects_non_image_mime(test_client):
    resp = test_client.post(
        "/api/v1/ai/analyze-image",
        files={"file": ("notes.txt", b"hello world", "text/plain")},
    )
    assert resp.status_code == 400
    assert "image" in resp.json()["detail"].lower()


def test_analyze_rejects_empty_image(test_client):
    resp = test_client.post(
        "/api/v1/ai/analyze-image",
        files={"file": ("empty.jpg", b"", "image/jpeg")},
    )
    assert resp.status_code == 400


def test_analyze_rejects_corrupt_image_bytes(test_client):
    resp = test_client.post(
        "/api/v1/ai/analyze-image",
        files={"file": ("corrupt.jpg", b"not-real-jpeg-bytes", "image/jpeg")},
    )
    assert resp.status_code == 400
    assert "invalid" in resp.json()["detail"].lower()


# 3. Classification & Multilingual Demo Mode Tests
def test_analyze_demo_mode_honest_provenance_and_multilingual(test_client):
    png = _make_png_bytes()
    for lang in ["en", "hi", "mr"]:
        resp = test_client.post(
            "/api/v1/ai/analyze-image",
            files={"file": ("pothole_street.png", png, "image/png")},
            data={"hint": "pothole on road", "language": lang},
        )
        assert resp.status_code == 200
        body = resp.json()
        assert body["category"] == "pothole_road_damage"
        assert body["is_demo_output"] is True
        assert body["analysis_source"] == "demo_fallback"
        assert body["language"] == lang
        assert 0 <= body["urgency_score"] <= 100
        assert body["recommended_department"] == "Roads & Highways"


# 4. Live Gemini Mock + Failure / Quota / Timeout Handling Tests
def test_analyze_gemini_success_with_structured_validation(test_client):
    png = _make_png_bytes()
    gemini_payload = {
        "detected_issue": "Exposed wiring hanging from streetlight pole",
        "category": "broken_streetlight",
        "short_title": "Exposed Electrical Wiring on Streetlight",
        "detailed_description": "Live wires are exposed near pedestrian crossing.",
        "severity": "Medium",
        "urgency_score": 50,
        "suggested_action": "Isolate power and send electrical crew.",
        "safety_concerns": ["Electrocution hazard"],
        "confidence_score": 0.92,
        "additional_information_required": ["Pole number"],
    }

    fake_settings = SimpleNamespace(
        DEMO_MODE=False,
        GEMINI_API_KEY="fake-key-for-test",
        GEMINI_MODEL="gemini-2.5-flash",
        ai_demo_mode=False,
    )
    fake_client = MagicMock()
    fake_client.models.generate_content.return_value = SimpleNamespace(
        text=json.dumps(gemini_payload)
    )

    with patch("app.services.ai_service.get_settings", return_value=fake_settings), patch(
        "google.genai.Client", return_value=fake_client
    ):
        resp = test_client.post(
            "/api/v1/ai/analyze-image",
            files={"file": ("pole.png", png, "image/png")},
            data={"language": "en"},
        )

    assert resp.status_code == 200
    body = resp.json()
    assert body["analysis_source"] == "gemini_vision"
    assert body["is_demo_output"] is False
    # Rule engine must elevate Medium (50) -> Critical (>=94) due to exposed wiring
    assert body["ai_initial_severity"] == "Medium"
    assert body["severity"] == "Critical"
    assert body["urgency_score"] >= 94


def test_analyze_gemini_quota_429_falls_back_gracefully(test_client):
    png = _make_png_bytes()
    fake_settings = SimpleNamespace(
        DEMO_MODE=False,
        GEMINI_API_KEY="fake-key-for-test",
        GEMINI_MODEL="gemini-2.5-flash",
        ai_demo_mode=False,
    )
    fake_client = MagicMock()
    fake_client.models.generate_content.side_effect = RuntimeError("429 RESOURCE_EXHAUSTED quota")

    with patch("app.services.ai_service.get_settings", return_value=fake_settings), patch(
        "google.genai.Client", return_value=fake_client
    ):
        resp = test_client.post(
            "/api/v1/ai/analyze-image",
            files={"file": ("water_leak.png", png, "image/png")},
        )

    assert resp.status_code == 200
    body = resp.json()
    assert body["is_demo_output"] is True
    assert body["analysis_source"] == "demo_fallback"
    assert "quota" in (body["fallback_reason"] or "").lower()


# 5. Duplicate Detection Tests (Proximity + Category + Text + Image Hash)
def test_duplicate_detection_finds_nearby_similar_complaint(test_client):
    resp = test_client.post(
        "/api/v1/ai/check-duplicates",
        json={
            "category": "pothole_road_damage",
            "latitude": 28.6140,
            "longitude": 77.2091,
            "title": "Deep Asphalt Pothole Near Central Metro Gate",
            "description": "Large pothole causing traffic hazard",
        },
    )
    assert resp.status_code == 200
    body = resp.json()
    assert body["has_potential_duplicates"] is True
    assert "CIV-2026-1001" in body["possible_duplicate_ids"]
    assert body["closest_distance_meters"] < 50
    assert body["duplicate_warning"] is not None


def test_duplicate_detection_no_match_when_far_away(test_client):
    resp = test_client.post(
        "/api/v1/ai/check-duplicates",
        json={
            "category": "pothole_road_damage",
            "latitude": 19.0760,
            "longitude": 72.8777,
            "title": "Pothole in Mumbai",
        },
    )
    assert resp.status_code == 200
    body = resp.json()
    assert body["has_potential_duplicates"] is False
    assert body["possible_duplicate_ids"] == []


def test_duplicate_detection_image_similarity(test_client):
    png = _make_png_bytes(color=(30, 140, 220))
    data_url = "data:image/png;base64," + base64.b64encode(png).decode("ascii")

    create_resp = test_client.post(
        "/api/v1/complaints",
        json={
            "title": "Water Pipe Leak at Park Gate",
            "description": "Water leaking continuously near park gate.",
            "category": "water_leakage",
            "urgency": "high",
            "ward": "Ward 1",
            "address": "10 Park Road",
            "latitude": 28.6500,
            "longitude": 77.2500,
            "image_url": data_url,
            "citizen_name": "Test Citizen",
        },
    )
    assert create_resp.status_code == 201

    dup_resp = test_client.post(
        "/api/v1/ai/check-duplicates",
        json={
            "category": "water_leakage",
            "latitude": 28.6502,
            "longitude": 77.2502,
            "title": "Water Pipe Leak",
            "image_data_url": data_url,
        },
    )
    assert dup_resp.status_code == 200
    body = dup_resp.json()
    assert body["has_potential_duplicates"] is True
    assert body["candidates"][0]["image_similarity"] == 1.0


# 6. AI Chat Assistance Tests
def test_ai_chat_status_lookup_and_rewrite(test_client):
    status_resp = test_client.post(
        "/api/v1/ai/chat",
        json={"message": "What is the status of CIV-2026-1001?", "language": "en"},
    )
    assert status_resp.status_code == 200
    assert status_resp.json()["detected_reference_id"] == "CIV-2026-1001"
    assert "Roads & Highways" in status_resp.json()["reply"]

    rewrite_resp = test_client.post(
        "/api/v1/ai/chat",
        json={
            "message": "Please rewrite my complaint",
            "language": "mr",
            "complaint_draft": "रस्त्यावर मोठा खड्डा आहे",
        },
    )
    assert rewrite_resp.status_code == 200
    assert rewrite_resp.json()["suggested_rewrite"] is not None
