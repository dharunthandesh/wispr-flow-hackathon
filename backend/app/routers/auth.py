from collections import defaultdict
import time
from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import User, Worker
from ..schemas import LoginRequest
from ..security import (
    create_access_token,
    get_current_user,
    record_audit_log,
    verify_password,
)

router = APIRouter(prefix="/api/auth", tags=["auth"])

# Simple sliding-window login rate limiter (15 attempts per 60s per client+username)
_LOGIN_ATTEMPTS: dict[str, list[float]] = defaultdict(list)
_RATE_LIMIT_MAX = 15
_RATE_LIMIT_WINDOW_SEC = 60.0


def reset_login_rate_limiter() -> None:
    _LOGIN_ATTEMPTS.clear()


def _check_rate_limit(key: str) -> None:
    now = time.monotonic()
    recent = [ts for ts in _LOGIN_ATTEMPTS[key] if now - ts < _RATE_LIMIT_WINDOW_SEC]
    if len(recent) >= _RATE_LIMIT_MAX:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many login attempts. Please wait one minute and try again.",
        )
    recent.append(now)
    _LOGIN_ATTEMPTS[key] = recent


@router.post("/login")
def login(payload: LoginRequest, request: Request, db: Session = Depends(get_db)):
    client_host = request.client.host if request.client else "unknown"
    _check_rate_limit(f"{client_host}:{payload.username}")
    user = db.query(User).filter(User.username == payload.username).first()
    if not user or not user.is_active or not verify_password(payload.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid username or password",
        )

    role_name = user.role.name if user.role else "worker"
    worker = db.query(Worker).filter(Worker.user_id == user.id).first()
    token = create_access_token(user.id, role_name, user.username)

    record_audit_log(
        db=db,
        actor_user_id=user.id,
        actor_role=role_name,
        action="USER_LOGIN",
        entity_type="user",
        entity_id=user.id,
        detail={"username": user.username},
    )
    db.commit()

    return {
        "access_token": token,
        "token_type": "bearer",
        "user": {
            "id": user.id,
            "username": user.username,
            "full_name": user.full_name,
            "role": role_name,
            "permissions": user.role.permissions_json if user.role else [],
            "district": user.district,
            "worker_id": worker.id if worker else None,
            "worker_code": worker.worker_code if worker else None,
            "village": worker.village if worker else None,
            "preferred_language": worker.preferred_language if worker else "ta",
        },
    }


@router.get("/me")
def me(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    role_name = user.role.name if user.role else "worker"
    worker = db.query(Worker).filter(Worker.user_id == user.id).first()
    return {
        "id": user.id,
        "username": user.username,
        "full_name": user.full_name,
        "role": role_name,
        "permissions": user.role.permissions_json if user.role else [],
        "district": user.district,
        "worker_id": worker.id if worker else None,
        "worker_code": worker.worker_code if worker else None,
        "village": worker.village if worker else None,
    }


@router.post("/logout")
def logout(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    role_name = user.role.name if user.role else "worker"
    record_audit_log(
        db=db,
        actor_user_id=user.id,
        actor_role=role_name,
        action="USER_LOGOUT",
        entity_type="user",
        entity_id=user.id,
    )
    db.commit()
    return {"ok": True}
