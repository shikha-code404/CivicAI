# CivicAI – AI-Powered Civic Grievance Redressal Platform

CivicAI is a mobile-first civic grievance redressal platform that streamlines how citizens report public infrastructure issues, track resolution, and collaborate with municipal officers and administrators.

## Key Capabilities

- **AI-Assisted Issue Reporting**: Upload or capture a photo of a civic issue (pothole, garbage overflow, broken streetlight, water leakage, drainage/sewage, damaged footpath, traffic signal, public property). Google Gemini Vision analyzes the image, classifies the issue, applies deterministic safety urgency rules, drafts the formal complaint in English, Hindi, or Marathi, and routes it to the right municipal department.
- **Geospatial Complaint Management**: Interactive Leaflet & OpenStreetMap pin-picker (with explicit GPS consent explanation & manual fallback), severity-styled public issue map with privacy coordinate obfuscation, nearby/duplicate scan within configurable radius, and an Officer Field Map with external navigation directions.
- **End-to-End Municipal Workflow**: 7-stage lifecycle (`submitted`, `under_review`, `assigned`, `in_progress`, `resolved`, `rejected`, `reopened`), admin department/officer assignment & SLA monitoring, officer resolution evidence with verification states, citizen reopen flow, and real-time in-app notifications.
- **Advanced Analytics & Civic Intelligence**: Recharts dashboards (weekly/monthly trends, category, severity, department performance, status), geographic hotspot map, date/category filters, sanitized CSV export, and grounded AI executive summaries with data-sufficiency guardrails.
- **Demo Mode Out-of-the-Box**: Runs locally with SQLite (`civicai_demo.db`), deterministic AI fallback, and seeded demo accounts when external Supabase or Gemini credentials are not configured.

## Monorepo Structure

```text
CivicAI/
├── frontend/          # React 18 + Vite + TypeScript + Tailwind CSS + Leaflet + Recharts
├── backend/           # Python FastAPI + SQLAlchemy + PyJWT + Gemini AI
├── docs/              # Architecture documentation
├── .env.example       # Environment variable template
└── README.md          # Setup, API, demo credentials & deployment guide
```

## Quick Start (Installation & Local Run)

### 1. Environment Setup
Copy `.env.example` to `backend/.env` and `frontend/.env` (or configure values as needed):
```bash
cp .env.example backend/.env
```
In `DEMO_MODE=true` (default), CivicAI uses local SQLite (`./civicai_demo.db`) and deterministic AI fallback automatically.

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
- Interactive Swagger API docs: `http://localhost:8000/docs`
- Health check: `http://localhost:8000/api/v1/health`

### 3. Frontend (React + Vite)
```bash
cd frontend
npm install
npm run dev
```
- Web application: `http://localhost:5173`

### 4. Running Automated Tests
```bash
# Backend pytest suite (from repo root)
backend\.venv\Scripts\python.exe -m pytest backend\tests\ -v

# Frontend TypeScript check
cd frontend
npx tsc --noEmit
```

## Demo Login Credentials

All seeded demo accounts use the password **`CivicAI123!`** (and are also available via 1-click Demo Role buttons on `/login`):

| Role | Email | Password | Scope |
| :--- | :--- | :--- | :--- |
| **Citizen** | `citizen@civicai.demo` | `CivicAI123!` | Report issues, track/reopen own complaints, notifications |
| **Citizen 2** | `priya@civicai.demo` | `CivicAI123!` | Multi-citizen testing & Hindi preference |
| **Officer (Roads)** | `officer@civicai.demo` | `CivicAI123!` | Assigned queue, Officer Map, status updates, evidence |
| **Officer (Sanitation)** | `officer2@civicai.demo` | `CivicAI123!` | Multi-officer workload & reassignment testing |
| **Administrator** | `admin@civicai.demo` | `CivicAI123!` | Full triage/assignment, Recharts analytics, CSV export |

## API Endpoints Overview (`/api/v1`)

- **Auth**: `POST /auth/login`, `POST /auth/signup` (enforces `citizen` role), `GET /auth/me`
- **AI & Duplicates**: `POST /ai/analyze-image`, `POST /ai/check-duplicates`, `POST /ai/chat`
- **Complaints & Geo**: `GET /complaints`, `GET /complaints/nearby`, `POST /complaints`, `GET /complaints/track/{complaint_number}`, `GET /complaints/{id}`, `PATCH /complaints/{id}/assign`, `PATCH /complaints/{id}/status`, `POST /complaints/{id}/evidence`, `POST /complaints/{id}/reopen`, `POST /complaints/{id}/verify-resolution`, `POST /complaints/{id}/upvote`
- **Dashboards & Departments**: `GET /dashboard/citizen`, `GET /dashboard/officer`, `GET /dashboard/admin`, `GET /departments`, `POST /departments`
- **Analytics**: `GET /analytics`, `GET /analytics/insights`, `GET /analytics/export`
- **Notifications**: `GET /notifications`, `PATCH /notifications/{id}/read`, `POST /notifications/read-all`

## Deployment Instructions

1. **Database (Supabase PostgreSQL)**:
   - Run `backend/migrations/001_initial_schema.sql`, `002_seed_data.sql`, and `003_workflow_and_geospatial.sql` in Supabase SQL Editor.
   - Set `DEMO_MODE=false`, `APP_ENV=production`, `DATABASE_URL`, `SUPABASE_JWT_SECRET`, and a strong `APP_JWT_SECRET` in `backend/.env`.
2. **Backend**:
   - Deploy `backend/` to Render, Railway, Fly.io, or Cloud Run with `uvicorn app.main:app --host 0.0.0.0 --port $PORT`.
   - Configure `CORS_ORIGINS` to your production frontend origin and set `GEMINI_API_KEY` for live Gemini Vision/Chat/Insights.
3. **Frontend**:
   - Set `VITE_API_BASE_URL` to your deployed backend `/api/v1` URL and `VITE_DEMO_MODE=false`.
   - Build static assets with `npm run build` (`dist/`) and deploy to Vercel, Netlify, or Cloudflare Pages.

## 5-Minute Hackathon Demonstration Workflow

1. **0:00 – 1:00 (Citizen AI Reporting & Location)**: Open `/report`, upload an issue photo, run **Analyze Image with AI**, show deterministic urgency + duplicate detection, and adjust the pin on the Leaflet map.
2. **1:00 – 2:00 (Public Map & Privacy)**: Open `/map`, filter by severity/category/date, click a marker to inspect **Nearby Complaints** and the privacy obfuscation notice.
3. **2:00 – 3:00 (Admin Triage & Assignment)**: Sign in as Admin (`/analytics`), assign the newly submitted ticket to an officer, and show Overdue SLA & Officer Workload tables.
4. **3:00 – 4:00 (Officer Field Workflow)**: Sign in as Officer (`/officer`), switch to **Officer Map**, open directions, accept the ticket, upload resolution evidence, and mark **Resolved** (labeled *Submitted by Officer • Pending Verification*).
5. **4:00 – 5:00 (Citizen Reopen & Civic Intelligence)**: Track the ticket (`/track`), show timeline + citizen reopen capability, then return to `/analytics` to showcase Recharts trends, Hotspot Map, AI Executive Summary, and CSV Export.
