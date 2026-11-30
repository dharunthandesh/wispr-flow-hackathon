from datetime import datetime, timezone
from sqlalchemy import (
    Boolean,
    Column,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    JSON,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import relationship
from .database import Base


def utcnow():
    return datetime.now(timezone.utc)


class Role(Base):
    __tablename__ = "roles"

    id = Column(String(64), primary_key=True)
    name = Column(String(32), unique=True, nullable=False, index=True)  # worker, supervisor, admin
    permissions_json = Column(JSON, nullable=False, default=list)


class User(Base):
    __tablename__ = "users"

    id = Column(String(64), primary_key=True)
    username = Column(String(64), unique=True, nullable=False, index=True)
    full_name = Column(String(120), nullable=False)
    password_hash = Column(String(256), nullable=False)
    role_id = Column(String(64), ForeignKey("roles.id"), nullable=False, index=True)
    district = Column(String(80), nullable=False, default="Tamil Nadu")
    is_active = Column(Boolean, nullable=False, default=True)
    created_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)

    role = relationship("Role")


class Worker(Base):
    __tablename__ = "workers"

    id = Column(String(64), primary_key=True)
    user_id = Column(String(64), ForeignKey("users.id"), unique=True, nullable=False, index=True)
    worker_code = Column(String(32), unique=True, nullable=False)
    full_name = Column(String(120), nullable=False)
    village = Column(String(100), nullable=False)
    district = Column(String(100), nullable=False, index=True)
    preferred_language = Column(String(8), nullable=False, default="ta")
    status = Column(String(32), nullable=False, default="active")
    created_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)


class Household(Base):
    __tablename__ = "households"

    id = Column(String(64), primary_key=True)
    idempotency_key = Column(String(128), unique=True, nullable=True, index=True)
    household_code = Column(String(32), unique=True, nullable=False, index=True)
    name = Column(String(120), nullable=False, index=True)
    aliases_json = Column(JSON, nullable=False, default=list)
    village = Column(String(100), nullable=False, index=True)
    district = Column(String(100), nullable=False, index=True)
    assigned_worker_id = Column(String(64), ForeignKey("workers.id"), nullable=False, index=True)
    primary_category = Column(String(32), nullable=False, index=True)
    last_visit_date = Column(String(16), nullable=True)
    next_visit_date = Column(String(16), nullable=True, index=True)
    version = Column(Integer, nullable=False, default=1)
    updated_at = Column(DateTime(timezone=True), nullable=False, default=utcnow, onupdate=utcnow)

    members = relationship("HouseholdMember", back_populates="household", cascade="all, delete-orphan")


class HouseholdMember(Base):
    __tablename__ = "household_members"

    id = Column(String(64), primary_key=True)
    household_id = Column(String(64), ForeignKey("households.id", ondelete="CASCADE"), nullable=False, index=True)
    full_name = Column(String(120), nullable=False)
    relation = Column(String(64), nullable=False, default="primary")
    category = Column(String(32), nullable=False)
    dob = Column(String(16), nullable=True)
    age_label = Column(String(32), nullable=True)
    clinical_meta_json = Column(JSON, nullable=False, default=dict)

    household = relationship("Household", back_populates="members")


class Visit(Base):
    __tablename__ = "visits"
    __table_args__ = (
        UniqueConstraint("idempotency_key", name="uq_visits_idempotency"),
    )

    id = Column(String(64), primary_key=True)
    idempotency_key = Column(String(128), nullable=False, index=True)
    household_id = Column(String(64), ForeignKey("households.id"), nullable=False, index=True)
    worker_id = Column(String(64), ForeignKey("workers.id"), nullable=False, index=True)
    category = Column(String(32), nullable=False, index=True)
    confirmed = Column(Boolean, nullable=False, default=False)
    confirmed_at = Column(DateTime(timezone=True), nullable=True)
    visit_date = Column(String(16), nullable=False, index=True)
    follow_up_days = Column(Integer, nullable=False, default=7)
    next_visit_date = Column(String(16), nullable=True)
    is_high_risk = Column(Boolean, nullable=False, default=False, index=True)
    completeness_score = Column(Float, nullable=False, default=1.0)
    record_version = Column(Integer, nullable=False, default=1)
    local_timestamp = Column(DateTime(timezone=True), nullable=False, default=utcnow)
    server_timestamp = Column(DateTime(timezone=True), nullable=False, default=utcnow)
    sync_status = Column(String(32), nullable=False, default="synced", index=True)


class Observation(Base):
    __tablename__ = "observations"

    id = Column(String(64), primary_key=True)
    visit_id = Column(String(64), ForeignKey("visits.id", ondelete="CASCADE"), nullable=False, index=True)
    household_id = Column(String(64), ForeignKey("households.id"), nullable=False, index=True)
    pregnancy_month = Column(Integer, nullable=True)
    bp_systolic = Column(Integer, nullable=True)
    bp_diastolic = Column(Integer, nullable=True)
    symptoms_json = Column(JSON, nullable=False, default=list)
    iron_tablet = Column(String(24), nullable=True)
    baby_feeding = Column(String(24), nullable=True)
    tb_missed_doses = Column(Integer, nullable=True)
    fever_days = Column(Integer, nullable=True)
    notes = Column(Text, nullable=True)
    recorded_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)


class Reminder(Base):
    __tablename__ = "reminders"

    id = Column(String(64), primary_key=True)
    household_id = Column(String(64), ForeignKey("households.id"), nullable=False, index=True)
    worker_id = Column(String(64), ForeignKey("workers.id"), nullable=False, index=True)
    category = Column(String(32), nullable=False)
    due_date = Column(String(16), nullable=False, index=True)
    status = Column(String(24), nullable=False, default="pending", index=True)
    reason_json = Column(JSON, nullable=False, default=dict)
    completed_at = Column(DateTime(timezone=True), nullable=True)


class Referral(Base):
    __tablename__ = "referrals"

    id = Column(String(64), primary_key=True)
    household_id = Column(String(64), ForeignKey("households.id"), nullable=False, index=True)
    visit_id = Column(String(64), ForeignKey("visits.id"), nullable=False, index=True)
    worker_id = Column(String(64), ForeignKey("workers.id"), nullable=False, index=True)
    rule_id = Column(String(64), nullable=False)
    rule_version = Column(String(16), nullable=False, default="1.0.0")
    trigger_code = Column(String(64), nullable=False, index=True)
    triggering_observation = Column(String(256), nullable=False)
    recommendation = Column(String(128), nullable=False, default="PHC_SAME_DAY")
    status = Column(String(32), nullable=False, default="new", index=True)
    worker_confirmed = Column(Boolean, nullable=False, default=True)
    follow_up_outcome = Column(Text, nullable=True)
    version = Column(Integer, nullable=False, default=1)
    detected_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)
    updated_at = Column(DateTime(timezone=True), nullable=False, default=utcnow, onupdate=utcnow)


class RiskRule(Base):
    __tablename__ = "risk_rules"

    id = Column(String(64), primary_key=True)
    code = Column(String(64), nullable=False, index=True)
    version = Column(String(16), nullable=False, default="1.0.0")
    category = Column(String(32), nullable=False)
    threshold_json = Column(JSON, nullable=False, default=dict)
    description = Column(String(256), nullable=False)
    is_active = Column(Boolean, nullable=False, default=True)
    updated_by = Column(String(64), nullable=True)
    updated_at = Column(DateTime(timezone=True), nullable=False, default=utcnow, onupdate=utcnow)


class SyncEvent(Base):
    __tablename__ = "sync_events"

    id = Column(String(64), primary_key=True)
    worker_id = Column(String(64), ForeignKey("workers.id"), nullable=False, index=True)
    entity_type = Column(String(32), nullable=False)
    entity_id = Column(String(64), nullable=False, index=True)
    idempotency_key = Column(String(128), nullable=False, index=True)
    status = Column(String(32), nullable=False, index=True)
    detail = Column(String(256), nullable=True)
    created_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)


class AuditLog(Base):
    __tablename__ = "audit_logs"

    id = Column(String(64), primary_key=True)
    actor_user_id = Column(String(64), nullable=False, index=True)
    actor_role = Column(String(32), nullable=False, index=True)
    action = Column(String(64), nullable=False, index=True)
    entity_type = Column(String(32), nullable=False)
    entity_id = Column(String(64), nullable=False)
    detail_json = Column(JSON, nullable=False, default=dict)
    created_at = Column(DateTime(timezone=True), nullable=False, default=utcnow, index=True)


class IncentiveRecord(Base):
    __tablename__ = "incentive_records"

    id = Column(String(64), primary_key=True)
    visit_id = Column(String(64), ForeignKey("visits.id"), unique=True, nullable=False, index=True)
    worker_id = Column(String(64), ForeignKey("workers.id"), nullable=False, index=True)
    category = Column(String(32), nullable=False)
    eligible = Column(Boolean, nullable=False, default=False)
    status = Column(String(32), nullable=False, default="pending_review")
    rule_version = Column(String(16), nullable=False, default="1.0.0")
    evaluated_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)
