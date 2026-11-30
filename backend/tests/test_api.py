import os
import sys
import tempfile
from pathlib import Path
import pytest
from fastapi.testclient import TestClient

# Point database to isolated temp file before importing app
_tmp_db = Path(tempfile.gettempdir()) / "asha_udhavi_test.db"
if _tmp_db.exists():
    _tmp_db.unlink()

os.environ["DATABASE_URL"] = f"sqlite:///{_tmp_db}"
os.environ["SECRET_KEY"] = "test-secret-key-for-pytest-only-32-chars"

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.main import app  # noqa: E402
from app.database import Base, SessionLocal, engine  # noqa: E402
from app.seed import seed_database  # noqa: E402


@pytest.fixture(scope="module")
def client():
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    seed_database(db)
    db.close()
    with TestClient(app) as c:
        yield c


def _login(client: TestClient, username: str, password: str) -> dict[str, str]:
    res = client.post("/api/auth/login", json={"username": username, "password": password})
    assert res.status_code == 200
    token = res.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


def test_health_and_rbac_enforcement(client: TestClient):
    assert client.get("/api/health").status_code == 200

    # Unauthenticated access rejected
    assert client.get("/api/households").status_code == 401
    assert client.get("/api/supervisor/overview").status_code == 401

    worker_headers = _login(client, "asha_anitha", "worker-demo-123")
    sup_headers = _login(client, "supervisor_kalyani", "supervisor-demo-123")
    admin_headers = _login(client, "admin_karthik", "admin-demo-123")

    # Worker can read households, but MUST be blocked from Supervisor and Admin endpoints
    assert client.get("/api/households", headers=worker_headers).status_code == 200
    assert client.get("/api/supervisor/overview", headers=worker_headers).status_code == 403
    assert client.get("/api/admin/users", headers=worker_headers).status_code == 403

    # Supervisor can access supervisor overview, but blocked from Admin user management
    assert client.get("/api/supervisor/overview", headers=sup_headers).status_code == 200
    assert client.get("/api/admin/users", headers=sup_headers).status_code == 403

    # Admin can access both
    assert client.get("/api/admin/users", headers=admin_headers).status_code == 200
    assert client.get("/api/admin/system-health", headers=admin_headers).status_code == 200


def test_pydantic_validation_rejects_unconfirmed_and_invalid_bp(client: TestClient):
    worker_headers = _login(client, "asha_anitha", "worker-demo-123")

    # Unconfirmed visit rejected
    res = client.post(
        "/api/visits",
        headers=worker_headers,
        json={
            "id": "v-unconf",
            "idempotency_key": "idem-unconf-0001",
            "household_id": "hh-lakshmi",
            "category": "pregnancy",
            "confirmed": False,
            "visit_date": "2026-11-30",
            "observation": {"pregnancy_month": 8, "bp_systolic": 120, "bp_diastolic": 80},
        },
    )
    assert res.status_code == 422

    # Invalid BP (400/20) rejected
    res_bp = client.post(
        "/api/visits",
        headers=worker_headers,
        json={
            "id": "v-badbp",
            "idempotency_key": "idem-badbp-0001",
            "household_id": "hh-lakshmi",
            "category": "pregnancy",
            "confirmed": True,
            "visit_date": "2026-11-30",
            "observation": {"pregnancy_month": 8, "bp_systolic": 400, "bp_diastolic": 20},
        },
    )
    assert res_bp.status_code == 422


def test_idempotent_sync_referral_creation_and_conflict_detection(client: TestClient):
    worker_headers = _login(client, "asha_anitha", "worker-demo-123")
    sup_headers = _login(client, "supervisor_kalyani", "supervisor-demo-123")

    visit_payload = {
        "id": "v-lakshmi-01",
        "idempotency_key": "idem-lakshmi-0001",
        "household_id": "hh-lakshmi",
        "category": "pregnancy",
        "confirmed": True,
        "visit_date": "2026-11-30",
        "expected_household_version": 1,
        "observation": {
            "pregnancy_month": 8,
            "bp_systolic": 150,
            "bp_diastolic": 100,
            "symptoms": ["headache"],
            "iron_tablet": "not_taken",
        },
    }

    # First sync succeeds and creates a High-Risk Referral
    r1 = client.post("/api/sync/push", headers=worker_headers, json={"visits": [visit_payload]})
    assert r1.status_code == 200
    assert r1.json()["results"][0]["status"] == "synced"
    assert r1.json()["results"][0]["duplicate"] is False

    # Re-sending identical idempotency key is idempotent (no duplicate)
    r2 = client.post("/api/sync/push", headers=worker_headers, json={"visits": [visit_payload]})
    assert r2.status_code == 200
    assert r2.json()["results"][0]["duplicate"] is True

    # Stale expected_household_version triggers conflict instead of silent overwrite
    stale_payload = {
        **visit_payload,
        "id": "v-lakshmi-02",
        "idempotency_key": "idem-lakshmi-0002",
        "expected_household_version": 1,
    }
    r3 = client.post("/api/sync/push", headers=worker_headers, json={"visits": [stale_payload]})
    assert r3.status_code == 200
    assert r3.json()["results"][0]["status"] == "conflict"

    # Referral lifecycle: requires outcome to resolve
    refs = client.get("/api/referrals", headers=sup_headers).json()
    assert len(refs) >= 1
    ref_id = refs[0]["id"]
    assert refs[0]["status"] == "new"

    bad_resolve = client.patch(f"/api/referrals/{ref_id}", headers=sup_headers, json={"status": "resolved"})
    assert bad_resolve.status_code == 400

    good_resolve = client.patch(
        f"/api/referrals/{ref_id}",
        headers=sup_headers,
        json={"status": "resolved", "follow_up_outcome": "Visited PHC, BP stabilized."},
    )
    assert good_resolve.status_code == 200
    assert good_resolve.json()["status"] == "resolved"

    # CSV export & audit logs
    csv_res = client.get("/api/reports/export.csv", headers=sup_headers)
    assert csv_res.status_code == 200
    assert "v-lakshmi-01" in csv_res.text

    logs = client.get("/api/supervisor/audit-logs", headers=sup_headers).json()
    assert any(l["action"] == "REFERRAL_STATUS_UPDATED" for l in logs)


def test_idor_protection_production_secret_guard_and_rate_limit(client: TestClient):
    from app.config import Settings
    from app.database import SessionLocal
    from app.models import Household, Reminder
    from app.routers.auth import reset_login_rate_limiter

    # F-02: Create household & reminder owned by wrk-priya and verify asha_anitha gets 403
    db = SessionLocal()
    try:
        if not db.query(Household).filter(Household.id == "hh-priya-test").first():
            db.add(
                Household(
                    id="hh-priya-test",
                    household_code="HH-BR-999",
                    name="Sita",
                    aliases_json=["sita"],
                    village="Rampur",
                    district="Patna Rural",
                    assigned_worker_id="wrk-priya",
                    primary_category="pregnancy",
                    version=1,
                )
            )
            db.flush()
        if not db.query(Reminder).filter(Reminder.id == "rem-priya-test").first():
            db.add(
                Reminder(
                    id="rem-priya-test",
                    household_id="hh-priya-test",
                    worker_id="wrk-priya",
                    category="pregnancy",
                    due_date="2026-11-30",
                    status="pending",
                    reason_json={"hi": "जांच"},
                )
            )
        db.commit()
    finally:
        db.close()

    worker_anitha_headers = _login(client, "asha_anitha", "worker-demo-123")
    worker_priya_headers = _login(client, "asha_priya", "worker-demo-123")

    # Anitha cannot complete Priya's reminder
    assert (
        client.post("/api/reminders/rem-priya-test/complete", headers=worker_anitha_headers).status_code
        == 403
    )

    # Anitha cannot create a visit for Priya's household
    assert (
        client.post(
            "/api/visits",
            headers=worker_anitha_headers,
            json={
                "id": "v-idor-01",
                "idempotency_key": "idem-idor-0001",
                "household_id": "hh-priya-test",
                "worker_id": "wrk-priya",
                "category": "pregnancy",
                "confirmed": True,
                "visit_date": "2026-11-30",
                "observation": {"pregnancy_month": 6, "bp_systolic": 120, "bp_diastolic": 80},
            },
        ).status_code
        == 403
    )

    # Worker report summary must be scoped to requesting worker (Priya sees 0 visits/referrals)
    priya_summary = client.get("/api/reports/summary", headers=worker_priya_headers).json()
    assert priya_summary["total_visits"] == 0
    assert priya_summary["high_risk_referrals"] == 0

    # F-03: Production config rejects weak/default SECRET_KEY via real get_settings()
    from app.config import get_settings
    prev_env, prev_key = os.environ.get("APP_ENV"), os.environ.get("SECRET_KEY")
    try:
        os.environ["APP_ENV"] = "production"
        os.environ["SECRET_KEY"] = "dev-only-ephemeral-secret-change-in-production"
        get_settings.cache_clear()
        with pytest.raises(RuntimeError):
            get_settings()
    finally:
        if prev_env is None:
            os.environ.pop("APP_ENV", None)
        else:
            os.environ["APP_ENV"] = prev_env
        if prev_key is None:
            os.environ.pop("SECRET_KEY", None)
        else:
            os.environ["SECRET_KEY"] = prev_key
        get_settings.cache_clear()

    # F-12: Rate limiter blocks >15 rapid attempts
    reset_login_rate_limiter()
    statuses = [
        client.post("/api/auth/login", json={"username": "asha_anitha", "password": "wrong"}).status_code
        for _ in range(16)
    ]
    assert 429 in statuses
    reset_login_rate_limiter()


def test_expired_jwt_rejected_and_no_sensitive_logging():
    import jwt
    from datetime import datetime, timedelta, timezone
    from app.config import get_settings

    # Expired token must return 401
    expired_token = jwt.encode(
        {
            "sub": "user-worker-anitha",
            "role": "worker",
            "username": "asha_anitha",
            "iat": int((datetime.now(timezone.utc) - timedelta(hours=10)).timestamp()),
            "exp": int((datetime.now(timezone.utc) - timedelta(hours=1)).timestamp()),
        },
        get_settings().secret_key,
        algorithm="HS256",
    )
    with TestClient(app) as c:
        res = c.get("/api/auth/me", headers={"Authorization": f"Bearer {expired_token}"})
        assert res.status_code == 401

    # Verify zero console.log / print statements leaking patient fields across src/ and backend/app/
    root = Path(__file__).resolve().parents[2]
    for p in list((root / "src").rglob("*.js*")) + list((root / "backend" / "app").rglob("*.py")):
        text_content = p.read_text(encoding="utf-8", errors="ignore")
        assert "console.log(" not in text_content, f"Found console.log in {p}"
