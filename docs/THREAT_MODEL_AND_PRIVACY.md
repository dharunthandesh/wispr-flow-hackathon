# ASHA Udhavi — Threat Model & Privacy Governance Checklist

> **Important Notice:** This document outlines the security architecture, threat model, and pre-deployment compliance checklist for ASHA Udhavi. It does **not** constitute legal certification or regulatory compliance under India's Digital Personal Data Protection (DPDP) Act 2023 or clinical software standards. Formal legal, clinical, and third-party security audits are required prior to production healthcare deployment.

---

## 1. Sensitive Data Classification

ASHA Udhavi handles sensitive personal and health-related data:
- Household identifiers (name, village, district, family members).
- Maternal, newborn, TB, and general clinical observations (BP, symptoms, medicine adherence).
- High-risk referral triggers and PHC follow-up outcomes.
- ASHA worker identifiers, activity logs, and temporary audio recordings.

---

## 2. Threat Model (STRIDE Summary)

| Threat | Mitigation Implemented in Codebase | Production Operational Requirement |
|---|---|---|
| **Spoofing (Unauthorized Access)** | JWT Bearer authentication (`HS256`), PBKDF2-SHA256 salted password hashing (120k iterations), session expiration. | Enforce TLS/HTTPS, rotate `SECRET_KEY`, integrate state health SSO/MFA where available. |
| **Privilege Escalation** | Server-side `require_roles(...)` guards on all Supervisor/Admin FastAPI routes; frontend RBAC module filtering (`canAccessModule`). | Periodic RBAC penetration test; separate DB roles per service. |
| **Tampering / Unconfirmed Medical Records** | Pydantic `must_be_confirmed` validator rejects `confirmed=false`; `storageService` rejects unconfirmed visits; deterministic server-side `evaluate_server_risk` prevents speech/client bypass. | Signed TLS transport; immutable append-only audit storage in production. |
| **Sync Conflicts / Data Loss** | UUID + `idempotency_key` unique constraints prevent duplicate visits; `expected_household_version` detects conflicts and flags `conflict` without silent overwrite. | Automated encrypted PostgreSQL daily backups with tested point-in-time recovery. |
| **Information Disclosure** | No patient data in URLs or console logs; safe 500 error handlers; temporary `pendingAudio` blobs deleted automatically upon confirmation. | Device screen-lock policy on ASHA Android phones; encrypted at-rest PostgreSQL volumes. |
| **Repudiation** | `audit_logs` table & local `auditLogs` store record logins, visit confirmations, referral updates, risk rule changes, and conflict resolutions. | Forward backend audit logs to tamper-evident central SIEM. |

---

## 3. Pre-Deployment Privacy & Clinical Governance Checklist

- [ ] **Clinical Review**: Qualified obstetric, pediatric, TB, and public-health physicians review and sign off on all thresholds in `risk_rules` and referral wording.
- [ ] **DPDP Act 2023 Assessment**: Legal counsel validates data fiduciary obligations, purpose limitation, localized Tamil/Hindi consent notices, retention schedules, and grievance redressal workflows.
- [ ] **Incentive Rules Alignment**: State NHM/health programme coordinators validate incentive eligibility criteria (prototype defaults must not be represented as official payment approvals).
- [ ] **Infrastructure Hardening**: Deploy behind HTTPS/TLS 1.3, configure managed PostgreSQL with encryption at rest, set strong `SECRET_KEY` and `DATABASE_URL` environment variables, and restrict `CORS_ORIGINS`.
- [ ] **Device Hygiene**: Enable Android screen lock / PIN on field smartphones and configure automatic session timeout.
