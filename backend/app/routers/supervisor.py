import csv
import io
from fastapi import APIRouter, Depends, Response
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import (
    AuditLog,
    Household,
    IncentiveRecord,
    Observation,
    Referral,
    Reminder,
    SyncEvent,
    User,
    Visit,
    Worker,
)
from ..security import require_roles

router = APIRouter(prefix="/api", tags=["supervisor"])


@router.get("/supervisor/overview")
def supervisor_overview(
    _user: User = Depends(require_roles("supervisor", "admin")),
    db: Session = Depends(get_db),
):
    active_workers = db.query(Worker).filter(Worker.status == "active").count()
    total_households = db.query(Household).count()
    visits_completed = db.query(Visit).filter(Visit.confirmed == True).count()  # noqa: E712
    pending_followups = db.query(Reminder).filter(Reminder.status == "pending").count()
    high_risk_referrals = db.query(Referral).count()
    unresolved_referrals = db.query(Referral).filter(Referral.status != "resolved").count()

    return {
        "active_workers": active_workers,
        "total_households": total_households,
        "visits_completed": visits_completed,
        "pending_followups": pending_followups,
        "high_risk_referrals": high_risk_referrals,
        "unresolved_referrals": unresolved_referrals,
    }


@router.get("/supervisor/workers")
def supervisor_workers(
    _user: User = Depends(require_roles("supervisor", "admin")),
    db: Session = Depends(get_db),
):
    workers = db.query(Worker).all()
    out = []
    for w in workers:
        w_visits = db.query(Visit).filter(Visit.worker_id == w.id).all()
        w_rems = db.query(Reminder).filter(Reminder.worker_id == w.id).all()
        completed_rems = sum(1 for r in w_rems if r.status == "completed")
        pending_rems = sum(1 for r in w_rems if r.status == "pending")
        avg_completeness = (
            round(sum(v.completeness_score for v in w_visits) / len(w_visits) * 100, 1)
            if w_visits
            else 100.0
        )
        completion_rate = (
            round(completed_rems / len(w_rems) * 100, 1) if w_rems else 100.0
        )
        out.append(
            {
                "id": w.id,
                "worker_code": w.worker_code,
                "full_name": w.full_name,
                "village": w.village,
                "district": w.district,
                "preferred_language": w.preferred_language,
                "status": w.status,
                "visits_count": len(w_visits),
                "pending_followups": pending_rems,
                "completion_rate_pct": completion_rate,
                "record_completeness_pct": avg_completeness,
            }
        )
    return out


@router.get("/supervisor/data-quality")
def data_quality(
    _user: User = Depends(require_roles("supervisor", "admin")),
    db: Session = Depends(get_db),
):
    unconfirmed = db.query(Visit).filter(Visit.confirmed == False).count()  # noqa: E712
    failed_syncs = db.query(SyncEvent).filter(SyncEvent.status == "failed").count()
    conflicts = db.query(SyncEvent).filter(SyncEvent.status == "conflict").count()

    observations = db.query(Observation).all()
    missing_bp_preg = 0
    for obs in observations:
        v = db.query(Visit).filter(Visit.id == obs.visit_id).first()
        if v and v.category == "pregnancy" and (obs.bp_systolic is None or obs.bp_diastolic is None):
            missing_bp_preg += 1

    return {
        "unconfirmed_entries": unconfirmed,
        "failed_sync_events": failed_syncs,
        "conflict_events": conflicts,
        "missing_required_fields": missing_bp_preg,
        "duplicate_attempts_blocked": db.query(SyncEvent)
        .filter(SyncEvent.detail.ilike("%duplicate%"))
        .count(),
    }


@router.get("/supervisor/audit-logs")
def audit_logs(
    limit: int = 100,
    _user: User = Depends(require_roles("supervisor", "admin")),
    db: Session = Depends(get_db),
):
    logs = db.query(AuditLog).order_by(AuditLog.created_at.desc()).limit(limit).all()
    return [
        {
            "id": l.id,
            "actor_user_id": l.actor_user_id,
            "actor_role": l.actor_role,
            "action": l.action,
            "entity_type": l.entity_type,
            "entity_id": l.entity_id,
            "detail": l.detail_json,
            "created_at": l.created_at.isoformat(),
        }
        for l in logs
    ]


@router.get("/reports/summary")
def report_summary(
    start_date: str | None = None,
    end_date: str | None = None,
    user: User = Depends(require_roles("worker", "supervisor", "admin")),
    db: Session = Depends(get_db),
):
    q = db.query(Visit).filter(Visit.confirmed == True)  # noqa: E712
    ref_q = db.query(Referral)
    rem_q = db.query(Reminder).filter(Reminder.status == "pending")
    inc_q = db.query(IncentiveRecord)

    if user.role and user.role.name == "worker":
        worker = db.query(Worker).filter(Worker.user_id == user.id).first()
        if not worker:
            from fastapi import HTTPException
            raise HTTPException(status_code=403, detail="Worker profile not provisioned")
        q = q.filter(Visit.worker_id == worker.id)
        ref_q = ref_q.filter(Referral.worker_id == worker.id)
        rem_q = rem_q.filter(Reminder.worker_id == worker.id)
        inc_q = inc_q.filter(IncentiveRecord.worker_id == worker.id)

    if start_date:
        q = q.filter(Visit.visit_date >= start_date)
    if end_date:
        q = q.filter(Visit.visit_date <= end_date)

    visits = q.all()
    referrals = ref_q.all()
    reminders = rem_q.all()
    incentives = inc_q.all()

    return {
        "total_visits": len(visits),
        "pregnancy_visits": sum(1 for v in visits if v.category == "pregnancy"),
        "newborn_visits": sum(1 for v in visits if v.category == "newborn"),
        "tb_followups": sum(1 for v in visits if v.category == "tb"),
        "general_visits": sum(1 for v in visits if v.category == "general"),
        "high_risk_referrals": len(referrals),
        "completed_referrals": sum(1 for r in referrals if r.status == "resolved"),
        "pending_followups": len(reminders),
        "avg_completeness_pct": round(
            sum(v.completeness_score for v in visits) / len(visits) * 100, 1
        )
        if visits
        else 100.0,
        "incentive_eligible_count": sum(1 for i in incentives if i.eligible),
    }


@router.get("/reports/export.csv")
def export_csv(
    start_date: str | None = None,
    end_date: str | None = None,
    user: User = Depends(require_roles("worker", "supervisor", "admin")),
    db: Session = Depends(get_db),
):
    q = db.query(Visit).filter(Visit.confirmed == True)  # noqa: E712
    if user.role and user.role.name == "worker":
        worker = db.query(Worker).filter(Worker.user_id == user.id).first()
        if worker:
            q = q.filter(Visit.worker_id == worker.id)
    if start_date:
        q = q.filter(Visit.visit_date >= start_date)
    if end_date:
        q = q.filter(Visit.visit_date <= end_date)

    visits = q.order_by(Visit.visit_date.desc()).all()

    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(
        [
            "Visit ID",
            "Visit Date",
            "Household ID",
            "Worker ID",
            "Category",
            "Confirmed",
            "High Risk",
            "Next Visit Date",
            "Sync Status",
        ]
    )
    for v in visits:
        writer.writerow(
            [
                v.id,
                v.visit_date,
                v.household_id,
                v.worker_id,
                v.category,
                v.confirmed,
                v.is_high_risk,
                v.next_visit_date,
                v.sync_status,
            ]
        )

    return Response(
        content=buf.getvalue(),
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=asha-udhavi-report.csv"},
    )
