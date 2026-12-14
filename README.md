# CivicAI – AI-Powered Civic Grievance Redressal Platform

CivicAI is a modern, mobile-first civic grievance redressal platform that simplifies how citizens report public infrastructure issues, track resolution, and collaborate with municipal authorities.

## Key Capabilities

- **AI-Assisted Issue Reporting**: Upload a photo of a civic issue (pothole, garbage pile, broken streetlight, water leakage, damaged road, overflowing drainage). Google Gemini Vision analyzes the image, classifies the issue, estimates urgency, drafts the formal complaint, and routes it to the right municipal department.
- **Duplicate Complaint Detection**: Automatically checks nearby coordinates and issue categories to prevent duplicate tickets and allow citizens to upvote/merge existing reports.
- **Interactive Complaint Map**: Live geospatial view powered by Leaflet & OpenStreetMap with status filters and issue popups.
- **Citizen Dashboard & Tracking**: Mobile-first reporting flow, real-time status timeline, reference ID lookup, and searchable complaint history.
- **Municipal Officer & Admin Dashboards**: Operational triage queue, status transitions, resolution notes, and city-wide analytics (resolution times, category distribution, hotspots).
- **Multilingual & Notification Support**: Built-in i18n language switcher (English, Hindi, Spanish) and in-app notification center.
- **Demo Mode Out-of-the-Box**: Runs locally with SQLite and deterministic AI simulation when Supabase or Gemini API keys are not configured.

## Monorepo Structure

```text
project_IQ/
├── frontend/          # React + Vite + TypeScript + Tailwind CSS
├── backend/           # Python FastAPI + SQLAlchemy + Gemini AI
├── docs/              # Architecture & API documentation
├── .env.example       # Environment variable template
└── README.md          # Project overview & setup instructions
```

## Quick Start

### 1. Environment Setup
Copy `.env.example` to `.env` (or `backend/.env` and `frontend/.env`):
```bash
cp .env.example .env
```

### 2. Backend (FastAPI)
```bash
cd backend
python -m venv .venv
# Windows:
.venv\Scripts\activate
# macOS/Linux:
# source .venv/bin/activate

pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```
Swagger API docs will be available at `http://localhost:8000/docs`.

### 3. Frontend (React + Vite)
```bash
cd frontend
npm install
npm run dev
```
The web application will be available at `http://localhost:5173`.
