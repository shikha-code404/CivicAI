import base64
import hashlib
import io
import math
import re
from datetime import datetime, timezone
from typing import List, Optional, Tuple
from PIL import Image
from sqlalchemy.orm import Session
from app.models.complaint import Complaint, ComplaintDuplicate
from app.schemas.complaint import DuplicateCandidate, DuplicateCheckResponse


def public_issue_title(category: str) -> str:
    return category.replace("_", " ").title()


def public_ward(ward: str) -> str:
    # The submitted ward is free text and may include a street address.
    match = re.match(r"ward\s+(\d{1,4})\b", ward.strip(), re.IGNORECASE)
    return f"Ward {match[1]}" if match else "Area withheld"


def haversine_meters(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    r = 6371000.0
    phi1, phi2 = math.radians(lat1), math.radians(lat2)
    d_phi = math.radians(lat2 - lat1)
    d_lambda = math.radians(lon2 - lon1)
    a = (
        math.sin(d_phi / 2) ** 2
        + math.cos(phi1) * math.cos(phi2) * math.sin(d_lambda / 2) ** 2
    )
    return 2 * r * math.atan2(math.sqrt(a), math.sqrt(1 - a))


def _token_similarity(a: Optional[str], b: Optional[str]) -> float:
    if not a or not b:
        return 0.0
    tokens_a = {t.strip(".,!?()[]{}\"'").lower() for t in a.split() if len(t) > 2}
    tokens_b = {t.strip(".,!?()[]{}\"'").lower() for t in b.split() if len(t) > 2}
    if not tokens_a or not tokens_b:
        return 0.0
    return len(tokens_a & tokens_b) / len(tokens_a | tokens_b)


def _average_hash_from_data_url(data_url: Optional[str]) -> Optional[int]:
    if not data_url or not data_url.startswith("data:image"):
        return None
    try:
        _, b64 = data_url.split(",", 1)
        raw = base64.b64decode(b64)
        with Image.open(io.BytesIO(raw)) as img:
            gray = img.convert("L").resize((8, 8))
            pixels = list(
                gray.get_flattened_data()
                if hasattr(gray, "get_flattened_data")
                else gray.getdata()
            )
            avg = sum(pixels) / len(pixels)
            bits = 0
            for idx, p in enumerate(pixels):
                if p >= avg:
                    bits |= 1 << idx
            return bits
    except Exception:
        return None


def _image_similarity(data_url_a: Optional[str], data_url_b: Optional[str]) -> float:
    h1 = _average_hash_from_data_url(data_url_a)
    h2 = _average_hash_from_data_url(data_url_b)
    if h1 is None or h2 is None:
        return 0.0
    hamming = (h1 ^ h2).bit_count()
    return round(max(0.0, 1.0 - (hamming / 64.0)), 2)


def find_duplicate_candidates(
    db: Session,
    category: str,
    latitude: float,
    longitude: float,
    title: Optional[str] = None,
    description: Optional[str] = None,
    image_data_url: Optional[str] = None,
    radius_meters: float = 400.0,
    *,
    public: bool = False,
) -> DuplicateCheckResponse:
    active_complaints = (
        db.query(Complaint)
        .filter(
            Complaint.status.in_(
                ["submitted", "under_review", "assigned", "in_progress", "reopened"]
            )
        )
        .all()
    )

    now = datetime.now(timezone.utc)
    query_text = f"{title or ''} {description or ''}".strip()
    candidates: List[DuplicateCandidate] = []

    for item in active_complaints:
        lat, lng = item.latitude, item.longitude
        if public:
            lat, lng = obfuscate_coordinates(lat, lng, item.id)
        dist = haversine_meters(latitude, longitude, lat, lng)
        if dist > radius_meters:
            continue

        created = item.created_at
        if created.tzinfo is None:
            created = created.replace(tzinfo=timezone.utc)
        hours_since = max(0.0, (now - created).total_seconds() / 3600.0)

        cat_score = 0.45 if item.category == category else 0.05
        dist_score = max(0.0, 1.0 - (dist / radius_meters)) * 0.30
        item_text = f"{item.title} {item.description}".strip()
        text_sim = _token_similarity(query_text, item_text)
        text_score = text_sim * 0.15
        time_score = (1.0 if hours_since <= 72 else 0.4 if hours_since <= 168 else 0.1) * 0.10
        img_sim = _image_similarity(image_data_url, item.image_url)

        base_similarity = cat_score + dist_score + text_score + time_score
        if img_sim > 0.75:
            base_similarity = min(1.0, base_similarity + 0.15 * img_sim)

        similarity = round(min(1.0, base_similarity), 2)

        if item.category == category or similarity >= 0.45:
            candidates.append(
                DuplicateCandidate(
                    id=item.id,
                    complaint_number=item.complaint_number,
                    title=public_issue_title(item.category) if public else item.title,
                    category=item.category,
                    status=item.status,
                    address="Approximate area" if public else item.address,
                    distance_meters=round(dist, 1),
                    similarity_score=similarity,
                    text_similarity=round(text_sim, 2),
                    image_similarity=img_sim,
                    hours_since_submitted=round(hours_since, 1),
                    upvotes=item.upvotes,
                )
            )

    candidates.sort(key=lambda c: (-c.similarity_score, c.distance_meters))
    top = candidates[:5]

    if not top:
        return DuplicateCheckResponse(
            has_potential_duplicates=False,
            possible_duplicate_ids=[],
            highest_similarity_score=0.0,
            closest_distance_meters=None,
            duplicate_warning=None,
            candidates=[],
        )

    closest = min(c.distance_meters for c in top)
    highest = max(c.similarity_score for c in top)
    ref_ids = [c.complaint_number for c in top]
    warning = (
        f"Found {len(top)} similar active complaint(s) within {closest:.0f}m "
        f"(up to {round(highest * 100)}% match). You may endorse an existing report or continue submitting if this is a separate issue."
    )

    return DuplicateCheckResponse(
        has_potential_duplicates=True,
        possible_duplicate_ids=ref_ids,
        highest_similarity_score=highest,
        closest_distance_meters=closest,
        duplicate_warning=warning,
        candidates=top,
    )


def obfuscate_coordinates(latitude: float, longitude: float, seed_id: str) -> Tuple[float, float]:
    """
    Coarsen coordinates for public map privacy (~100-150m grid + deterministic jitter)
    so precise residential locations are not exposed publicly while markers stay distinct.
    """
    digest = hashlib.sha256(seed_id.encode("utf-8")).digest()
    lat_jitter = ((digest[0] / 255.0) - 0.5) * 0.0008
    lng_jitter = ((digest[1] / 255.0) - 0.5) * 0.0008
    return round(round(latitude, 3) + lat_jitter, 5), round(round(longitude, 3) + lng_jitter, 5)


def record_duplicate_links(
    db: Session,
    complaint: Complaint,
    radius_meters: float = 400.0,
) -> None:
    """Persist high-similarity nearby active complaints in complaint_duplicates."""
    result = find_duplicate_candidates(
        db=db,
        category=complaint.category,
        latitude=complaint.latitude,
        longitude=complaint.longitude,
        title=complaint.title,
        description=complaint.description,
        image_data_url=complaint.image_url,
        radius_meters=radius_meters,
    )
    for cand in result.candidates:
        if cand.id == complaint.id:
            continue
        if cand.similarity_score < 0.45:
            continue
        exists = (
            db.query(ComplaintDuplicate)
            .filter(
                ComplaintDuplicate.complaint_id == complaint.id,
                ComplaintDuplicate.possible_duplicate_id == cand.id,
            )
            .first()
        )
        if not exists:
            db.add(
                ComplaintDuplicate(
                    complaint_id=complaint.id,
                    possible_duplicate_id=cand.id,
                    similarity_score=cand.similarity_score,
                )
            )
