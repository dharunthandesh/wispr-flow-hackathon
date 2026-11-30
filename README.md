# ASHA Udhavi — Rural Healthcare Operations Platform

**ASHA Udhavi** is a voice-first, offline-capable rural healthcare operations platform combining a mobile-first Progressive Web App (PWA) for ASHA workers (Tamil Nadu & Bihar) with a desktop operational dashboard for Community Health Supervisors and Programme Administrators, backed by a Python FastAPI + PostgreSQL/SQLAlchemy API.

---

## Architecture Overview

- **Frontend (`src/`)**: React 19 + Vite + Tailwind CSS + Lucide Icons
  - **Dual Role-Adaptive Experience (`src/components/layout/AppShell.jsx`)**:
    - *Mobile ASHA Worker UX*: Compact header, large one-tap voice assistant, bottom navigation, `>=52px` touch targets, zero typing required in normal workflows.
    - *Desktop Supervisor / Admin UX*: Fixed sidebar, top operational bar, data tables, filterable analytics, CSV & print/PDF exports, data quality & audit history views.
  - **9 Worker Modules (`src/pages/worker/`)**: Overview, Voice Assistant (`RecordVisitFlow.jsx`), Household Registry, Patient Profiles, Visit Records, Follow-up Management, High-Risk Referrals, Monthly Reports, Synchronization Centre.
  - **8 Supervisor Modules (`src/pages/supervisor/SupervisorWorkspace.jsx`)**: Operations Dashboard, ASHA Worker Management, Household Management, Referral Monitoring, Follow-up Monitoring, Reports & Analytics, Data Quality Monitoring, Audit History.
  - **7 Admin Modules (`src/pages/admin/AdminWorkspace.jsx`)**: User Management, Role & Permission Matrix, Language Configuration, Versioned Risk Rule Configuration, Programme Configuration, System Health, Synchronization Monitoring.
  - **Offline-First IndexedDB & Sync (`src/services/storageService.js`, `src/services/syncService.js`, `public/sw.js`)**:
    - Stores: `households`, `visits`, `reminders`, `alerts`, `referrals`, `workers`, `riskRules`, `syncQueue`, `syncEvents`, `auditLogs`, `settings`, `pendingAudio`.
    - Explicit sync states: `local_only`, `waiting_to_sync`, `syncing`, `synced`, `failed`, `conflict` (never silently overwrites conflicting records).
- **Backend (`backend/`)**: Python FastAPI + SQLAlchemy 2.0 + Alembic + Pydantic v2 + PyJWT
  - **13 Database Models (`backend/app/models.py`)**: `roles`, `users`, `workers`, `households`, `household_members`, `visits`, `observations`, `reminders`, `referrals`, `risk_rules`, `sync_events`, `audit_logs`, `incentive_records`.
  - **RBAC & Security (`backend/app/security.py`)**: PBKDF2-SHA256 salted password hashes, signed JWT tokens, server-side `require_roles(...)`, immutable audit logs, idempotent `/api/sync/push` with version conflict detection, and deterministic server-side clinical risk verification (`backend/app/risk_service.py`).
- **Security & Governance (`docs/THREAT_MODEL_AND_PRIVACY.md`)**: Threat model and pre-deployment DPDP Act 2023 & clinical review checklist.

---

## Local Development Setup

### 0. One-Command Docker Startup (No `.env` or API Keys Required)
```powershell
docker compose up --build
```
- **App URL:** `http://localhost:3000`
- **Backend API:** `http://localhost:8000/api/health` (proxied automatically at `http://localhost:3000/api/...`)
- **Database:** PostgreSQL 16 (automatically initialized with Alembic migrations and demo data)

### 1. Frontend PWA
```powershell
npm install
npm run dev       # http://localhost:5173
npm test          # Vitest unit + React UI integration suite
npm run build     # Production build in dist/
npm run preview   # Serve production PWA (http://localhost:4173)
```

### 2. Backend API (Optional for live JWT + PostgreSQL/SQLite persistence)
Without the backend running, the frontend runs in a clearly labelled **Local Offline Demo Mode** using IndexedDB.

```powershell
# Copy environment template and customize secrets
Copy-Item .env.example .env

# Install Python dependencies
python -m pip install -r backend/requirements.txt

# Run backend API (uses SQLite dev fallback by default, or PostgreSQL via DATABASE_URL)
python -m uvicorn app.main:app --app-dir backend --reload --port 8000

# Run backend pytest suite
python -m pytest backend/tests/test_api.py -v
```

### Demo Accounts (Local Development Only)
- **ASHA Worker**: `asha_anitha` (password from `DEMO_WORKER_PASSWORD`, default `worker-demo-123`)
- **Supervisor**: `supervisor_kalyani` (password from `DEMO_SUPERVISOR_PASSWORD`, default `supervisor-demo-123`)
- **Admin**: `admin_karthik` (password from `DEMO_ADMIN_PASSWORD`, default `admin-demo-123`)

---

## Production Deployment Checklist

1. Configure PostgreSQL (`DATABASE_URL=postgresql+psycopg://...`), generate a strong `SECRET_KEY`, set `APP_ENV=production`, and restrict `CORS_ORIGINS` in `.env`.
2. Run Alembic migrations: `alembic -c backend/alembic.ini upgrade head`.
3. Serve the FastAPI backend behind HTTPS/TLS (reverse proxy with Nginx/Caddy) and build/host `dist/` over HTTPS so Service Worker & Web Speech API function securely.
4. Obtain qualified medical sign-off on `risk_rules` thresholds and complete legal/DPDP privacy compliance review (`docs/THREAT_MODEL_AND_PRIVACY.md`).
