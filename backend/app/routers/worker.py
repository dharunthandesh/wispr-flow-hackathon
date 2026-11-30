import uuid
from datetime import date, datetime, timedelta, timezone
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import (
    Household,
    HouseholdMember,
    IncentiveRecord,
    Observation,
    Referral,
    Reminder,
    RiskRule,
    User,
    Visit,
    Worker,
)
from ..risk_service import evaluate_server_risk
from ..schemas import (
    HouseholdCreateIn,
    HouseholdMemberIn,
    HouseholdUpdateIn,
    ReferralUpdateIn,
    VisitCreateIn,
)
from ..security import get_current_user, record_audit_log

router = APIRouter(prefix="/api", tags=["worker"])


def _resolve_worker_for_user(db: Session, user: User) -> Worker | None:
    return db.query(Worker).filter(Worker.user_id == user.id).first()


def _require_worker_if_worker_role(db: Session, user: User) -> Worker | None:
    role_name = user.role.name if user.role else "worker"
    if role_name == "worker":
        worker = _resolve_worker_for_user(db, user)
        if not worker:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Worker profile not provisioned")
        return worker
    return None


@router.get("/households")
def list_households(
    category: str | None = None,
    village: str | None = None,
    search: str | None = None,
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    q = db.query(Household)
    worker = _require_worker_if_worker_role(db, user)
    if worker:
        q = q.filter(Household.assigned_worker_id == worker.id)
    if category:
        q = q.filter(Household.primary_category == category)
    if village:
        q = q.filter(Household.village == village)
    if search:
        q = q.filter(Household.name.ilike(f"%{search}%"))

    total = q.count()
    rows = q.order_by(Household.name.asc()).offset(offset).limit(limit).all()

    return {
        "total": total,
        "items": [
            {
                "id": h.id,
                "household_code": h.household_code,
                "name": h.name,
                "aliases": h.aliases_json,
                "village": h.village,
                "district": h.district,
                "assigned_worker_id": h.assigned_worker_id,
                "primary_category": h.primary_category,
                "last_visit_date": h.last_visit_date,
                "next_visit_date": h.next_visit_date,
                "version": h.version,
                "members": [
                    {
                        "id": m.id,
                        "full_name": m.full_name,
                        "relation": m.relation,
                        "category": m.category,
                        "dob": m.dob,
                        "age_label": m.age_label,
                        "clinical_meta": m.clinical_meta_json,
                    }
                    for m in h.members
                ],
            }
            for h in rows
        ],
    }


@router.post("/households", status_code=status.HTTP_201_CREATED)
def create_household(
    payload: HouseholdCreateIn,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if payload.idempotency_key:
        existing = db.query(Household).filter(Household.idempotency_key == payload.idempotency_key).first()
        if existing:
            return {
                "duplicate": True,
                "id": existing.id,
                "household_code": existing.household_code,
                "name": existing.name,
                "version": existing.version,
            }

    worker = _require_worker_if_worker_role(db, user)
    if worker:
        assigned_worker_id = worker.id
    elif payload.assigned_worker_id:
        target_worker = db.query(Worker).filter(Worker.id == payload.assigned_worker_id).first()
        if not target_worker:
            raise HTTPException(status_code=404, detail="Assigned worker not found")
        assigned_worker_id = target_worker.id
    else:
        first_worker = db.query(Worker).first()
        assigned_worker_id = first_worker.id if first_worker else "wrk-anitha"

    hh_id = payload.id or f"hh-{uuid.uuid4().hex[:10]}"
    hh = Household(
        id=hh_id,
        idempotency_key=payload.idempotency_key,
        household_code=f"HH-{uuid.uuid4().hex[:6].upper()}",
        name=payload.name,
        aliases_json=payload.aliases or [payload.name.lower()],
        village=payload.village,
        district=payload.district,
        assigned_worker_id=assigned_worker_id,
        primary_category=payload.primary_category,
        next_visit_date=date.today().isoformat(),
        version=1,
    )
    db.add(hh)
    db.flush()

    member = HouseholdMember(
        id=f"mem-{uuid.uuid4().hex[:10]}",
        household_id=hh_id,
        full_name=payload.name,
        relation="primary",
        category=payload.primary_category,
        clinical_meta_json={},
    )
    db.add(member)

    record_audit_log(
        db=db,
        actor_user_id=user.id,
        actor_role=user.role.name if user.role else "worker",
        action="HOUSEHOLD_CREATED",
        entity_type="household",
        entity_id=hh_id,
        detail={"category": payload.primary_category, "village": payload.village},
    )
    db.commit()
    return {
        "duplicate": False,
        "id": hh.id,
        "household_code": hh.household_code,
        "name": hh.name,
        "assigned_worker_id": hh.assigned_worker_id,
        "version": hh.version,
    }


@router.patch("/households/{household_id}")
def update_household(
    household_id: str,
    payload: HouseholdUpdateIn,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    hh = db.query(Household).filter(Household.id == household_id).first()
    if not hh:
        raise HTTPException(status_code=404, detail="Household not found")

    worker = _require_worker_if_worker_role(db, user)
    if worker:
        if hh.assigned_worker_id != worker.id:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Household assigned to another worker")
        if payload.assigned_worker_id and payload.assigned_worker_id != worker.id:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only supervisors/admins can reassign workers")

    if payload.expected_version is not None and hh.version != payload.expected_version:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=f"VERSION_CONFLICT:{hh.version}")

    if payload.name is not None:
        hh.name = payload.name
    if payload.village is not None:
        hh.village = payload.village
    if payload.district is not None:
        hh.district = payload.district
    if payload.primary_category is not None:
        hh.primary_category = payload.primary_category
    if payload.assigned_worker_id is not None and not worker:
        target_worker = db.query(Worker).filter(Worker.id == payload.assigned_worker_id).first()
        if not target_worker:
            raise HTTPException(status_code=404, detail="Target worker not found")
        hh.assigned_worker_id = target_worker.id

    hh.version += 1
    record_audit_log(
        db=db,
        actor_user_id=user.id,
        actor_role=user.role.name if user.role else "worker",
        action="HOUSEHOLD_UPDATED",
        entity_type="household",
        entity_id=hh.id,
        detail={"version": hh.version},
    )
    db.commit()
    return {"id": hh.id, "version": hh.version, "assigned_worker_id": hh.assigned_worker_id}


@router.post("/households/{household_id}/members", status_code=status.HTTP_201_CREATED)
def upsert_household_member(
    household_id: str,
    payload: HouseholdMemberIn,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    hh = db.query(Household).filter(Household.id == household_id).first()
    if not hh:
        raise HTTPException(status_code=404, detail="Household not found")

    worker = _require_worker_if_worker_role(db, user)
    if worker and hh.assigned_worker_id != worker.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Household assigned to another worker")

    member = None
    if payload.id:
        member = (
            db.query(HouseholdMember)
            .filter(HouseholdMember.id == payload.id, HouseholdMember.household_id == household_id)
            .first()
        )

    if member:
        member.full_name = payload.full_name
        member.relation = payload.relation
        member.category = payload.category
        member.dob = payload.dob
        member.age_label = payload.age_label
        member.clinical_meta_json = payload.clinical_meta
        action = "MEMBER_UPDATED"
    else:
        member = HouseholdMember(
            id=payload.id or f"mem-{uuid.uuid4().hex[:10]}",
            household_id=household_id,
            full_name=payload.full_name,
            relation=payload.relation,
            category=payload.category,
            dob=payload.dob,
            age_label=payload.age_label,
            clinical_meta_json=payload.clinical_meta,
        )
        db.add(member)
        action = "MEMBER_CREATED"

    hh.version += 1
    record_audit_log(
        db=db,
        actor_user_id=user.id,
        actor_role=user.role.name if user.role else "worker",
        action=action,
        entity_type="household_member",
        entity_id=member.id,
    )
    db.commit()
    return {"id": member.id, "household_id": household_id, "household_version": hh.version}


@router.get("/visits")
def list_visits(
    household_id: str | None = None,
    category: str | None = None,
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    q = db.query(Visit)
    worker = _require_worker_if_worker_role(db, user)
    if worker:
        q = q.filter(Visit.worker_id == worker.id)
    if household_id:
        q = q.filter(Visit.household_id == household_id)
    if category:
        q = q.filter(Visit.category == category)

    total = q.count()
    visits = q.order_by(Visit.server_timestamp.desc()).offset(offset).limit(limit).all()

    visit_ids = [v.id for v in visits]
    obs_map: dict[str, Observation] = {}
    if visit_ids:
        obs_rows = db.query(Observation).filter(Observation.visit_id.in_(visit_ids)).all()
        obs_map = {o.visit_id: o for o in obs_rows}

    items = []
    for v in visits:
        obs = obs_map.get(v.id)
        items.append(
            {
                "id": v.id,
                "idempotency_key": v.idempotency_key,
                "household_id": v.household_id,
                "worker_id": v.worker_id,
                "category": v.category,
                "confirmed": v.confirmed,
                "visit_date": v.visit_date,
                "follow_up_days": v.follow_up_days,
                "next_visit_date": v.next_visit_date,
                "is_high_risk": v.is_high_risk,
                "completeness_score": v.completeness_score,
                "record_version": v.record_version,
                "sync_status": v.sync_status,
                "observation": {
                    "pregnancy_month": obs.pregnancy_month if obs else None,
                    "bp_systolic": obs.bp_systolic if obs else None,
                    "bp_diastolic": obs.bp_diastolic if obs else None,
                    "symptoms": obs.symptoms_json if obs else [],
                    "iron_tablet": obs.iron_tablet if obs else None,
                    "baby_feeding": obs.baby_feeding if obs else None,
                    "tb_missed_doses": obs.tb_missed_doses if obs else None,
                    "fever_days": obs.fever_days if obs else None,
                },
            }
        )
    return {"total": total, "items": items}


@router.post("/visits", status_code=status.HTTP_201_CREATED)
def create_visit(
    payload: VisitCreateIn,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    existing = db.query(Visit).filter(Visit.idempotency_key == payload.idempotency_key).first()
    if existing:
        return {"duplicate": True, "visit_id": existing.id, "sync_status": existing.sync_status}

    hh = db.query(Household).filter(Household.id == payload.household_id).first()
    if not hh:
        raise HTTPException(status_code=404, detail="Household not found")

    worker = _require_worker_if_worker_role(db, user)
    if worker:
        if hh.assigned_worker_id != worker.id:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Household assigned to another worker")
        worker_id = worker.id
    else:
        worker_id = payload.worker_id or hh.assigned_worker_id

    active_rules = db.query(RiskRule).filter(RiskRule.is_active == True).all()  # noqa: E712
    triggers = evaluate_server_risk(payload.category, payload.observation, active_rules)
    is_high_risk = len(triggers) > 0

    next_date = payload.next_visit_date
    if not next_date:
        vdate = date.fromisoformat(payload.visit_date)
        next_date = (vdate + timedelta(days=1 if is_high_risk else payload.follow_up_days)).isoformat()

    visit = Visit(
        id=payload.id,
        idempotency_key=payload.idempotency_key,
        household_id=hh.id,
        worker_id=worker_id,
        category=payload.category,
        confirmed=True,
        confirmed_at=datetime.now(timezone.utc),
        visit_date=payload.visit_date,
        follow_up_days=payload.follow_up_days,
        next_visit_date=next_date,
        is_high_risk=is_high_risk,
        completeness_score=1.0,
        record_version=payload.record_version,
        sync_status="synced",
    )
    db.add(visit)
    db.flush()

    obs = Observation(
        id=f"obs-{uuid.uuid4().hex[:10]}",
        visit_id=visit.id,
        household_id=hh.id,
        pregnancy_month=payload.observation.pregnancy_month,
        bp_systolic=payload.observation.bp_systolic,
        bp_diastolic=payload.observation.bp_diastolic,
        symptoms_json=payload.observation.symptoms,
        iron_tablet=payload.observation.iron_tablet,
        baby_feeding=payload.observation.baby_feeding,
        tb_missed_doses=payload.observation.tb_missed_doses,
        fever_days=payload.observation.fever_days,
        notes=payload.observation.notes,
    )
    db.add(obs)

    hh.last_visit_date = payload.visit_date
    hh.next_visit_date = next_date
    hh.version += 1

    created_referrals = []
    for tr in triggers:
        ref = Referral(
            id=f"ref-{uuid.uuid4().hex[:10]}",
            household_id=hh.id,
            visit_id=visit.id,
            worker_id=worker_id,
            rule_id=tr["rule_id"],
            rule_version=tr["rule_version"],
            trigger_code=tr["code"],
            triggering_observation=tr["observed"],
            recommendation="PHC_SAME_DAY",
            status="new",
            worker_confirmed=True,
        )
        db.add(ref)
        created_referrals.append(ref.id)

    eligible = payload.category in ("pregnancy", "newborn", "tb")
    inc = IncentiveRecord(
        id=f"inc-{uuid.uuid4().hex[:10]}",
        visit_id=visit.id,
        worker_id=worker_id,
        category=payload.category,
        eligible=eligible,
        status="eligible_prototype" if eligible else "not_applicable",
        rule_version="1.0.0",
    )
    db.add(inc)

    record_audit_log(
        db=db,
        actor_user_id=user.id,
        actor_role=user.role.name if user.role else "worker",
        action="VISIT_CONFIRMED",
        entity_type="visit",
        entity_id=visit.id,
        detail={"category": payload.category, "is_high_risk": is_high_risk},
    )
    db.commit()

    return {
        "duplicate": False,
        "visit_id": visit.id,
        "is_high_risk": is_high_risk,
        "referral_ids": created_referrals,
        "household_version": hh.version,
        "server_timestamp": visit.server_timestamp.isoformat(),
    }


@router.get("/reminders")
def list_reminders(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    q = db.query(Reminder)
    worker = _require_worker_if_worker_role(db, user)
    if worker:
        q = q.filter(Reminder.worker_id == worker.id)
    rows = q.order_by(Reminder.due_date.asc()).all()
    return [
        {
            "id": r.id,
            "household_id": r.household_id,
            "worker_id": r.worker_id,
            "category": r.category,
            "due_date": r.due_date,
            "status": r.status,
            "reason": r.reason_json,
        }
        for r in rows
    ]


@router.post("/reminders/{reminder_id}/complete")
def complete_reminder(
    reminder_id: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    rem = db.query(Reminder).filter(Reminder.id == reminder_id).first()
    if not rem:
        raise HTTPException(status_code=404, detail="Reminder not found")

    worker = _require_worker_if_worker_role(db, user)
    if worker and rem.worker_id != worker.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Reminder belongs to another worker")

    rem.status = "completed"
    rem.completed_at = datetime.now(timezone.utc)
    record_audit_log(
        db=db,
        actor_user_id=user.id,
        actor_role=user.role.name if user.role else "worker",
        action="REMINDER_COMPLETED",
        entity_type="reminder",
        entity_id=rem.id,
    )
    db.commit()
    return {"id": rem.id, "status": rem.status}


@router.get("/referrals")
def list_referrals(
    status_filter: str | None = None,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    q = db.query(Referral)
    worker = _require_worker_if_worker_role(db, user)
    if worker:
        q = q.filter(Referral.worker_id == worker.id)
    if status_filter:
        q = q.filter(Referral.status == status_filter)
    rows = q.order_by(Referral.detected_at.desc()).all()
    return [
        {
            "id": r.id,
            "household_id": r.household_id,
            "visit_id": r.visit_id,
            "worker_id": r.worker_id,
            "rule_id": r.rule_id,
            "rule_version": r.rule_version,
            "trigger_code": r.trigger_code,
            "triggering_observation": r.triggering_observation,
            "recommendation": r.recommendation,
            "status": r.status,
            "worker_confirmed": r.worker_confirmed,
            "follow_up_outcome": r.follow_up_outcome,
            "version": r.version,
            "detected_at": r.detected_at.isoformat(),
            "updated_at": r.updated_at.isoformat(),
        }
        for r in rows
    ]


@router.patch("/referrals/{referral_id}")
def update_referral_status(
    referral_id: str,
    payload: ReferralUpdateIn,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    ref = db.query(Referral).filter(Referral.id == referral_id).first()
    if not ref:
        raise HTTPException(status_code=404, detail="Referral not found")

    worker = _require_worker_if_worker_role(db, user)
    if worker and ref.worker_id != worker.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Referral belongs to another worker")

    if payload.expected_version is not None and ref.version != payload.expected_version:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=f"VERSION_CONFLICT:{ref.version}")

    if payload.status == "resolved" and not payload.follow_up_outcome:
        raise HTTPException(
            status_code=400,
            detail="Follow-up outcome note is required before marking a referral resolved.",
        )

    old_status = ref.status
    ref.status = payload.status
    ref.version += 1
    if payload.follow_up_outcome is not None:
        ref.follow_up_outcome = payload.follow_up_outcome

    record_audit_log(
        db=db,
        actor_user_id=user.id,
        actor_role=user.role.name if user.role else "worker",
        action="REFERRAL_STATUS_UPDATED",
        entity_type="referral",
        entity_id=ref.id,
        detail={"from": old_status, "to": payload.status, "version": ref.version},
    )
    db.commit()
    return {
        "id": ref.id,
        "status": ref.status,
        "version": ref.version,
        "follow_up_outcome": ref.follow_up_outcome,
    }
