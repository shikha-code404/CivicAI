import asyncio
import hashlib
import io
import json
from typing import Dict, List, Optional, Tuple
from PIL import Image, UnidentifiedImageError
from app.core.config import get_settings
from app.schemas.complaint import (
    AIAnalyzeResponse,
    ComplaintCategory,
    SeverityLabel,
    SupportedLanguage,
)
from app.services.urgency_service import apply_urgency_rules

DEPARTMENT_MAP: Dict[str, str] = {
    "pothole_road_damage": "Roads & Highways",
    "garbage_waste_overflow": "Sanitation & Solid Waste",
    "broken_streetlight": "Street Lighting & Electrical",
    "water_leakage": "Water Supply & Plumbing",
    "drainage_sewage": "Stormwater & Drainage",
    "damaged_footpath": "Pedestrian & Sidewalk Engineering",
    "traffic_signal_damage": "Traffic Engineering & Signals",
    "public_property_damage": "Municipal Assets & Maintenance",
    "other_civic_issues": "General Municipal Services",
}

LANGUAGE_NAMES: Dict[SupportedLanguage, str] = {
    "en": "English",
    "hi": "Hindi (Devanagari script)",
    "mr": "Marathi (Devanagari script)",
}


def validate_image_bytes(image_bytes: bytes, mime_type: Optional[str] = None) -> Tuple[int, int]:
    """Verify image integrity using Pillow before sending to Gemini."""
    if not image_bytes:
        raise ValueError("Uploaded image is empty.")
    try:
        with Image.open(io.BytesIO(image_bytes)) as img:
            expected = {"PNG": "image/png", "JPEG": "image/jpeg", "WEBP": "image/webp"}.get(img.format)
            if not expected or (mime_type and mime_type != expected) or img.width * img.height > 25_000_000:
                raise ValueError("Invalid image type or dimensions.")
            img.verify()
        with Image.open(io.BytesIO(image_bytes)) as img:
            return img.size
    except (UnidentifiedImageError, OSError, ValueError, SyntaxError, Image.DecompressionBombError) as exc:
        raise ValueError("Invalid or corrupted image file. Use JPEG, PNG or WebP up to 25 megapixels.") from exc


DEMO_TEMPLATES: Dict[str, Dict[str, object]] = {
    "pothole_road_damage": {
        "detected": "Fractured asphalt road surface with a deep pothole",
        "severity": "Medium",
        "score": 58,
        "action": "Dispatch road maintenance crew for cold-mix or hot-mix asphalt patching.",
        "safety": ["Two-wheeler skid hazard", "Sudden braking risk for traffic"],
        "missing": ["Nearest cross-street or landmark", "Approximate width/depth of pothole"],
        "en": (
            "Deep Pothole and Road Surface Damage",
            "A noticeable pothole has formed on the carriageway, creating a hazard for two-wheelers and daily commuters. Prompt patching is recommended to prevent further pavement deterioration.",
        ),
        "hi": (
            "सड़क पर गहरा गड्ढा और सतह क्षति",
            "सड़क की सतह पर एक गहरा गड्ढा बन गया है, जिससे दोपहिया वाहनों और यात्रियों को खतरा है। सड़क को और खराब होने से रोकने के लिए शीघ्र मरम्मत की आवश्यकता है।",
        ),
        "mr": (
            "रस्त्यावरील खोल खड्डा आणि पृष्ठभागाचे नुकसान",
            "रस्त्याच्या पृष्ठभागावर मोठा खड्डा पडला असून दुचाकीस्वार आणि प्रवाशांसाठी धोका निर्माण झाला आहे. रस्ता अधिक खराब होऊ नये म्हणून तातडीने दुरुस्ती करणे आवश्यक आहे.",
        ),
    },
    "garbage_waste_overflow": {
        "detected": "Overflowing municipal waste bin and scattered solid refuse",
        "severity": "Medium",
        "score": 52,
        "action": "Schedule immediate sanitation compactor pickup and disinfect surrounding area.",
        "safety": ["Vector-borne disease and odor risk", "Obstruction of pedestrian walkway"],
        "missing": ["Duration since last waste collection", "Whether medical/hazardous waste is present"],
        "en": (
            "Overflowing Municipal Garbage Pile",
            "Accumulated municipal solid waste is overflowing onto the roadside, causing hygiene and odor concerns for nearby residents and pedestrians.",
        ),
        "hi": (
            "कचरे का ओवरफ्लो और गंदगी",
            "सड़क किनारे नगर निगम का कचरा ओवरफ्लो हो रहा है, जिससे आसपास के निवासियों और पैदल यात्रियों के लिए स्वच्छता और दुर्गंध की समस्या उत्पन्न हो रही है।",
        ),
        "mr": (
            "कचरा कुंडी ओसंडून वाहणे आणि अस्वच्छता",
            "रस्त्याच्या कडेला नगरपालिका कचरा साचून ओसंडून वाहत आहे, ज्यामुळे परिसरातील नागरिकांना दुर्गंधी आणि आरोग्याचा त्रास होत आहे.",
        ),
    },
    "broken_streetlight": {
        "detected": "Unlit or damaged public street lighting pole",
        "severity": "Medium",
        "score": 55,
        "action": "Send electrical maintenance technician to inspect luminaire, ballast, and feeder line.",
        "safety": ["Low nighttime visibility for pedestrians", "Increased road accident risk"],
        "missing": ["Pole identification number if visible", "Number of consecutive unlit poles"],
        "en": (
            "Non-Functional Public Streetlight",
            "The public street lighting fixture is non-operational, leaving the pedestrian and vehicular stretch dark after sunset.",
        ),
        "hi": (
            "खराब स्ट्रीट लाइट और अंधेरा",
            "सार्वजनिक स्ट्रीट लाइट काम नहीं कर रही है, जिससे सूर्यास्त के बाद पैदल चलने वालों और वाहनों के लिए अंधेरा और असुरक्षा बनी हुई है।",
        ),
        "mr": (
            "बंद पडलेला पथदिवा आणि अंधार",
            "सार्वजनिक पथदिवा बंद असल्याने संध्याकाळनंतर पादचारी आणि वाहनचालकांसाठी अंधार व सुरक्षिततेचा प्रश्न निर्माण झाला आहे.",
        ),
    },
    "water_leakage": {
        "detected": "Active water leakage pooling on paved roadway",
        "severity": "High",
        "score": 76,
        "action": "Dispatch water utility team to isolate valve and repair leaking distribution joint.",
        "safety": ["Potable water wastage", "Slippery road surface and pavement erosion"],
        "missing": ["Whether water pressure in nearby homes is affected", "Duration of active leak"],
        "en": (
            "Active Municipal Water Pipeline Leakage",
            "Continuous water discharge observed from a damaged distribution line, causing water wastage and pooling on the road surface.",
        ),
        "hi": (
            "जल पाइपलाइन से लगातार पानी का रिसाव",
            "क्षतिग्रस्त जल वितरण पाइपलाइन से लगातार पानी बह रहा है, जिससे पानी की बर्बादी हो रही है और सड़क पर जलभराव हो रहा है।",
        ),
        "mr": (
            "पाण्याच्या मुख्य पाइपलाइनमधून गळती",
            "खराब झालेल्या जलवाहिनीतून सतत पाणी गळत असून पाण्याचा अपव्यय होत आहे आणि रस्त्यावर पाणी साचले आहे.",
        ),
    },
    "drainage_sewage": {
        "detected": "Blocked stormwater drain with stagnant wastewater overflow",
        "severity": "High",
        "score": 74,
        "action": "Deploy desilting jetting machine to clear clogged drainage inlet.",
        "safety": ["Sewage contamination", "Localized waterlogging and mosquito breeding"],
        "missing": ["Whether overflow enters nearby residences", "Nearest manhole or drain ID"],
        "en": (
            "Clogged Drainage and Sewage Overflow",
            "Stormwater and sewage drain appears obstructed with debris, causing stagnant wastewater to overflow onto the street.",
        ),
        "hi": (
            "नाली जाम और सीवेज ओवरफ्लो",
            "कचरे और गाद के कारण नाली जाम हो गई है, जिससे गंदा पानी सड़क पर बह रहा है।",
        ),
        "mr": (
            "गटार तुंबणे आणि सांडपाणी रस्त्यावर येणे",
            "कचरा आणि गाळामुळे गटार तुंबले असून सांडपाणी रस्त्यावर वाहत आहे.",
        ),
    },
    "damaged_footpath": {
        "detected": "Broken concrete footpath slabs and uneven pedestrian walkway",
        "severity": "Medium",
        "score": 50,
        "action": "Replace broken paver blocks and level the pedestrian walkway.",
        "safety": ["Tripping hazard for elderly and children"],
        "missing": ["Approximate length of damaged stretch"],
        "en": (
            "Damaged Pedestrian Footpath",
            "Broken paving slabs and uneven surface along the public footpath pose a tripping hazard for pedestrians.",
        ),
        "hi": (
            "क्षतिग्रस्त पैदल फुटपाथ",
            "सार्वजनिक फुटपाथ के टूटे हुए स्लैब और असमान सतह से पैदल चलने वालों के फिसलने या गिरने का खतरा है।",
        ),
        "mr": (
            "खराब झालेला पादचारी पदपथ",
            "पदपथावरील तुटलेल्या फरशांमुळे पादचाऱ्यांना चालताना अडथळा व घसरण्याचा धोका निर्माण झाला आहे.",
        ),
    },
    "traffic_signal_damage": {
        "detected": "Damaged or non-responsive traffic control signal",
        "severity": "High",
        "score": 82,
        "action": "Assign traffic signal technician immediately and deploy manual traffic control.",
        "safety": ["Collision risk at road intersection"],
        "missing": ["Direction of signal head affected"],
        "en": (
            "Damaged Traffic Signal at Intersection",
            "The traffic control signal is malfunctioning or physically damaged, creating congestion and collision risk at the junction.",
        ),
        "hi": (
            "चौराहे पर खराब ट्रैफिक सिग्नल",
            "ट्रैफिक सिग्नल खराब या क्षतिग्रस्त है, जिससे चौराहे पर जाम और दुर्घटना का खतरा बढ़ गया है।",
        ),
        "mr": (
            "चौकातील नादुरुस्त वाहतूक सिग्नल",
            "वाहतूक सिग्नल बंद किंवा खराब झाल्यामुळे चौकात वाहतूक कोंडी आणि अपघाताचा धोका निर्माण झाला आहे.",
        ),
    },
    "public_property_damage": {
        "detected": "Damaged public municipal fixture or boundary structure",
        "severity": "Low",
        "score": 32,
        "action": "Inspect municipal asset and schedule structural repair.",
        "safety": ["Sharp or loose debris near public seating/walkway"],
        "missing": ["Name of park, bus shelter, or civic facility"],
        "en": (
            "Damage to Public Municipal Property",
            "Public infrastructure or civic property shows visible physical damage requiring maintenance inspection.",
        ),
        "hi": (
            "सार्वजनिक संपत्ति को नुकसान",
            "सार्वजनिक बुनियादी ढांचे या नागरिक संपत्ति को नुकसान पहुंचा है, जिसके निरीक्षण और मरम्मत की आवश्यकता है।",
        ),
        "mr": (
            "सार्वजनिक मालमत्तेचे नुकसान",
            "सार्वजनिक मालमत्तेची तोडफोड किंवा नुकसान झाले असून दुरुस्ती व तपासणी आवश्यक आहे.",
        ),
    },
}


def _demo_analyze(
    filename: str,
    user_hint: Optional[str],
    image_bytes: bytes,
    language: SupportedLanguage,
    fallback_reason: Optional[str] = None,
) -> AIAnalyzeResponse:
    combined = f"{filename} {user_hint or ''}".lower()

    keyword_map: List[Tuple[ComplaintCategory, List[str]]] = [
        ("traffic_signal_damage", ["signal", "traffic light", "intersection"]),
        ("broken_streetlight", ["light", "lamp", "pole", "dark", "wire", "wiring", "electrical"]),
        ("water_leakage", ["water", "leak", "pipe", "burst", "tap"]),
        ("drainage_sewage", ["drain", "sewer", "sewage", "gutter", "overflow", "flood", "clog"]),
        ("garbage_waste_overflow", ["garbage", "trash", "waste", "litter", "dump", "rubbish"]),
        ("damaged_footpath", ["footpath", "sidewalk", "pavement", "paver"]),
        ("public_property_damage", ["bench", "park", "shelter", "wall", "property", "vandal"]),
        ("pothole_road_damage", ["pothole", "pit", "hole", "crater", "road", "asphalt"]),
    ]

    matched_cat: Optional[ComplaintCategory] = None
    for cat, words in keyword_map:
        if any(w in combined for w in words):
            matched_cat = cat
            break

    if not matched_cat:
        digest = hashlib.sha256(image_bytes or b"civicai").digest()[0]
        cats = list(DEMO_TEMPLATES.keys())
        matched_cat = cats[digest % len(cats)]  # type: ignore[assignment]

    tpl = DEMO_TEMPLATES.get(matched_cat, DEMO_TEMPLATES["pothole_road_damage"])
    title, desc = tpl[language]  # type: ignore[misc]
    if user_hint and user_hint.strip():
        desc = f"{desc} ({user_hint.strip()})"

    ai_sev: SeverityLabel = tpl["severity"]  # type: ignore[assignment]
    ai_score: int = tpl["score"]  # type: ignore[assignment]
    detected_issue: str = tpl["detected"]  # type: ignore[assignment]
    safety: List[str] = list(tpl["safety"])  # type: ignore[arg-type]

    urgency = apply_urgency_rules(
        category=matched_cat,
        ai_severity=ai_sev,
        ai_score=ai_score,
        detected_issue=detected_issue,
        description=desc,
        safety_concerns=safety,
        user_hint=user_hint or "",
    )

    return AIAnalyzeResponse(
        detected_issue=detected_issue,
        category=matched_cat,
        short_title=title,
        detailed_description=desc,
        severity=urgency.severity,
        urgency_score=urgency.urgency_score,
        recommended_department=DEPARTMENT_MAP[matched_cat],
        suggested_action=tpl["action"],  # type: ignore[arg-type]
        safety_concerns=safety,
        confidence_score=0.86,
        additional_information_required=list(tpl["missing"]),  # type: ignore[arg-type]
        language=language,
        analysis_source="demo_fallback",
        is_demo_output=True,
        ai_initial_severity=ai_sev,
        ai_initial_urgency_score=ai_score,
        applied_urgency_rules=urgency.applied_rules,
        urgency_assessment_basis=urgency.assessment_basis,
        fallback_reason=fallback_reason,
    )


async def analyze_civic_image(
    image_bytes: bytes,
    mime_type: str,
    filename: str = "upload.jpg",
    user_hint: Optional[str] = None,
    language: SupportedLanguage = "en",
) -> AIAnalyzeResponse:
    validate_image_bytes(image_bytes, mime_type)
    settings = get_settings()

    if settings.ai_demo_mode:
        return _demo_analyze(
            filename=filename,
            user_hint=user_hint,
            image_bytes=image_bytes,
            language=language,
            fallback_reason="Demo mode active (GEMINI_API_KEY not configured).",
        )

    from google import genai
    from google.genai import types

    try:
        client = genai.Client(api_key=settings.GEMINI_API_KEY)
    except Exception:
        return _demo_analyze(
            filename=filename, user_hint=user_hint, image_bytes=image_bytes,
            language=language, fallback_reason="Gemini API unavailable.",
        )
    lang_label = LANGUAGE_NAMES[language]
    categories_list = list(DEPARTMENT_MAP.keys())

    prompt = (
        "You are an expert municipal civic grievance triage AI. Analyze the uploaded image and "
        f"return ONLY valid JSON. Write `short_title` and `detailed_description` in {lang_label}.\n"
        "JSON schema:\n"
        "{\n"
        f'  "detected_issue": string describing the exact visual issue,\n'
        f'  "category": one of {json.dumps(categories_list)},\n'
        f'  "short_title": concise 5-10 word title in {lang_label},\n'
        f'  "detailed_description": formal 2-3 sentence municipal complaint in {lang_label},\n'
        '  "severity": one of ["Low", "Medium", "High", "Critical"],\n'
        '  "urgency_score": integer 0-100,\n'
        '  "suggested_action": concise recommended municipal action,\n'
        '  "safety_concerns": list of 1-3 short safety hazard strings,\n'
        '  "confidence_score": float between 0.0 and 1.0,\n'
        '  "additional_information_required": list of 1-3 helpful missing details\n'
        "}\n"
    )
    if user_hint:
        prompt += f"\nCitizen context: {user_hint}"

    last_error: Optional[str] = None
    max_attempts = 3

    for attempt in range(max_attempts):
        try:
            response = await asyncio.wait_for(
                asyncio.to_thread(
                    client.models.generate_content,
                    model=settings.GEMINI_MODEL,
                    contents=[
                        types.Part.from_bytes(
                            data=image_bytes, mime_type=mime_type or "image/jpeg"
                        ),
                        prompt,
                    ],
                    config=types.GenerateContentConfig(
                        response_mime_type="application/json",
                        temperature=0.2,
                    ),
                ),
                timeout=20.0,
            )

            payload = json.loads(response.text)
            raw_cat = payload.get("category", "other_civic_issues")
            category: ComplaintCategory = (
                raw_cat if raw_cat in DEPARTMENT_MAP else "other_civic_issues"  # type: ignore[assignment]
            )
            raw_sev = payload.get("severity", "Medium")
            ai_sev: SeverityLabel = (
                raw_sev if raw_sev in {"Low", "Medium", "High", "Critical"} else "Medium"  # type: ignore[assignment]
            )
            ai_score = int(max(0, min(100, int(payload.get("urgency_score", 55)))))
            detected_issue = str(payload.get("detected_issue", "Civic infrastructure issue"))
            detailed_desc = str(
                payload.get("detailed_description", "Civic issue observed in uploaded photo.")
            )
            safety_concerns = [str(s) for s in (payload.get("safety_concerns") or [])][:4]

            urgency = apply_urgency_rules(
                category=category,
                ai_severity=ai_sev,
                ai_score=ai_score,
                detected_issue=detected_issue,
                description=detailed_desc,
                safety_concerns=safety_concerns,
                user_hint=user_hint or "",
            )

            return AIAnalyzeResponse(
                detected_issue=detected_issue,
                category=category,
                short_title=str(payload.get("short_title", "Civic Issue Reported")),
                detailed_description=detailed_desc,
                severity=urgency.severity,
                urgency_score=urgency.urgency_score,
                recommended_department=DEPARTMENT_MAP[category],
                suggested_action=str(
                    payload.get("suggested_action", "Inspect site and schedule repair.")
                ),
                safety_concerns=safety_concerns,
                confidence_score=float(
                    max(0.0, min(1.0, float(payload.get("confidence_score", 0.85))))
                ),
                additional_information_required=[
                    str(x) for x in (payload.get("additional_information_required") or [])
                ][:4],
                language=language,
                analysis_source="gemini_vision",
                is_demo_output=False,
                ai_initial_severity=ai_sev,
                ai_initial_urgency_score=ai_score,
                applied_urgency_rules=urgency.applied_rules,
                urgency_assessment_basis=urgency.assessment_basis,
                fallback_reason=None,
            )

        except asyncio.TimeoutError:
            last_error = "Gemini API request timed out."
        except Exception as exc:
            msg = str(exc)
            if "429" in msg or "RESOURCE_EXHAUSTED" in msg or "quota" in msg.lower():
                last_error = "Gemini API quota exceeded (429)."
                break  # Do not retry immediately on hard quota exhaustion
            last_error = "Gemini API unavailable."

        if attempt < max_attempts - 1:
            await asyncio.sleep(0.6 * (2**attempt))

    return _demo_analyze(
        filename=filename,
        user_hint=user_hint,
        image_bytes=image_bytes,
        language=language,
        fallback_reason=last_error or "Gemini API unavailable.",
    )
