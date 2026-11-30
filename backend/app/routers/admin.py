import uuid
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import text
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import Household, Referral, RiskRule, Role, SyncEvent, User, Visit, Worker
from ..schemas import RiskRuleUpdateIn, UserCreateIn
from ..security import hash_password, record_audit_log, require_roles

router = APIRouter(prefix="/api/admin", tags=["admin"])


@router.get("/users")
def list_users(
    _admin: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    users = db.query(User).all()
    return [
        {
            "id": u.id,
            "username": u.username,
            "full_name": u.full_name,
            "role": u.role.name if u.role else "worker",
            "district": u.district,
            "is_active": u.is_active,
            "created_at": u.created_at.isoformat(),
        }
        for u in users
    ]


@router.post("/users", status_code=status.HTTP_201_CREATED)
def create_user(
    payload: UserCreateIn,
    admin: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    if db.query(User).filter(User.username == payload.username).first():
        raise HTTPException(status_code=400, detail="Username already exists")

    role = db.query(Role).filter(Role.name == payload.role_name).first()
    if not role:
        raise HTTPException(status_code=400, detail="Role not found")

    user_id = f"user-{uuid.uuid4().hex[:10]}"
    user = User(
        id=user_id,
        username=payload.username,
        full_name=payload.full_name,
        password_hash=hash_password(payload.password),
        role_id=role.id,
        district=payload.district,
        is_active=True,
    )
    db.add(user)
    db.flush()

    if payload.role_name == "worker":
        db.add(
            Worker(
                id=f"wrk-{uuid.uuid4().hex[:8]}",
                user_id=user.id,
                worker_code=f"ASHA-{uuid.uuid4().hex[:5].upper()}",
                full_name=payload.full_name,
                village=payload.village or "Sundarpatti",
                district=payload.district,
                preferred_language="ta",
                status="active",
            )
        )

    record_audit_log(
        db=db,
        actor_user_id=admin.id,
        actor_role="admin",
        action="USER_CREATED",
        entity_type="user",
        entity_id=user.id,
        detail={"role": payload.role_name, "district": payload.district},
    )
    db.commit()
    return {"id": user.id, "username": user.username, "role": payload.role_name}


@router.get("/roles")
def list_roles(
    _admin: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    return [
        {"id": r.id, "name": r.name, "permissions": r.permissions_json}
        for r in db.query(Role).all()
    ]


@router.get("/risk-rules")
def list_risk_rules(
    _user: User = Depends(require_roles("worker", "supervisor", "admin")),
    db: Session = Depends(get_db),
):
    return [
        {
            "id": r.id,
            "code": r.code,
            "version": r.version,
            "category": r.category,
            "threshold": r.threshold_json,
            "description": r.description,
            "is_active": r.is_active,
            "updated_at": r.updated_at.isoformat(),
        }
        for r in db.query(RiskRule).all()
    ]


@router.put("/risk-rules/{rule_id}")
def update_risk_rule(
    rule_id: str,
    payload: RiskRuleUpdateIn,
    admin: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    rule = db.query(RiskRule).filter(RiskRule.id == rule_id).first()
    if not rule:
        raise HTTPException(status_code=404, detail="Risk rule not found")

    major, minor, patch = (int(x) for x in rule.version.split("."))
    rule.version = f"{major}.{minor}.{patch + 1}"
    rule.threshold_json = payload.threshold_json
    if payload.description is not None:
        rule.description = payload.description
    rule.is_active = payload.is_active
    rule.updated_by = admin.id

    record_audit_log(
        db=db,
        actor_user_id=admin.id,
        actor_role="admin",
        action="RISK_RULE_UPDATED",
        entity_type="risk_rule",
        entity_id=rule.id,
        detail={"new_version": rule.version, "thresholds": payload.threshold_json},
    )
    db.commit()
    return {"id": rule.id, "version": rule.version, "threshold": rule.threshold_json}


@router.get("/system-health")
def system_health(
    _admin: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    db.execute(text("SELECT 1"))
    return {
        "status": "healthy",
        "database_connected": True,
        "counts": {
            "users": db.query(User).count(),
            "workers": db.query(Worker).count(),
            "households": db.query(Household).count(),
            "visits": db.query(Visit).count(),
            "referrals": db.query(Referral).count(),
            "sync_events": db.query(SyncEvent).count(),
        },
    }
