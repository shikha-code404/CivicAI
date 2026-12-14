# CivicAI Architecture & Design

## System Overview

CivicAI follows a clean monorepo architecture separating the mobile-first React frontend from the modular FastAPI backend.

### Backend (`/backend`)
- **Framework**: FastAPI with Pydantic v2 validation and automatic OpenAPI/Swagger documentation (`/docs`).
- **Database Layer**: SQLAlchemy ORM configured for Supabase PostgreSQL in production (`DATABASE_URL`) with automatic SQLite fallback (`civicai_demo.db`) in `DEMO_MODE=true`.
- **AI Service Layer**: `app/services/ai_service.py` integrates with `google-genai` (Gemini Vision) to analyze uploaded issue photographs, extract category, urgency, title, formal description, and department routing. When `GEMINI_API_KEY` is absent, it uses a deterministic fallback analyzer so the full flow remains testable.
- **Duplicate Detection**: `app/services/duplicate_service.py` uses Haversine geospatial distance + category matching + text similarity to flag nearby active complaints.

### Frontend (`/frontend`)
- **Framework**: React 19 + Vite + TypeScript.
- **Styling**: Tailwind CSS with custom GovTech design tokens (deep navy `#0F294A`, clean white surfaces, restrained green success indicators, soft elevation).
- **Mapping**: Leaflet + OpenStreetMap (`leaflet` / `react-leaflet`).
- **Animations & Icons**: Framer Motion & Lucide React.
- **API Client**: Centralized typed client in `src/lib/api.ts` communicating with `/api/v1/*`.
