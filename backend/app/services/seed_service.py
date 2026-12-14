from datetime import datetime, timedelta, timezone
from sqlalchemy.orm import Session
from app.core.security import hash_password
from app.models.complaint import (
    Complaint,
    ComplaintDuplicate,
    ComplaintUpdate,
    Department,
    Notification,
    Profile,
)

DEMO_CITIZEN_ID = "22222222-2222-2222-2222-222222222201"
DEMO_CITIZEN2_ID = "22222222-2222-2222-2222-222222222202"
DEMO_OFFICER_ID = "22222222-2222-2222-2222-222222222203"
DEMO_ADMIN_ID = "22222222-2222-2222-2222-222222222204"


def seed_demo_data(db: Session) -> None:
    # 1. Seed Departments
    dept_defs = [
        ("11111111-1111-1111-1111-111111111101", "Roads & Highways", "Carriageway potholes, resurfacing, and road structural repairs"),
        ("11111111-1111-1111-1111-111111111102", "Sanitation & Solid Waste", "Municipal waste collection, bin clearance, and street sweeping"),
        ("11111111-1111-1111-1111-111111111103", "Street Lighting & Electrical", "Public street lighting poles, feeder lines, and electrical safety"),
        ("11111111-1111-1111-1111-111111111104", "Water Supply & Plumbing", "Potable water distribution pipelines, valves, and leak repairs"),
        ("11111111-1111-1111-1111-111111111105", "Stormwater & Drainage", "Stormwater drains, sewage lines, and desilting operations"),
        ("11111111-1111-1111-1111-111111111106", "Traffic Engineering & Signals", "Traffic signals, intersections, and pedestrian crossings"),
    ]
    dept_by_name = {}
    for did, name, desc in dept_defs:
        existing = db.query(Department).filter(Department.name == name).first()
        if not existing:
            existing = Department(id=did, name=name, description=desc)
            db.add(existing)
            db.flush()
        dept_by_name[name] = existing.id

    # 2. Seed Profiles (password: "CivicAI123!")
    demo_pw = hash_password("CivicAI123!")
    profile_defs = [
        (DEMO_CITIZEN_ID, "Aarav Sharma", "citizen@civicai.demo", "+91-9876543210", "citizen", "en"),
        (DEMO_CITIZEN2_ID, "Priya Nair", "priya@civicai.demo", "+91-9876543211", "citizen", "hi"),
        (DEMO_OFFICER_ID, "Eng. Rajesh Verma", "officer@civicai.demo", "+91-9876543212", "officer", "en"),
        (DEMO_ADMIN_ID, "Dr. Meera Iyer", "admin@civicai.demo", "+91-9876543213", "admin", "en"),
    ]
    for pid, name, email, phone, role, lang in profile_defs:
        if not db.query(Profile).filter(Profile.email == email).first():
            db.add(
                Profile(
                    id=pid,
                    full_name=name,
                    email=email,
                    phone=phone,
                    role=role,
                    preferred_language=lang,
                    password_hash=demo_pw,
                )
            )
    db.flush()

    if db.query(Complaint).count() > 0:
        db.commit()
        return

    now = datetime.now(timezone.utc)

    demo_complaints = [
        {
            "id": "33333333-3333-3333-3333-333333333301",
            "complaint_number": "CIV-2026-1001",
            "citizen_id": DEMO_CITIZEN_ID,
            "title": "Deep Asphalt Pothole Near Central Metro Gate",
            "description": "Large pothole on the southbound lane causing sudden braking and two-wheeler skids during peak traffic.",
            "category": "pothole_road_damage",
            "severity": "High",
            "urgency_score": 78,
            "status": "in_progress",
            "dept": "Roads & Highways",
            "ward": "Ward 4 - Central",
            "address": "MG Road, Near Central Metro Gate 2",
            "latitude": 28.6139,
            "longitude": 77.2090,
            "assigned_officer": DEMO_OFFICER_ID,
            "upvotes": 14,
            "ai_analysis": {"confidence_score": 0.94, "detected_issue": "Deep carriageway pothole"},
            "created_at": now - timedelta(days=3, hours=4),
        },
        {
            "id": "33333333-3333-3333-3333-333333333302",
            "complaint_number": "CIV-2026-1002",
            "citizen_id": DEMO_CITIZEN2_ID,
            "title": "Overflowing Garbage Bin Cluster at Market Square",
            "description": "Three municipal waste bins have been overflowing for 48 hours, blocking the pedestrian footpath.",
            "category": "garbage_waste_overflow",
            "severity": "High",
            "urgency_score": 72,
            "status": "acknowledged",
            "dept": "Sanitation & Solid Waste",
            "ward": "Ward 2 - Market",
            "address": "14 Market Square, North Block",
            "latitude": 28.6215,
            "longitude": 77.2145,
            "assigned_officer": DEMO_OFFICER_ID,
            "upvotes": 9,
            "ai_analysis": {"confidence_score": 0.91, "detected_issue": "Overflowing waste bins"},
            "created_at": now - timedelta(days=1, hours=10),
        },
        {
            "id": "33333333-3333-3333-3333-333333333303",
            "complaint_number": "CIV-2026-1003",
            "citizen_id": DEMO_CITIZEN_ID,
            "title": "Main Water Pipeline Leakage Flooding Junction",
            "description": "Pressurized clean water gushing from underground joint near the community clinic.",
            "category": "water_leakage",
            "severity": "Critical",
            "urgency_score": 91,
            "status": "submitted",
            "dept": "Water Supply & Plumbing",
            "ward": "Ward 7 - Riverside",
            "address": "Riverside Avenue & 5th Cross",
            "latitude": 28.6085,
            "longitude": 77.2190,
            "assigned_officer": DEMO_OFFICER_ID,
            "upvotes": 21,
            "ai_analysis": {"confidence_score": 0.96, "detected_issue": "Pressurized water main rupture"},
            "created_at": now - timedelta(hours=5),
        },
        {
            "id": "33333333-3333-3333-3333-333333333304",
            "complaint_number": "CIV-2026-1004",
            "citizen_id": DEMO_CITIZEN_ID,
            "title": "Four Consecutive Streetlights Out on School Lane",
            "description": "Street lighting circuit has been offline for three nights, creating a dark corridor near the high school.",
            "category": "broken_streetlight",
            "severity": "Medium",
            "urgency_score": 56,
            "status": "resolved",
            "dept": "Street Lighting & Electrical",
            "ward": "Ward 1 - Civic Center",
            "address": "42 School Lane, Sector B",
            "latitude": 28.6175,
            "longitude": 77.2015,
            "assigned_officer": DEMO_OFFICER_ID,
            "upvotes": 7,
            "ai_analysis": {"confidence_score": 0.89, "detected_issue": "Unlit streetlight circuit"},
            "created_at": now - timedelta(days=5),
        },
        {
            "id": "33333333-3333-3333-3333-333333333305",
            "complaint_number": "CIV-2026-1005",
            "citizen_id": DEMO_CITIZEN2_ID,
            "title": "Blocked Stormwater Drain After Heavy Rain",
            "description": "Silt and plastic debris have completely clogged the corner storm drain, causing ankle-deep waterlogging.",
            "category": "drainage_sewage",
            "severity": "High",
            "urgency_score": 77,
            "status": "in_progress",
            "dept": "Stormwater & Drainage",
            "ward": "Ward 7 - Riverside",
            "address": "88 Canal Road, East Junction",
            "latitude": 28.6105,
            "longitude": 77.2240,
            "assigned_officer": DEMO_OFFICER_ID,
            "upvotes": 11,
            "ai_analysis": {"confidence_score": 0.92, "detected_issue": "Obstructed stormwater catch basin"},
            "created_at": now - timedelta(days=2),
        },
    ]

    for item in demo_complaints:
        created = item["created_at"]
        complaint = Complaint(
            id=item["id"],
            complaint_number=item["complaint_number"],
            citizen_id=item["citizen_id"],
            title=item["title"],
            description=item["description"],
            category=item["category"],
            severity=item["severity"],
            urgency_score=item["urgency_score"],
            status=item["status"],
            assigned_department=dept_by_name.get(item["dept"]),
            ward=item["ward"],
            address=item["address"],
            latitude=item["latitude"],
            longitude=item["longitude"],
            assigned_officer=item["assigned_officer"],
            upvotes=item["upvotes"],
            ai_analysis=item["ai_analysis"],
            created_at=created,
            updated_at=created + timedelta(hours=18 if item["status"] == "resolved" else 2),
        )
        db.add(complaint)
        db.flush()

        db.add(
            ComplaintUpdate(
                complaint_id=complaint.id,
                updated_by=item["citizen_id"],
                previous_status=None,
                new_status="submitted",
                comment="Complaint registered and triaged by CivicAI.",
                created_at=created,
            )
        )
        if item["status"] in {"acknowledged", "in_progress", "resolved"}:
            db.add(
                ComplaintUpdate(
                    complaint_id=complaint.id,
                    updated_by=DEMO_ADMIN_ID,
                    previous_status="submitted",
                    new_status="acknowledged",
                    comment=f"Routed to {item['dept']}.",
                    created_at=created + timedelta(hours=1),
                )
            )
        if item["status"] in {"in_progress", "resolved"}:
            db.add(
                ComplaintUpdate(
                    complaint_id=complaint.id,
                    updated_by=DEMO_OFFICER_ID,
                    previous_status="acknowledged",
                    new_status="in_progress",
                    comment="Field inspection crew dispatched to site.",
                    created_at=created + timedelta(hours=4),
                )
            )
        if item["status"] == "resolved":
            db.add(
                ComplaintUpdate(
                    complaint_id=complaint.id,
                    updated_by=DEMO_OFFICER_ID,
                    previous_status="in_progress",
                    new_status="resolved",
                    comment="Replaced faulty feeder relay and restored all 4 LED luminaires.",
                    created_at=created + timedelta(hours=18),
                )
            )

    # Seed notifications for citizens & officer
    db.add_all(
        [
            Notification(
                user_id=DEMO_CITIZEN_ID,
                complaint_id="33333333-3333-3333-3333-333333333301",
                message="CIV-2026-1001 moved to In Progress by Eng. Rajesh Verma.",
                is_read=False,
                created_at=now - timedelta(hours=12),
            ),
            Notification(
                user_id=DEMO_CITIZEN_ID,
                complaint_id="33333333-3333-3333-3333-333333333304",
                message="CIV-2026-1004 (School Lane Streetlights) has been marked Resolved.",
                is_read=True,
                created_at=now - timedelta(days=4),
            ),
            Notification(
                user_id=DEMO_OFFICER_ID,
                complaint_id="33333333-3333-3333-3333-333333333303",
                message="Critical water leakage CIV-2026-1003 assigned for immediate dispatch.",
                is_read=False,
                created_at=now - timedelta(hours=5),
            ),
        ]
    )

    # Seed sample duplicate relationship
    db.add(
        ComplaintDuplicate(
            complaint_id="33333333-3333-3333-3333-333333333305",
            possible_duplicate_id="33333333-3333-3333-3333-333333333303",
            similarity_score=0.52,
        )
    )

    db.commit()
