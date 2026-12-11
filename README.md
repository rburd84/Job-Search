# Job Search CRM & Application Optimization Engine

Full-stack job application tracking and optimization platform built with **FastAPI**, **PostgreSQL 16**, **Alembic**, and **`uv`** on the backend, **React 19 + TypeScript + Tailwind CSS v4 + Vite** on the frontend, **OpenAI (`gpt-6-luna`)** for AI tailoring, and a **Manifest V3** browser extension for Chrome and Firefox.

---

## Core Features

- **Authentication & Security:** JWT-based registration and sign-in (`HS256`) with Argon2 password hashing and protected user-scoped endpoints.
- **Pipeline Management (Table & Kanban Views):** Full CRUD for job applications across a strict state machine (`Wishlist` → `Applied` → `Interviewing` → `Offer` / `Rejected`) with real-time search and stage filtering.
- **Resume Management:** Upload and store base resumes and designate a **Primary Resume** for automated comparisons.
- **ATS Keyword Audit (`KeywordAuditService`):** Compares job descriptions against your Primary Resume to calculate match scores, surface matched/missing keywords, and flag generic buzzwords.
- **AI Tailoring & Cover Letters (`AITailorService`):** Uses the OpenAI API (`gpt-6-luna` with structured JSON schema output and `max_completion_tokens`) to generate 3–4 targeted resume bullets and a tailored cover letter draft, with a rule-based fallback if no API key is configured.
- **Interview Prep Dossier (`DossierWorkerService`):** Deterministic baseline worker that generates company preparation summaries and questions when an application advances to `Interviewing`.
- **CSV Progress Reports (`ReportExporter`):** Exports titled, UTC-timestamped, multi-column CSV reports and computes pipeline conversion metrics.
- **Browser Extension:** Manifest V3 WebExtension (`browser-extension/`) for capturing job details directly from job boards.

---

## Repository Structure

```text
job-search-crm/
├── backend-services/       # Python 3.12+, FastAPI, SQLAlchemy 2.0, Alembic, uv
│   ├── app/
│   │   ├── api/v1/         # Auth, applications, and resumes REST endpoints
│   │   ├── core/           # Config settings, async DB session factory, JWT security
│   │   ├── domain/         # OOP domain entities, enums, and state machine logic
│   │   ├── models/         # SQLAlchemy 2.0 ORM models
│   │   ├── schemas/        # Pydantic v2 request/response schemas
│   │   └── services/       # KeywordAuditService, AITailorService, DossierWorkerService, ReportExporter
│   ├── alembic/            # Programmatic database migrations
│   ├── tests/              # Pytest unit & API test suites
│   ├── Dockerfile
│   └── pyproject.toml
├── frontend-dashboard/     # React 19, TypeScript, Tailwind CSS v4, Vite 6
│   ├── src/
│   │   ├── api/            # Typed API client (reads VITE_API_BASE_URL)
│   │   └── ...             # KanbanView, TableView, OptimizationDrawer, modals
│   └── package.json
├── browser-extension/      # Manifest V3 Chrome & Firefox WebExtension
└── docker-compose.yml      # Local PostgreSQL 16 + Backend + Frontend orchestration
```

---

## Quick Start (Docker Compose — Recommended)

### 1. Configure Environment Variables
Copy the example environment file and add your secrets (including your OpenAI API key for live AI tailoring):

```bash
cp backend-services/.env.example backend-services/.env
```

Key variables in `backend-services/.env`:
```env
ENVIRONMENT=development
DEBUG=true
DATABASE_URL=postgresql+asyncpg://jobcrm:jobcrm_dev_password@postgres:5432/jobcrm_db
ALEMBIC_DATABASE_URL=postgresql+psycopg://jobcrm:jobcrm_dev_password@postgres:5432/jobcrm_db
JWT_SECRET_KEY=replace-with-long-random-secret-key-in-production
ALLOWED_ORIGINS=http://localhost:5173,chrome-extension://*,moz-extension://*
OPENAI_API_KEY=sk-proj-...
OPENAI_MODEL=gpt-6-luna
```
> **Note:** Ensure `docker-compose.yml` passes your `.env` file (or `OPENAI_API_KEY`) to the `backend` service.

### 2. Start All Services
From the repository root:
```bash
docker compose up --build -d
```
This starts:
- **PostgreSQL 16:** `localhost:5432`
- **Backend API & Swagger Docs:** `http://localhost:8000/docs` (runs `alembic upgrade head` automatically on startup)
- **Frontend Dashboard:** `http://localhost:5173`

---

## Local Development (Without Docker for App Services)

### Backend (`uv`)
```bash
docker compose up -d postgres
cd backend-services
cp .env.example .env   # Ensure localhost:5432 is used in DATABASE_URL & ALEMBIC_DATABASE_URL
uv sync --all-groups
uv run alembic upgrade head
uv run uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

### Frontend (`Vite`)
```bash
cd frontend-dashboard
npm install
npm run dev
```

---

## Running Tests & Linting

### Locally with `uv`
```bash
cd backend-services
uv run pytest -v
uv run ruff check .
```

### Inside the Docker Container
Because `backend-services/Dockerfile` does not copy `tests/` by default, copy `tests/` into the running container first:
```bash
docker compose cp ./backend-services/tests backend:/app/tests
docker compose exec backend uv run pytest -v
```

### Frontend Tests
```bash
cd frontend-dashboard
npm test
```

---

## Cloud Deployment Notes (Railway)

To deploy this monorepo to **Railway** (3 services: **PostgreSQL**, **Backend**, **Frontend**):

1. **PostgreSQL Service:** Provision a managed PostgreSQL database.
2. **Backend Service** (Root Directory: `/backend-services`):
   - Bind Uvicorn to Railway's dynamic `$PORT` and run migrations on boot:
     ```sh
     sh -c "uv run alembic upgrade head && uv run uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000}"
     ```
   - Set `DATABASE_URL` with the `postgresql+asyncpg://` prefix and `ALEMBIC_DATABASE_URL` with the `postgresql+psycopg://` prefix.
   - Set `ENVIRONMENT=production`, `DEBUG=false`, `JWT_SECRET_KEY`, `OPENAI_API_KEY`, `OPENAI_MODEL=gpt-6-luna`, and `ALLOWED_ORIGINS=https://<your-frontend-domain>`.
3. **Frontend Service** (Root Directory: `/frontend-dashboard`):
   - Add a production `Dockerfile` that runs `npm run build` and serves `dist/` via Nginx/Caddy on `$PORT` with SPA fallback routing to `index.html`.
   - Set `VITE_API_BASE_URL=https://<your-backend-domain>/api/v1` before building so Vite bakes the production API URL into the bundle.
