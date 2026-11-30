# ASHA Udhavi — Industry Readiness Remediation Plan

This plan prioritizes every finding identified in `INDUSTRY_READINESS_AUDIT.md` into P0–P3 phases.

---

## P0 — Critical Security, Data-Loss & Patient-Safety Issues (Fix Immediately)

| ID | Finding | Status | Scope of Fix |
|---|---|---|---|
| **F-01** | Non-atomic `ensureDemoSeeded()` race condition causing partial (`3` of `5`) households | **[FIXED]** | Single-flight `seedPromise` mutex and atomic multi-store transaction inside `storageService.js`; `mountedRef` guard in `App.jsx`. |
| **F-02** | Backend IDOR & scope bypass on `/api/visits`, `/api/reminders/{id}/complete`, `/api/referrals/{id}`, `/api/reports/summary`, and fail-open list endpoints | **[FIXED]** | Enforced worker ownership (`403` on cross-worker access), ignored client `worker_id` for `worker` role, fail-closed worker lookup, and scoped `/api/reports/summary` by `worker_id`. |
| **F-03** | Insecure default `SECRET_KEY` accepted in `APP_ENV=production` & demo credentials seeded in production | **[FIXED]** | Rejected default/short (`<32` char) `SECRET_KEY` in `config.py`; skipped demo user/patient seeding when `APP_ENV=production` in `seed.py`. |

---

## P1 — Major Functionality, Voice, Sync & Security Reliability Issues

| ID | Finding | Status | Scope of Fix |
|---|---|---|---|
| **F-04** | Passwordless demo quick-login exposed without environment gating | **[FIXED]** | Gated `DEMO_PROFILES` quick login behind `isDemoAuthEnabled()` (`DEV` or `VITE_ENABLE_DEMO_AUTH === 'true'`). |
| **F-07** | BP regex falsely parses dates/ratios like `10/12` or `12-15` | **[FIXED]** | Tightened `parserService.js` BP extraction so small unlabelled ratios (`10/12`, `2-3 days`) do not extract bogus BP values. |
| **F-08** | `RecordVisitFlow.jsx` passes `parsed.patientHint \|\| transcript` hiding names mid-sentence | **[FIXED]** | Added `matchedHouseholdToken` check so mid-sentence household names scan full transcript cleanly. |
| **F-09** | `general` category passes validation with zero observations | **[FIXED]** | Required at least one symptom/observation or explicit `no symptoms` confirmation in `validationService.js`; added boundary tests. |
| **F-10** | `MonthlyReportsPage.jsx` ignores `adm_programme` saved categories | **[FIXED]** | Read `incentive_eligible_categories` setting in `App.jsx` and wired into `MonthlyReportsPage.jsx`. |
| **F-11** | Voice Q&A `highRiskCases` ignores resolved `referrals` | **[FIXED]** | Passed `referrals` into `runVoiceQuery` in `WorkerOverviewPage.jsx` & `queryService.js`. |
| **F-12** | Backend login lacks rate limiting; `list_visits` has N+1 queries | **[FIXED]** | Added sliding-window rate limiter on `/api/auth/login` (`429`) and batched `Observation` loading in `list_visits`. |
| **F-06** | Service Worker `public/sw.js` does not precache Vite build assets cleanly | **[FIXED]** | Added `swPrecacheAssetsPlugin()` in `vite.config.js` to inject hashed `dist/assets/*` into `dist/sw.js`. |
| **F-05** | Frontend-backend split-brain for households/referrals/rules | **[FIXED]** | Implemented full multi-entity `/api/sync/push`, role-scoped `/api/sync/pull` hydration protecting un-synced local edits, live Admin user/rule APIs, Supervisor reassignment, and DB v3 `idempotencyKey` unique index on `syncQueue`. |

---

## P2 — Code Quality, Maintainability & UX Improvements

- Split `RecordVisitFlow.jsx`, `SupervisorWorkspace.jsx`, and `AdminWorkspace.jsx` into smaller single-purpose components.
- Route-level `React.lazy()` code splitting for Supervisor and Admin workspaces so ASHA mobile users download minimal JS.
- Compute `baby_age_days` dynamically from `baby_dob` in `PatientProfilePage.jsx` (`F-13`).
- Label Print/PDF accurately (`Print / Save PDF`).
- Store `pendingAudio` as native `Blob` in IndexedDB rather than base64 DataURLs.

---

## P3 — Pre-Deployment Clinical, Legal & Infrastructure Gates (External Dependencies)

1. Qualified physician review & sign-off on all `risk_rules` thresholds and referral text.
2. Live field acoustic testing of Tamil (`ta-IN`) and Hindi (`hi-IN`) voice recognition on low-cost Android devices in outdoor noise.
3. Live PostgreSQL deployment & migration verification (`alembic upgrade head`), HTTPS/TLS termination, and automated encrypted database backups.
4. Legal & DPDP Act 2023 assessment + WCAG 2.2 AA assistive-technology audit.
