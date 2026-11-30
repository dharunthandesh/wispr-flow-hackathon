from typing import Any, Literal
from pydantic import BaseModel, Field, model_validator


class LoginRequest(BaseModel):
    username: str = Field(min_length=2, max_length=64)
    password: str = Field(min_length=4, max_length=128)


class ObservationIn(BaseModel):
    pregnancy_month: int | None = Field(default=None, ge=1, le=10)
    bp_systolic: int | None = Field(default=None, ge=60, le=250)
    bp_diastolic: int | None = Field(default=None, ge=30, le=150)
    symptoms: list[str] = Field(default_factory=list)
    iron_tablet: Literal["taken", "not_taken"] | None = None
    baby_feeding: Literal["normal", "not_feeding"] | None = None
    tb_missed_doses: int | None = Field(default=None, ge=0, le=60)
    fever_days: int | None = Field(default=None, ge=0, le=60)
    notes: str | None = Field(default=None, max_length=500)

    @model_validator(mode="after")
    def validate_bp_pair(self):
        if (self.bp_systolic is None) != (self.bp_diastolic is None):
            raise ValueError("Both systolic and diastolic BP are required together.")
        if self.bp_systolic is not None and self.bp_diastolic is not None:
            if self.bp_systolic <= self.bp_diastolic:
                raise ValueError("Systolic BP must be greater than diastolic BP.")
        return self


class VisitCreateIn(BaseModel):
    id: str = Field(min_length=4, max_length=64)
    idempotency_key: str = Field(min_length=8, max_length=128)
    household_id: str = Field(min_length=2, max_length=64)
    worker_id: str | None = None
    category: Literal["pregnancy", "newborn", "tb", "general"]
    confirmed: bool
    visit_date: str = Field(pattern=r"^\d{4}-\d{2}-\d{2}$")
    follow_up_days: int = Field(default=7, ge=1, le=90)
    next_visit_date: str | None = None
    record_version: int = Field(default=1, ge=1)
    expected_household_version: int | None = None
    local_timestamp: str | None = None
    observation: ObservationIn

    @model_validator(mode="after")
    def must_be_confirmed(self):
        if not self.confirmed:
            raise ValueError("Unconfirmed medical visits cannot be persisted.")
        return self


class HouseholdCreateIn(BaseModel):
    id: str | None = Field(default=None, max_length=64)
    idempotency_key: str | None = Field(default=None, max_length=128)
    name: str = Field(min_length=2, max_length=120)
    village: str = Field(min_length=2, max_length=100)
    district: str = Field(min_length=2, max_length=100)
    primary_category: Literal["pregnancy", "newborn", "tb", "general"]
    assigned_worker_id: str | None = Field(default=None, max_length=64)
    aliases: list[str] = Field(default_factory=list)


class HouseholdUpdateIn(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=120)
    village: str | None = Field(default=None, min_length=2, max_length=100)
    district: str | None = Field(default=None, min_length=2, max_length=100)
    primary_category: Literal["pregnancy", "newborn", "tb", "general"] | None = None
    assigned_worker_id: str | None = Field(default=None, max_length=64)
    expected_version: int | None = Field(default=None, ge=1)


class HouseholdMemberIn(BaseModel):
    id: str | None = Field(default=None, max_length=64)
    full_name: str = Field(min_length=2, max_length=120)
    relation: str = Field(default="member", min_length=2, max_length=64)
    category: Literal["pregnancy", "newborn", "tb", "general"]
    dob: str | None = Field(default=None, max_length=16)
    age_label: str | None = Field(default=None, max_length=32)
    clinical_meta: dict[str, Any] = Field(default_factory=dict)


class ReferralUpdateIn(BaseModel):
    status: Literal["new", "acknowledged", "referred", "follow_up_pending", "resolved"]
    follow_up_outcome: str | None = Field(default=None, max_length=500)
    expected_version: int | None = Field(default=None, ge=1)


class RiskRuleUpdateIn(BaseModel):
    threshold_json: dict[str, Any]
    description: str | None = Field(default=None, max_length=256)
    is_active: bool = True


class UserCreateIn(BaseModel):
    username: str = Field(min_length=3, max_length=64)
    full_name: str = Field(min_length=2, max_length=120)
    password: str = Field(min_length=8, max_length=128)
    role_name: Literal["worker", "supervisor", "admin"]
    district: str = Field(min_length=2, max_length=80)
    village: str | None = "Sundarpatti"
