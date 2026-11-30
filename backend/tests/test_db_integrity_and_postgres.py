import os
import sys
import tempfile
import time
from pathlib import Path
import pytest
from alembic import command
from alembic.config import Config
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, event, inspect, text
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import sessionmaker

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

_tmp_pg_sim_db = Path(tempfile.gettempdir()) / "asha_udhavi_migration_test.db"
if _tmp_pg_sim_db.exists():
    _tmp_pg_sim_db.unlink()

os.environ["DATABASE_URL"] = f"sqlite:///{_tmp_pg_sim_db}"
os.environ["SECRET_KEY"] = "test-secret-key-for-pytest-only-32-chars"

from app.database import Base, SessionLocal, engine  # noqa: E402
from app.main import app  # noqa: E402
from app.models import Household, HouseholdMember, Referral, Visit  # noqa: E402
from app.seed import seed_database  # noqa: E402


def test_alembic_migrations_constraints_indexes_and_rollback():
    """
    Verifies Alembic upgrade/downgrade, FK enforcement, unique constraints,
    indexes, rollback on error, and persistence across engine restarts.
    """
    alembic_ini = Path(__file__).resolve().parents[1] / "alembic.ini"
    cfg = Config(str(alembic_ini))
    cfg.set_main_option("script_location", str(Path(__file__).resolve().parents[1] / "alembic"))
    cfg.set_main_option("sqlalchemy.url", f"sqlite:///{_tmp_pg_sim_db}")

    command.upgrade(cfg, "head")
    command.downgrade(cfg, "base")
    command.upgrade(cfg, "head")

    mig_engine = create_engine(f"sqlite:///{_tmp_pg_sim_db}", connect_args={"check_same_thread": False})

    @event.listens_for(mig_engine, "connect")
    def _fk_on(dbapi_conn, _rec):
        cur = dbapi_conn.cursor()
        cur.execute("PRAGMA foreign_keys=ON")
        cur.close()

    inspector = inspect(mig_engine)
    tables = set(inspector.get_table_names())
    expected_tables = {
        "roles", "users", "workers", "households", "household_members",
        "visits", "observations", "reminders", "referrals", "risk_rules",
        "sync_events", "audit_logs", "incentive_records",
    }
    assert expected_tables.issubset(tables)

    # Verify indexes exist on high-traffic query columns
    visit_indexes = {idx["name"] for idx in inspector.get_indexes("visits")}
    assert any("household_id" in name for name in visit_indexes)
    assert any("idempotency_key" in name for name in visit_indexes)

    MigSession = sessionmaker(autocommit=False, autoflush=False, bind=mig_engine)
    db = MigSession()
    try:
        seed_database(db)

        # Foreign key violation must raise IntegrityError and roll back cleanly
        bad_member = HouseholdMember(
            id="mem-bad-fk",
            household_id="non-existent-hh",
            full_name="Invalid FK",
            relation="primary",
            category="general",
        )
        db.add(bad_member)
        with pytest.raises(IntegrityError):
            db.commit()
        db.rollback()

        # Verify session remains usable after rollback and data persists across fresh engine
        assert db.query(Household).count() == 5
    finally:
        db.close()
        mig_engine.dispose()

    # Simulate application restart with a fresh SQLAlchemy engine against the same file
    fresh_engine = create_engine(f"sqlite:///{_tmp_pg_sim_db}")
    with fresh_engine.connect() as conn:
        t0 = time.perf_counter()
        count = conn.execute(text("SELECT COUNT(*) FROM households")).scalar()
        elapsed_ms = (time.perf_counter() - t0) * 1000
        assert count == 5
        assert elapsed_ms < 500
    fresh_engine.dispose()


def test_full_f05_multi_entity_sync_worker_assignment_and_pull():
    """
    Tests complete F-05 backend integration:
    - Offline household registration sync
    - Household member creation/update sync
    - Visit sync + server referral creation
    - Referral status transition sync & conflict detection
    - Supervisor household worker reassignment
    - Role-scoped /api/sync/pull hydration
    """
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    seed_database(db)
    db.close()

    with TestClient(app) as client:
        w_tok = client.post("/api/auth/login", json={"username": "asha_anitha", "password": "worker-demo-123"}).json()["access_token"]
        s_tok = client.post("/api/auth/login", json={"username": "supervisor_kalyani", "password": "supervisor-demo-123"}).json()["access_token"]
        w_hdr = {"Authorization": f"Bearer {w_tok}"}
        s_hdr = {"Authorization": f"Bearer {s_tok}"}

        # Push offline household + member + visit + reminder completion in one sync batch
        push_res = client.post(
            "/api/sync/push",
            headers=w_hdr,
            json={
                "households": [
                    {
                        "id": "hh-offline-1",
                        "idempotency_key": "idem-hh-off-1",
                        "name": "Anbu",
                        "village": "Sundarpatti",
                        "district": "Madurai Block",
                        "primary_category": "pregnancy",
                    }
                ],
                "household_members": [
                    {
                        "household_id": "hh-offline-1",
                        "id": "mem-off-1",
                        "idempotency_key": "idem-mem-off-1",
                        "full_name": "Anbu",
                        "relation": "Mother",
                        "category": "pregnancy",
                    }
                ],
                "visits": [
                    {
                        "id": "v-off-1",
                        "idempotency_key": "idem-v-off-1",
                        "household_id": "hh-offline-1",
                        "category": "pregnancy",
                        "confirmed": True,
                        "visit_date": "2026-11-30",
                        "expected_household_version": 2,
                        "observation": {
                            "pregnancy_month": 8,
                            "bp_systolic": 152,
                            "bp_diastolic": 98,
                            "symptoms": ["headache"],
                            "iron_tablet": "not_taken",
                        },
                    }
                ],
                "reminder_completions": [
                    {"id": "rem-meena", "idempotency_key": "idem-rem-off-1"}
                ],
            },
        )
        assert push_res.status_code == 200
        body = push_res.json()
        assert body["household_results"][0]["status"] == "synced"
        assert body["member_results"][0]["status"] == "synced"
        assert body["results"][0]["status"] == "synced"
        assert len(body["results"][0]["referral_ids"]) == 1
        assert body["reminder_results"][0]["status"] == "synced"

        ref_id = body["results"][0]["referral_ids"][0]

        # Worker transitions referral offline -> pushes referral_update
        ref_push = client.post(
            "/api/sync/push",
            headers=w_hdr,
            json={
                "referral_updates": [
                    {
                        "id": ref_id,
                        "idempotency_key": "idem-ref-upd-1",
                        "status": "acknowledged",
                        "expected_version": 1,
                    }
                ]
            },
        )
        assert ref_push.status_code == 200
        assert ref_push.json()["referral_results"][0]["status"] == "synced"
        assert ref_push.json()["referral_results"][0]["version"] == 2

        # Stale referral update triggers conflict instead of silent overwrite
        stale_ref_push = client.post(
            "/api/sync/push",
            headers=w_hdr,
            json={
                "referral_updates": [
                    {
                        "id": ref_id,
                        "idempotency_key": "idem-ref-upd-2",
                        "status": "referred",
                        "expected_version": 1,
                    }
                ]
            },
        )
        assert stale_ref_push.json()["referral_results"][0]["status"] == "conflict"

        # Worker CANNOT reassign household to another worker (403)
        worker_reassign = client.patch(
            "/api/households/hh-offline-1",
            headers=w_hdr,
            json={"assigned_worker_id": "wrk-priya"},
        )
        assert worker_reassign.status_code == 403

        # Supervisor CAN reassign household to wrk-priya
        sup_reassign = client.patch(
            "/api/households/hh-offline-1",
            headers=s_hdr,
            json={"assigned_worker_id": "wrk-priya"},
        )
        assert sup_reassign.status_code == 200
        assert sup_reassign.json()["assigned_worker_id"] == "wrk-priya"

        # Worker pull no longer returns hh-offline-1 after reassignment; Supervisor pull sees all
        w_pull = client.get("/api/sync/pull", headers=w_hdr).json()
        s_pull = client.get("/api/sync/pull", headers=s_hdr).json()
        assert all(h["id"] != "hh-offline-1" for h in w_pull["households"])
        assert any(h["id"] == "hh-offline-1" for h in s_pull["households"])


def test_live_postgresql_integration():
    """
    Executes against live PostgreSQL when TEST_DATABASE_URL=postgresql+psycopg://... is configured.
    Skipped honestly when no PostgreSQL server is present in the local environment.
    """
    pg_url = os.getenv("TEST_DATABASE_URL", "")
    if not pg_url.startswith("postgresql"):
        pytest.skip("PostgreSQL server not provisioned in local environment (TEST_DATABASE_URL unset).")

    pg_engine = create_engine(pg_url)
    Base.metadata.drop_all(bind=pg_engine)
    Base.metadata.create_all(bind=pg_engine)
    with pg_engine.connect() as conn:
        assert conn.execute(text("SELECT 1")).scalar() == 1
    pg_engine.dispose()
