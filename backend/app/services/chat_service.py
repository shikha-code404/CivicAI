import asyncio
import json
import re
from typing import List, Optional
from sqlalchemy.orm import Session
from app.core.config import get_settings
from app.models.complaint import Complaint
from app.schemas.complaint import AIChatRequest, AIChatResponse, SupportedLanguage
from app.services.ai_service import DEPARTMENT_MAP, LANGUAGE_NAMES

REF_PATTERN = re.compile(r"CIV-\d{4}-\d{3,6}", re.IGNORECASE)


def _detect_missing_info(draft: Optional[str]) -> List[str]:
    if not draft or not draft.strip():
        return []
    missing: List[str] = []
    lower = draft.lower()
    if len(draft.strip()) < 25:
        missing.append("More detail on the exact issue severity or size")
    if not any(w in lower for w in ["road", "street", "lane", "near", "ward", "block", "gate", "cross"]):
        missing.append("Nearest landmark, street name, or ward")
    if not any(w in lower for w in ["since", "day", "hour", "week", "morning", "yesterday", "today"]):
        missing.append("How long the issue has persisted")
    return missing


def _demo_chat_reply(req: AIChatRequest, db: Session) -> AIChatResponse:
    msg = req.message.strip()
    lower = msg.lower()
    lang: SupportedLanguage = req.language

    # 1. Check if citizen asked about a specific complaint reference ID
    ref_match = REF_PATTERN.search(msg)
    if ref_match:
        ref_id = ref_match.group(0).upper()
        comp = db.query(Complaint).filter(Complaint.complaint_number == ref_id).first()
        if comp:
            officer_name = comp.officer.full_name if comp.officer else "Pending assignment"
            dept_name = comp.department_rel.name if comp.department_rel else "Municipal Services"
            reply = (
                f"Complaint {comp.complaint_number} ('{comp.title}') is currently '{comp.status.replace('_', ' ').title()}' "
                f"with {dept_name} ({comp.ward}). Assigned officer: {officer_name}."
            )
            return AIChatResponse(
                reply=reply,
                detected_reference_id=comp.complaint_number,
                analysis_source="demo_fallback",
                is_demo_output=True,
            )
        return AIChatResponse(
            reply=f"I could not find a complaint with reference ID {ref_id}. Please verify the ID on the Track Complaint page.",
            detected_reference_id=ref_id,
            analysis_source="demo_fallback",
            is_demo_output=True,
        )

    missing = _detect_missing_info(req.complaint_draft or msg)

    # 2. Rewrite or translate request
    if any(k in lower for k in ["rewrite", "improve", "draft", "translate", "clarity", "सुधार", "अनुवाद", "दुरुस्त"]):
        source_text = (req.complaint_draft or msg).strip()
        if lang == "hi":
            rewritten = (
                f"औपचारिक शिकायत: {source_text}. कृपया संबंधित नगर निगम विभाग से अनुरोध है कि "
                "स्थानीय नागरिकों की सुरक्षा और सुविधा के लिए शीघ्र निरीक्षण और मरम्मत करें।"
            )
            reply = "यहाँ आपकी शिकायत का स्पष्ट और औपचारिक रूप है:"
        elif lang == "mr":
            rewritten = (
                f"औपचारिक तक्रार: {source_text}. संबंधित महानगरपालिका विभागाने कृपया "
                "नागरिकांच्या सुरक्षिततेसाठी त्वरित पाहणी करून दुरुस्ती करावी."
            )
            reply = "तुमच्या तक्रारीचा स्पष्ट आणि औपचारिक मसुदा खालीलप्रमाणे आहे:"
        else:
            rewritten = (
                f"Formal Civic Grievance: {source_text}. Requesting the concerned municipal department "
                "to inspect the site promptly and resolve the hazard for public safety."
            )
            reply = "Here is a clearer, structured version of your complaint:"

        return AIChatResponse(
            reply=reply,
            suggested_rewrite=rewritten,
            missing_information=missing,
            analysis_source="demo_fallback",
            is_demo_output=True,
        )

    # 3. Categories inquiry
    if any(k in lower for k in ["category", "categories", "type", "श्रेणी", "प्रकार"]):
        cats = ", ".join(DEPARTMENT_MAP.keys()).replace("_", " ")
        return AIChatResponse(
            reply=f"CivicAI supports 9 categories: {cats}. Upload a photo on the Report Issue page to auto-select the best category.",
            analysis_source="demo_fallback",
            is_demo_output=True,
        )

    # 4. How to report
    if any(k in lower for k in ["how", "report", "submit", "कैसे", "कसे"]):
        return AIChatResponse(
            reply=(
                "To report an issue: 1) Go to 'Report an Issue', 2) Upload or take a photo, "
                "3) Click 'Analyze Image with AI' to auto-fill details, 4) Confirm GPS or street address, and 5) Submit."
            ),
            missing_information=missing,
            analysis_source="demo_fallback",
            is_demo_output=True,
        )

    # 5. Default helpful response
    if lang == "hi":
        reply = (
            "मैं आपकी शिकायत श्रेणियों को समझने, अस्पष्ट विवरण को सुधारने, अनुवाद करने, "
            "या किसी शिकायत ID (जैसे CIV-2026-1001) की स्थिति समझाने में मदद कर सकता हूँ।"
        )
    elif lang == "mr":
        reply = (
            "मी तुम्हाला तक्रार प्रकार समजून घेण्यास, मसुदा सुधारण्यास, भाषांतर करण्यास "
            "किंवा CIV-2026-1001 सारख्या तक्रारीची स्थिती तपासण्यास मदत करू शकतो."
        )
    else:
        reply = (
            "I can help you choose a complaint category, rewrite an unclear description, "
            "translate into English/Hindi/Marathi, check what details are missing, or explain a complaint status (e.g., CIV-2026-1001)."
        )

    return AIChatResponse(
        reply=reply,
        missing_information=missing,
        analysis_source="demo_fallback",
        is_demo_output=True,
    )


async def run_ai_chat(req: AIChatRequest, db: Session) -> AIChatResponse:
    settings = get_settings()
    if settings.ai_demo_mode:
        return _demo_chat_reply(req, db)

    ref_match = REF_PATTERN.search(req.message)
    ref_context = ""
    detected_ref = None
    if ref_match:
        detected_ref = ref_match.group(0).upper()
        comp = db.query(Complaint).filter(Complaint.complaint_number == detected_ref).first()
        if comp:
            dept_name = comp.department_rel.name if comp.department_rel else "Municipal Services"
            officer_name = comp.officer.full_name if comp.officer else "Unassigned"
            ref_context = (
                f"\nDatabase record for {comp.complaint_number}: status={comp.status}, "
                f"department={dept_name}, ward={comp.ward}, officer={officer_name}."
            )

    from google import genai
    from google.genai import types

    client = genai.Client(api_key=settings.GEMINI_API_KEY)
    lang_label = LANGUAGE_NAMES[req.language]

    prompt = (
        f"You are CivicAI Assistant. Respond in {lang_label}. Return ONLY valid JSON:\n"
        '{"reply": string, "suggested_rewrite": string or null, "missing_information": [strings]}\n'
        f"Supported categories: {list(DEPARTMENT_MAP.keys())}.\n"
        f"Citizen message: {req.message}\n"
        f"Optional draft: {req.complaint_draft or 'None'}"
        f"{ref_context}"
    )

    try:
        response = await asyncio.wait_for(
            asyncio.to_thread(
                client.models.generate_content,
                model=settings.GEMINI_MODEL,
                contents=[prompt],
                config=types.GenerateContentConfig(
                    response_mime_type="application/json",
                    temperature=0.3,
                ),
            ),
            timeout=15.0,
        )
        payload = json.loads(response.text)
        return AIChatResponse(
            reply=str(payload.get("reply", "")),
            suggested_rewrite=payload.get("suggested_rewrite"),
            missing_information=[str(x) for x in (payload.get("missing_information") or [])][:4],
            detected_reference_id=detected_ref,
            analysis_source="gemini_chat",
            is_demo_output=False,
        )
    except Exception:
        return _demo_chat_reply(req, db)
