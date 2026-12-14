import base64
import io
import sys
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from PIL import Image
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.core.database import Base, get_db  # noqa: E402
from app.main import app  # noqa: E402
from app.services.seed_service import (  # noqa: E402
    DEMO_OFFICER2_ID,
    DEMO_OFFICER_ID,
    seed_demo_data,
)


def _make_png_data_url() -> str:
    buf = io.BytesIO()
    Image.new("RGB", (24, 24), color=(20, 140, 80)).save(buf, format="PNG")
    return "data:image/png;base64," + base64.b64encode(buf.getvalue()).decode("ascii")


@pytest.fixture()
def client(tmp_path):
    db_path = tmp_path / "test_workflow.db"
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
    assert resp.status_code == 200, resp.text
    return {"Authorization": f"Bearer {resp.json()['access_token']}"}


def test_end_to_end_citizen_admin_officer_reopen_workflow(client):
    citizen_h = _login(client, "citizen@civicai.demo")
    admin_h = _login(client, "admin@civicai.demo")
    officer_h = _login(client, "officer@civicai.demo")
    officer2_h = _login(client, "officer2@civicai.demo")

    # 1. Citizen submits complaint
    create_resp = client.post(
        "/api/v1/complaints",
        headers=citizen_h,
        json={
            "title": "Exposed Drain Cover at Market Crossing",
            "description": "Heavy cast-iron drain cover cracked and displaced on main crossing.",
            "category": "drainage_sewage",
            "severity": "High",
            "urgency_score": 80,
            "latitude": 28.615,
            "longitude": 77.211,
            "address": "Market Crossing, Block C",
            "ward": "Ward 2 - Market",
        },
    )
    assert create_resp.status_code == 201
    comp = create_resp.json()
    cid = comp["id"]
    assert comp["status"] == "submitted"

    # 2. Citizen cannot update status or assign
    assert (
        client.patch(
            f"/api/v1/complaints/{cid}/status",
            headers=citizen_h,
            json={"status": "in_progress", "comment": "Trying to update"},
        ).status_code
        == 403
    )
    assert (
        client.patch(
            f"/api/v1/complaints/{cid}/assign",
            headers=officer_h,
            json={"assigned_officer": DEMO_OFFICER_ID, "comment": "Self assign"},
        ).status_code
        == 403
    )

    # 3. Admin assigns complaint to officer 1
    assign_resp = client.patch(
        f"/api/v1/complaints/{cid}/assign",
        headers=admin_h,
        json={"assigned_officer": DEMO_OFFICER_ID, "comment": "Assigned to Eng. Rajesh Verma."},
    )
    assert assign_resp.status_code == 200
    assert assign_resp.json()["status"] == "assigned"
    assert assign_resp.json()["assigned_officer"] == DEMO_OFFICER_ID

    # 4. Unassigned officer 2 cannot update officer 1's ticket
    assert (
        client.patch(
            f"/api/v1/complaints/{cid}/status",
            headers=officer2_h,
            json={"status": "in_progress", "comment": "Not my ticket"},
        ).status_code
        == 403
    )

    # 5. Officer 1 moves to under_review -> in_progress with internal_notes
    r_review = client.patch(
        f"/api/v1/complaints/{cid}/status",
        headers=officer_h,
        json={
            "status": "under_review",
            "comment": "Site inspection scheduled for morning crew.",
            "internal_notes": "Need heavy crane for cast-iron cover.",
        },
    )
    assert r_review.status_code == 200
    assert r_review.json()["status"] == "under_review"
    assert r_review.json()["internal_notes"] == "Need heavy crane for cast-iron cover."

    # Citizen must NOT see staff internal_notes
    citizen_view = client.get(f"/api/v1/complaints/{cid}", headers=citizen_h).json()
    assert citizen_view["internal_notes"] is None

    # 6. Resolution requires evidence (or explicit N/A reason)
    bad_resolve = client.patch(
        f"/api/v1/complaints/{cid}/status",
        headers=officer_h,
        json={"status": "resolved", "comment": "Fixed the cover"},
    )
    assert bad_resolve.status_code == 400

    # 7. Officer resolves WITH evidence photo
    good_resolve = client.patch(
        f"/api/v1/complaints/{cid}/status",
        headers=officer_h,
        json={
            "status": "resolved",
            "comment": "Replaced cracked drain cover and secured perimeter.",
            "evidence_image_url": _make_png_data_url(),
            "evidence_description": "Installed new heavy-duty drain cover.",
        },
    )
    assert good_resolve.status_code == 200
    resolved_data = good_resolve.json()
    assert resolved_data["status"] == "resolved"
    assert resolved_data["resolution_verification_status"] == "pending_verification"
    assert len(resolved_data["evidence"]) == 1
    assert resolved_data["evidence"][0]["verification_state"] == "officer_submitted"

    # 8. Citizen receives notification & reopens complaint with reason
    notifs = client.get("/api/v1/notifications", headers=citizen_h).json()
    assert any(comp["complaint_number"] in n["message"] for n in notifs)

    reopen_resp = client.post(
        f"/api/v1/complaints/{cid}/reopen",
        headers=citizen_h,
        json={"reason": "Cover is still wobbling when vehicles pass over it."},
    )
    assert reopen_resp.status_code == 200
    reopened = reopen_resp.json()
    assert reopened["status"] == "reopened"
    assert reopened["resolution_verification_status"] == "disputed"

    # 9. Admin can reassign unresolved/reopened complaint to officer 2
    reassign_resp = client.patch(
        f"/api/v1/complaints/{cid}/assign",
        headers=admin_h,
        json={"assigned_officer": DEMO_OFFICER2_ID, "comment": "Reassigned for follow-up inspection."},
    )
    assert reassign_resp.status_code == 200
    assert reassign_resp.json()["assigned_officer"] == DEMO_OFFICER2_ID
    assert reassign_resp.json()["status"] == "assigned"


def test_rejection_requires_reason_and_admin_dashboard_workload(client):
    admin_h = _login(client, "admin@civicai.demo")
    officer_h = _login(client, "officer@civicai.demo")

    # Rejection with <5 char comment fails
    bad_reject = client.patch(
        "/api/v1/complaints/33333333-3333-3333-3333-333333333306/status",
        headers=officer_h,
        json={"status": "rejected", "comment": "no"},
    )
    assert bad_reject.status_code in {400, 422}

    # Admin dashboard includes overdue cases and officer workload
    dash = client.get("/api/v1/dashboard/admin", headers=admin_h)
    assert dash.status_code == 200
    body = dash.json()
    assert len(body["overdue_complaints"]) >= 1
    assert len(body["officer_workload"]) >= 2
