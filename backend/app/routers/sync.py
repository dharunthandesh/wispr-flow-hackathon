import uuid
from datetime import date, datetime, timedelta, timezone
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import (
    AuditLog,
    Household,
    HouseholdMember,
    IncentiveRecord,
    Observation,
    Referral,
    Reminder,
    RiskRule,
    SyncEvent,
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

router = APIRouter(prefix="/api/sync", tags=["sync"])


class HouseholdUpdateSyncItem(HouseholdUpdateIn):
    id: str
    idempotency_key: str


class MemberSyncItem(HouseholdMemberIn):
    household_id: str
    idempotency_key: str


class ReferralSyncItem(ReferralUpdateIn):
    id: str
    idempotency_key: str


class ReminderSyncItem(BaseModel):
    id: str
    idempotency_key: str


class SyncBatchIn(BaseModel):
    households: list[HouseholdCreateIn] = Field(default_factory=list)
    household_updates: list[HouseholdUpdateSyncItem] = Field(default_factory=list)
    household_members: list[MemberSyncItem] = Field(default_factory=list)
    visits: list[VisitCreateIn] = Field(default_factory=list)
    referral_updates: list[ReferralSyncItem] = Field(default_factory=list)
    reminder_completions: list[ReminderSyncItem] = Field(default_factory=list)


def _resolve_actor_worker(db: Session, user: User) -> Worker | None:
    role_name = user.role.name if user.role else "worker"
    worker = db.query(Worker).filter(Worker.user_id == user.id).first()
    if role_name == "worker" and not worker:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Worker profile not provisioned")
    return worker


@router.post("/push")
def push_sync_batch(
    payload: SyncBatchIn,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    worker = _resolve_actor_worker(db, user)
    role_name = user.role.name if user.role else "worker"
    actor_worker_id = worker.id if worker else "supervisor-ops"
    active_rules = db.query(RiskRule).filter(RiskRule.is_active == True).all()  # noqa: E712

    results = []
    household_results = []
    referral_results = []
    reminder_results = []
    member_results = []

    # 1. Offline Household Registrations
    for hh_in in payload.households:
        idem = hh_in.idempotency_key or hh_in.id or f"idem-hh-{uuid.uuid4().hex[:8]}"
        existing_hh = db.query(Household).filter(Household.idempotency_key == idem).first()
        if not existing_hh and hh_in.id:
            existing_hh = db.query(Household).filter(Household.id == hh_in.id).first()

        if existing_hh:
            household_results.append(
                {
                    "id": existing_hh.id,
                    "idempotency_key": idem,
                    "status": "synced",
                    "duplicate": True,
                    "version": existing_hh.version,
                }
            )
            continue

        assigned_id = worker.id if worker else (hh_in.assigned_worker_id or "wrk-anitha")
        hh_id = hh_in.id or f"hh-{uuid.uuid4().hex[:10]}"
        hh = Household(
            id=hh_id,
            idempotency_key=idem,
            household_code=f"HH-{uuid.uuid4().hex[:6].upper()}",
            name=hh_in.name,
            aliases_json=hh_in.aliases or [hh_in.name.lower()],
            village=hh_in.village,
            district=hh_in.district,
            assigned_worker_id=assigned_id,
            primary_category=hh_in.primary_category,
            next_visit_date=date.today().isoformat(),
            version=1,
        )
        db.add(hh)
        db.flush()
        db.add(
            HouseholdMember(
                id=f"mem-{uuid.uuid4().hex[:10]}",
                household_id=hh_id,
                full_name=hh_in.name,
                relation="primary",
                category=hh_in.primary_category,
                clinical_meta_json={},
            )
        )
        db.add(
            SyncEvent(
                id=f"sev-{uuid.uuid4().hex[:10]}",
                worker_id=assigned_id,
                entity_type="household",
                entity_id=hh.id,
                idempotency_key=idem,
                status="synced",
                detail="Household synchronized cleanly.",
            )
        )
        household_results.append(
            {
                "id": hh.id,
                "idempotency_key": idem,
                "status": "synced",
                "duplicate": False,
                "version": hh.version,
            }
        )

    # 2. Offline Household Updates (including supervisor worker reassignment)
    for hh_upd in payload.household_updates:
        hh = db.query(Household).filter(Household.id == hh_upd.id).first()
        if not hh:
            household_results.append({"id": hh_upd.id, "idempotency_key": hh_upd.idempotency_key, "status": "failed", "error": "HOUSEHOLD_NOT_FOUND"})
            continue
        if worker and hh.assigned_worker_id != worker.id:
            household_results.append({"id": hh_upd.id, "idempotency_key": hh_upd.idempotency_key, "status": "failed", "error": "FORBIDDEN"})
            continue
        if hh_upd.expected_version is not None and hh.version != hh_upd.expected_version:
            db.add(
                SyncEvent(
                    id=f"sev-{uuid.uuid4().hex[:10]}",
                    worker_id=actor_worker_id if worker else hh.assigned_worker_id,
                    entity_type="household",
                    entity_id=hh.id,
                    idempotency_key=hh_upd.idempotency_key,
                    status="conflict",
                    detail=f"Household version mismatch: expected {hh_upd.expected_version}, server {hh.version}.",
                )
            )
            household_results.append({"id": hh.id, "idempotency_key": hh_upd.idempotency_key, "status": "conflict", "server_version": hh.version})
            continue
        if hh_upd.name is not None:
            hh.name = hh_upd.name
        if hh_upd.village is not None:
            hh.village = hh_upd.village
        if hh_upd.district is not None:
            hh.district = hh_upd.district
        if hh_upd.primary_category is not None:
            hh.primary_category = hh_upd.primary_category
        if hh_upd.assigned_worker_id is not None and not worker:
            hh.assigned_worker_id = hh_upd.assigned_worker_id
        hh.version += 1
        household_results.append({"id": hh.id, "idempotency_key": hh_upd.idempotency_key, "status": "synced", "version": hh.version})

    # 3. Household Members Upsert
    for mem_in in payload.household_members:
        hh = db.query(Household).filter(Household.id == mem_in.household_id).first()
        if not hh or (worker and hh.assigned_worker_id != worker.id):
            member_results.append({"id": mem_in.id, "idempotency_key": mem_in.idempotency_key, "status": "failed"})
            continue
        existing_mem = (
            db.query(HouseholdMember).filter(HouseholdMember.id == mem_in.id).first()
            if mem_in.id
            else None
        )
        if existing_mem:
            existing_mem.full_name = mem_in.full_name
            existing_mem.relation = mem_in.relation
            existing_mem.category = mem_in.category
            existing_mem.dob = mem_in.dob
            existing_mem.age_label = mem_in.age_label
            existing_mem.clinical_meta_json = mem_in.clinical_meta
        else:
            db.add(
                HouseholdMember(
                    id=mem_in.id or f"mem-{uuid.uuid4().hex[:10]}",
                    household_id=hh.id,
                    full_name=mem_in.full_name,
                    relation=mem_in.relation,
                    category=mem_in.category,
                    dob=mem_in.dob,
                    age_label=mem_in.age_label,
                    clinical_meta_json=mem_in.clinical_meta,
                )
            )
        hh.version += 1
        member_results.append({"id": mem_in.id, "idempotency_key": mem_in.idempotency_key, "status": "synced"})

    # 4. Visits (Idempotent & Version Conflict Protected)
    for item in payload.visits:
        existing = db.query(Visit).filter(Visit.idempotency_key == item.idempotency_key).first()
        if existing:
            db.add(
                SyncEvent(
                    id=f"sev-{uuid.uuid4().hex[:10]}",
                    worker_id=existing.worker_id,
                    entity_type="visit",
                    entity_id=existing.id,
                    idempotency_key=item.idempotency_key,
                    status="synced",
                    detail="Idempotent duplicate skipped safely.",
                )
            )
            results.append(
                {
                    "id": item.id,
                    "idempotency_key": item.idempotency_key,
                    "status": "synced",
                    "duplicate": True,
                    "server_timestamp": existing.server_timestamp.isoformat(),
                }
            )
            continue

        hh = db.query(Household).filter(Household.id == item.household_id).first()
        if not hh:
            db.add(
                SyncEvent(
                    id=f"sev-{uuid.uuid4().hex[:10]}",
                    worker_id=actor_worker_id,
                    entity_type="visit",
                    entity_id=item.id,
                    idempotency_key=item.idempotency_key,
                    status="failed",
                    detail="Household not found on server.",
                )
            )
            results.append(
                {
                    "id": item.id,
                    "idempotency_key": item.idempotency_key,
                    "status": "failed",
                    "error": "HOUSEHOLD_NOT_FOUND",
                }
            )
            continue

        if worker and hh.assigned_worker_id != worker.id:
            results.append(
                {
                    "id": item.id,
                    "idempotency_key": item.idempotency_key,
                    "status": "failed",
                    "error": "FORBIDDEN_HOUSEHOLD",
                }
            )
            continue

        if item.expected_household_version is not None and hh.version != item.expected_household_version:
            db.add(
                SyncEvent(
                    id=f"sev-{uuid.uuid4().hex[:10]}",
                    worker_id=hh.assigned_worker_id,
                    entity_type="visit",
                    entity_id=item.id,
                    idempotency_key=item.idempotency_key,
                    status="conflict",
                    detail=f"Household version mismatch: expected {item.expected_household_version}, server has {hh.version}.",
                )
            )
            results.append(
                {
                    "id": item.id,
                    "idempotency_key": item.idempotency_key,
                    "status": "conflict",
                    "server_version": hh.version,
                    "error": "VERSION_CONFLICT",
                }
            )
            continue

        triggers = evaluate_server_risk(item.category, item.observation, active_rules)
        is_high_risk = len(triggers) > 0
        vdate = date.fromisoformat(item.visit_date)
        next_date = item.next_visit_date or (
            vdate + timedelta(days=1 if is_high_risk else item.follow_up_days)
        ).isoformat()
        now_utc = datetime.now(timezone.utc)
        assigned_worker = worker.id if worker else (item.worker_id or hh.assigned_worker_id)

        visit = Visit(
            id=item.id,
            idempotency_key=item.idempotency_key,
            household_id=hh.id,
            worker_id=assigned_worker,
            category=item.category,
            confirmed=True,
            confirmed_at=now_utc,
            visit_date=item.visit_date,
            follow_up_days=item.follow_up_days,
            next_visit_date=next_date,
            is_high_risk=is_high_risk,
            completeness_score=1.0,
            record_version=item.record_version,
            server_timestamp=now_utc,
            sync_status="synced",
        )
        db.add(visit)
        db.flush()

        db.add(
            Observation(
                id=f"obs-{uuid.uuid4().hex[:10]}",
                visit_id=visit.id,
                household_id=hh.id,
                pregnancy_month=item.observation.pregnancy_month,
                bp_systolic=item.observation.bp_systolic,
                bp_diastolic=item.observation.bp_diastolic,
                symptoms_json=item.observation.symptoms,
                iron_tablet=item.observation.iron_tablet,
                baby_feeding=item.observation.baby_feeding,
                tb_missed_doses=item.observation.tb_missed_doses,
                fever_days=item.observation.fever_days,
            )
        )

        hh.last_visit_date = item.visit_date
        hh.next_visit_date = next_date
        hh.version += 1

        created_ref_ids = []
        for tr in triggers:
            ref_id = f"ref-{uuid.uuid4().hex[:10]}"
            db.add(
                Referral(
                    id=ref_id,
                    household_id=hh.id,
                    visit_id=visit.id,
                    worker_id=visit.worker_id,
                    rule_id=tr["rule_id"],
                    rule_version=tr["rule_version"],
                    trigger_code=tr["code"],
                    triggering_observation=tr["observed"],
                    recommendation="PHC_SAME_DAY",
                    status="new",
                    worker_confirmed=True,
                    version=1,
                )
            )
            created_ref_ids.append(ref_id)

        eligible = item.category in ("pregnancy", "newborn", "tb")
        db.add(
            IncentiveRecord(
                id=f"inc-{uuid.uuid4().hex[:10]}",
                visit_id=visit.id,
                worker_id=visit.worker_id,
                category=item.category,
                eligible=eligible,
                status="eligible_prototype" if eligible else "not_applicable",
                rule_version="1.0.0",
            )
        )

        db.add(
            SyncEvent(
                id=f"sev-{uuid.uuid4().hex[:10]}",
                worker_id=visit.worker_id,
                entity_type="visit",
                entity_id=visit.id,
                idempotency_key=item.idempotency_key,
                status="synced",
                detail="Synchronized cleanly.",
            )
        )

        results.append(
            {
                "id": item.id,
                "idempotency_key": item.idempotency_key,
                "status": "synced",
                "duplicate": False,
                "household_version": hh.version,
                "referral_ids": created_ref_ids,
                "server_timestamp": now_utc.isoformat(),
            }
        )

    # 5. Offline Referral Status Transitions
    for ref_upd in payload.referral_updates:
        ref = db.query(Referral).filter(Referral.id == ref_upd.id).first()
        if not ref:
            referral_results.append({"id": ref_upd.id, "idempotency_key": ref_upd.idempotency_key, "status": "failed", "error": "REFERRAL_NOT_FOUND"})
            continue
        if worker and ref.worker_id != worker.id:
            referral_results.append({"id": ref_upd.id, "idempotency_key": ref_upd.idempotency_key, "status": "failed", "error": "FORBIDDEN"})
            continue
        if ref_upd.expected_version is not None and ref.version != ref_upd.expected_version:
            referral_results.append({"id": ref.id, "idempotency_key": ref_upd.idempotency_key, "status": "conflict", "server_version": ref.version})
            continue
        if ref_upd.status == "resolved" and not ref_upd.follow_up_outcome:
            referral_results.append({"id": ref.id, "idempotency_key": ref_upd.idempotency_key, "status": "failed", "error": "OUTCOME_REQUIRED"})
            continue

        prev_status = ref.status
        ref.status = ref_upd.status
        ref.version += 1
        if ref_upd.follow_up_outcome is not None:
            ref.follow_up_outcome = ref_upd.follow_up_outcome
        record_audit_log(
            db=db,
            actor_user_id=user.id,
            actor_role=role_name,
            action="REFERRAL_STATUS_UPDATED",
            entity_type="referral",
            entity_id=ref.id,
            detail={"from": prev_status, "to": ref.status, "version": ref.version},
        )
        referral_results.append({"id": ref.id, "idempotency_key": ref_upd.idempotency_key, "status": "synced", "version": ref.version})

    # 6. Offline Reminder Completions
    for rem_done in payload.reminder_completions:
        rem = db.query(Reminder).filter(Reminder.id == rem_done.id).first()
        if not rem:
            reminder_results.append({"id": rem_done.id, "idempotency_key": rem_done.idempotency_key, "status": "failed"})
            continue
        if worker and rem.worker_id != worker.id:
            reminder_results.append({"id": rem_done.id, "idempotency_key": rem_done.idempotency_key, "status": "failed", "error": "FORBIDDEN"})
            continue
        rem.status = "completed"
        rem.completed_at = rem.completed_at or datetime.now(timezone.utc)
        reminder_results.append({"id": rem.id, "idempotency_key": rem_done.idempotency_key, "status": "synced"})

    db.commit()
    return {
        "results": results,
        "household_results": household_results,
        "member_results": member_results,
        "referral_results": referral_results,
        "reminder_results": reminder_results,
    }


@router.get("/pull")
def pull_sync_state(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """
    Role-scoped state hydration endpoint for Worker, Supervisor, and Admin clients.
    """
    worker = _resolve_actor_worker(db, user)
    role_name = user.role.name if user.role else "worker"

    hh_q = db.query(Household)
    visit_q = db.query(Visit)
    rem_q = db.query(Reminder)
    ref_q = db.query(Referral)
    sev_q = db.query(SyncEvent)

    if worker:
        hh_q = hh_q.filter(Household.assigned_worker_id == worker.id)
        visit_q = visit_q.filter(Visit.worker_id == worker.id)
        rem_q = rem_q.filter(Reminder.worker_id == worker.id)
        ref_q = ref_q.filter(Referral.worker_id == worker.id)
        sev_q = sev_q.filter(SyncEvent.worker_id == worker.id)

    households = hh_q.all()
    visits = visit_q.order_by(Visit.server_timestamp.desc()).limit(200).all()
    reminders = rem_q.all()
    referrals = ref_q.order_by(Referral.detected_at.desc()).all()
    sync_events = sev_q.order_by(SyncEvent.created_at.desc()).limit(100).all()
    rules = db.query(RiskRule).all()
    workers = db.query(Worker).all()

    obs_map = {}
    if visits:
        v_ids = [v.id for v in visits]
        obs_map = {o.visit_id: o for o in db.query(Observation).filter(Observation.visit_id.in_(v_ids)).all()}

    hh_name_map = {h.id: h.name for h in households}
    wrk_name_map = {w.id: w.full_name for w in workers}

    audit_items = []
    if role_name in ("supervisor", "admin"):
        logs = db.query(AuditLog).order_by(AuditLog.created_at.desc()).limit(100).all()
        audit_items = [
            {
                "id": l.id,
                "actorId": l.actor_user_id,
                "actorRole": l.actor_role,
                "action": l.action,
                "entityType": l.entity_type,
                "entityId": l.entity_id,
                "detail": l.detail_json,
                "createdAt": l.created_at.isoformat(),
            }
            for l in logs
        ]

    return {
        "server_time": datetime.now(timezone.utc).isoformat(),
        "households": [
            {
                "id": h.id,
                "householdCode": h.household_code,
                "name": h.name,
                "aliases": h.aliases_json,
                "village": h.village,
                "district": h.district,
                "assignedWorkerId": h.assigned_worker_id,
                "assignedWorkerName": wrk_name_map.get(h.assigned_worker_id, h.assigned_worker_id),
                "category": h.primary_category,
                "last_visit_date": h.last_visit_date,
                "next_visit_date": h.next_visit_date,
                "version": h.version,
                "syncStatus": "synced",
                "members": [
                    {
                        "id": m.id,
                        "fullName": m.full_name,
                        "relation": m.relation,
                        "category": m.category,
                        "dob": m.dob,
                        "ageLabel": m.age_label,
                        "clinicalMeta": m.clinical_meta_json,
                    }
                    for m in h.members
                ],
            }
            for h in households
        ],
        "workers": [
            {
                "id": w.id,
                "workerCode": w.worker_code,
                "fullName": w.full_name,
                "village": w.village,
                "district": w.district,
                "preferredLanguage": w.preferred_language,
                "status": w.status,
            }
            for w in workers
        ],
        "visits": [
            {
                "id": v.id,
                "idempotencyKey": v.idempotency_key,
                "householdId": v.household_id,
                "workerId": v.worker_id,
                "patient": hh_name_map.get(v.household_id, v.household_id),
                "category": v.category,
                "confirmed": v.confirmed,
                "visitDate": v.visit_date,
                "follow_up_days": v.follow_up_days,
                "next_visit_date": v.next_visit_date,
                "isHighRisk": v.is_high_risk,
                "completenessScore": v.completeness_score,
                "recordVersion": v.record_version,
                "serverTimestamp": v.server_timestamp.isoformat() if v.server_timestamp else None,
                "createdAt": v.local_timestamp.isoformat() if v.local_timestamp else v.visit_date,
                "syncStatus": v.sync_status,
                "bp_systolic": obs_map[v.id].bp_systolic if v.id in obs_map else None,
                "bp_diastolic": obs_map[v.id].bp_diastolic if v.id in obs_map else None,
                "pregnancy_month": obs_map[v.id].pregnancy_month if v.id in obs_map else None,
                "symptoms": obs_map[v.id].symptoms_json if v.id in obs_map else [],
                "iron_tablet": obs_map[v.id].iron_tablet if v.id in obs_map else None,
                "baby_feeding": obs_map[v.id].baby_feeding if v.id in obs_map else None,
                "tb_missed_doses": obs_map[v.id].tb_missed_doses if v.id in obs_map else None,
                "fever_days": obs_map[v.id].fever_days if v.id in obs_map else None,
            }
            for v in visits
        ],
        "reminders": [
            {
                "id": r.id,
                "householdId": r.household_id,
                "householdName": hh_name_map.get(r.household_id, r.household_id),
                "workerId": r.worker_id,
                "category": r.category,
                "dueDate": r.due_date,
                "status": r.status,
                "reason": r.reason_json,
                "completedAt": r.completed_at.isoformat() if r.completed_at else None,
            }
            for r in reminders
        ],
        "referrals": [
            {
                "id": r.id,
                "householdId": r.household_id,
                "patient": hh_name_map.get(r.household_id, r.household_id),
                "visitId": r.visit_id,
                "workerId": r.worker_id,
                "ruleId": r.rule_id,
                "ruleVersion": r.rule_version,
                "triggerCode": r.trigger_code,
                "triggeringObservation": r.triggering_observation,
                "recommendation": r.recommendation,
                "status": r.status,
                "workerConfirmed": r.worker_confirmed,
                "followUpOutcome": r.follow_up_outcome or "",
                "version": r.version,
                "detectedAt": r.detected_at.isoformat(),
                "updatedAt": r.updated_at.isoformat(),
            }
            for r in referrals
        ],
        "riskRules": [
            {
                "id": rr.id,
                "code": rr.code,
                "version": rr.version,
                "category": rr.category,
                "thresholds": {
                    "systolicMax": (rr.threshold_json or {}).get("systolic_max"),
                    "diastolicMax": (rr.threshold_json or {}).get("diastolic_max"),
                    "feverDaysMax": (rr.threshold_json or {}).get("fever_days_max"),
                    "consecutiveMissedMax": (rr.threshold_json or {}).get("consecutive_missed_max"),
                    **(rr.threshold_json or {}),
                },
                "description": rr.description,
                "isActive": rr.is_active,
                "updatedAt": rr.updated_at.isoformat(),
            }
            for rr in rules
        ],
        "syncEvents": [
            {
                "id": e.id,
                "workerId": e.worker_id,
                "entityType": e.entity_type,
                "entityId": e.entity_id,
                "idempotencyKey": e.idempotency_key,
                "status": e.status,
                "detail": e.detail,
                "createdAt": e.created_at.isoformat(),
            }
            for e in sync_events
        ],
        "auditLogs": audit_items,
    }


@router.get("/history")
def sync_history(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    q = db.query(SyncEvent)
    worker = _resolve_actor_worker(db, user)
    if worker:
        q = q.filter(SyncEvent.worker_id == worker.id)
    events = q.order_by(SyncEvent.created_at.desc()).limit(100).all()
    return [
        {
            "id": e.id,
            "worker_id": e.worker_id,
            "entity_type": e.entity_type,
            "entity_id": e.entity_id,
            "idempotency_key": e.idempotency_key,
            "status": e.status,
            "detail": e.detail,
            "created_at": e.created_at.isoformat(),
        }
        for e in events
    ]
