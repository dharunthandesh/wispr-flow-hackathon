from datetime import date, timedelta
from sqlalchemy.orm import Session

from .config import get_settings
from .models import (
    Household,
    HouseholdMember,
    Reminder,
    RiskRule,
    Role,
    User,
    Worker,
)
from .security import hash_password


def seed_database(db: Session) -> None:
    if db.query(Role).count() > 0:
        return

    settings = get_settings()

    roles = [
        Role(
            id="role-worker",
            name="worker",
            permissions_json=[
                "worker:overview",
                "worker:voice",
                "worker:households",
                "worker:visits",
                "worker:followups",
                "worker:referrals",
                "worker:reports",
                "worker:sync",
            ],
        ),
        Role(
            id="role-supervisor",
            name="supervisor",
            permissions_json=[
                "supervisor:overview",
                "supervisor:workers",
                "supervisor:households",
                "supervisor:referrals",
                "supervisor:followups",
                "supervisor:reports",
                "supervisor:data_quality",
                "supervisor:audit",
            ],
        ),
        Role(
            id="role-admin",
            name="admin",
            permissions_json=[
                "supervisor:overview",
                "supervisor:workers",
                "supervisor:households",
                "supervisor:referrals",
                "supervisor:followups",
                "supervisor:reports",
                "supervisor:data_quality",
                "supervisor:audit",
                "admin:users",
                "admin:roles",
                "admin:languages",
                "admin:risk_rules",
                "admin:programme",
                "admin:system_health",
                "admin:sync_monitoring",
            ],
        ),
    ]
    db.add_all(roles)
    db.flush()

    risk_rules = [
        RiskRule(
            id="rule-preg-bp",
            code="PREGNANCY_HIGH_BP",
            version="1.0.0",
            category="pregnancy",
            threshold_json={"systolic_max": 140, "diastolic_max": 90},
            description="Pregnancy systolic BP >= 140 OR diastolic BP >= 90 triggers same-day PHC referral.",
            is_active=True,
        ),
        RiskRule(
            id="rule-preg-bleed",
            code="PREGNANCY_BLEEDING",
            version="1.0.0",
            category="pregnancy",
            threshold_json={"symptom": "bleeding"},
            description="Reported vaginal bleeding during pregnancy triggers immediate PHC referral.",
            is_active=True,
        ),
        RiskRule(
            id="rule-preg-fits",
            code="PREGNANCY_FITS",
            version="1.0.0",
            category="pregnancy",
            threshold_json={"symptom": "fits"},
            description="Reported fits or seizures during pregnancy triggers immediate PHC referral.",
            is_active=True,
        ),
        RiskRule(
            id="rule-newborn-feed",
            code="NEWBORN_NOT_FEEDING",
            version="1.0.0",
            category="newborn",
            threshold_json={"baby_feeding": "not_feeding"},
            description="Newborn not feeding triggers immediate PHC referral.",
            is_active=True,
        ),
        RiskRule(
            id="rule-fever",
            code="GENERAL_PROLONGED_FEVER",
            version="1.0.0",
            category="general",
            threshold_json={"fever_days_max": 3},
            description="Fever lasting more than 3 days triggers PHC referral.",
            is_active=True,
        ),
        RiskRule(
            id="rule-tb",
            code="TB_MISSED_DOSES",
            version="1.0.0",
            category="tb",
            threshold_json={"consecutive_missed_max": 2},
            description="Two or more consecutive missed TB doses trigger PHC referral.",
            is_active=True,
        ),
    ]
    db.add_all(risk_rules)

    # Never seed default demo accounts or demo patients in production
    if settings.app_env == "production":
        db.commit()
        return

    users = [
        User(
            id="user-worker-anitha",
            username="asha_anitha",
            full_name="Anitha Devi",
            password_hash=hash_password(settings.demo_worker_password),
            role_id="role-worker",
            district="Madurai Block",
        ),
        User(
            id="user-worker-priya",
            username="asha_priya",
            full_name="Priya Kumari",
            password_hash=hash_password(settings.demo_worker_password),
            role_id="role-worker",
            district="Patna Rural",
        ),
        User(
            id="user-supervisor-meera",
            username="supervisor_kalyani",
            full_name="Dr. Kalyani Sundaram",
            password_hash=hash_password(settings.demo_supervisor_password),
            role_id="role-supervisor",
            district="Madurai Block",
        ),
        User(
            id="user-admin-karthik",
            username="admin_karthik",
            full_name="Karthik Subramanian",
            password_hash=hash_password(settings.demo_admin_password),
            role_id="role-admin",
            district="State HQ",
        ),
    ]
    db.add_all(users)
    db.flush()

    workers = [
        Worker(
            id="wrk-anitha",
            user_id="user-worker-anitha",
            worker_code="TN-ASHA-101",
            full_name="Anitha Devi",
            village="Sundarpatti",
            district="Madurai Block",
            preferred_language="ta",
            status="active",
        ),
        Worker(
            id="wrk-priya",
            user_id="user-worker-priya",
            worker_code="BR-ASHA-204",
            full_name="Priya Kumari",
            village="Rampur",
            district="Patna Rural",
            preferred_language="hi",
            status="active",
        ),
    ]
    db.add_all(workers)
    db.flush()

    today = date.today()
    day_str = lambda offset: (today + timedelta(days=offset)).isoformat()

    households = [
        Household(
            id="hh-lakshmi",
            household_code="HH-TN-001",
            name="Lakshmi",
            aliases_json=["lakshmi", "laxmi", "லக்ஷ்மி", "லட்சுமி", "लक्ष्मी"],
            village="Sundarpatti",
            district="Madurai Block",
            assigned_worker_id="wrk-anitha",
            primary_category="pregnancy",
            last_visit_date=day_str(-7),
            next_visit_date=day_str(0),
            version=1,
        ),
        Household(
            id="hh-meena",
            household_code="HH-TN-002",
            name="Meena",
            aliases_json=["meena", "mina", "மீனா", "मीना"],
            village="Sundarpatti",
            district="Madurai Block",
            assigned_worker_id="wrk-anitha",
            primary_category="newborn",
            last_visit_date=day_str(-5),
            next_visit_date=day_str(0),
            version=1,
        ),
        Household(
            id="hh-raju",
            household_code="HH-TN-003",
            name="Raju",
            aliases_json=["raju", "raj", "ராஜு", "राजू"],
            village="Melur East",
            district="Madurai Block",
            assigned_worker_id="wrk-anitha",
            primary_category="tb",
            last_visit_date=day_str(-3),
            next_visit_date=day_str(0),
            version=1,
        ),
        Household(
            id="hh-kavitha",
            household_code="HH-TN-004",
            name="Kavitha",
            aliases_json=["kavitha", "kavita", "கவிதா", "कविता"],
            village="Sundarpatti",
            district="Madurai Block",
            assigned_worker_id="wrk-anitha",
            primary_category="pregnancy",
            last_visit_date=day_str(-11),
            next_visit_date=day_str(3),
            version=1,
        ),
        Household(
            id="hh-selvi",
            household_code="HH-TN-005",
            name="Selvi",
            aliases_json=["selvi", "chelvi", "செல்வி", "सेल्वी"],
            village="Melur East",
            district="Madurai Block",
            assigned_worker_id="wrk-anitha",
            primary_category="general",
            last_visit_date=day_str(-7),
            next_visit_date=day_str(1),
            version=1,
        ),
    ]
    db.add_all(households)
    db.flush()

    members = [
        HouseholdMember(
            id="mem-lakshmi",
            household_id="hh-lakshmi",
            full_name="Lakshmi",
            relation="mother",
            category="pregnancy",
            age_label="26 yrs",
            clinical_meta_json={"pregnancy_month": 8, "last_bp": "150/100", "iron_tablet": "not_taken"},
        ),
        HouseholdMember(
            id="mem-meena-baby",
            household_id="hh-meena",
            full_name="Meena (Baby)",
            relation="newborn",
            category="newborn",
            dob=day_str(-12),
            age_label="12 days",
            clinical_meta_json={"baby_feeding": "normal"},
        ),
        HouseholdMember(
            id="mem-raju",
            household_id="hh-raju",
            full_name="Raju",
            relation="primary",
            category="tb",
            age_label="42 yrs",
            clinical_meta_json={"treatment": "ongoing", "tb_missed_doses": 2},
        ),
        HouseholdMember(
            id="mem-kavitha",
            household_id="hh-kavitha",
            full_name="Kavitha",
            relation="mother",
            category="pregnancy",
            age_label="24 yrs",
            clinical_meta_json={"pregnancy_month": 5, "last_bp": "120/80", "iron_tablet": "taken"},
        ),
        HouseholdMember(
            id="mem-selvi",
            household_id="hh-selvi",
            full_name="Selvi",
            relation="primary",
            category="general",
            age_label="49 yrs",
            clinical_meta_json={"condition": "Diabetes follow-up"},
        ),
    ]
    db.add_all(members)

    reminders = [
        Reminder(
            id="rem-meena",
            household_id="hh-meena",
            worker_id="wrk-anitha",
            category="newborn",
            due_date=day_str(0),
            status="pending",
            reason_json={"ta": "பச்சிளம் குழந்தை பின்தொடர்தல் நிலுவை", "hi": "नवजात शिशु फॉलो-अप बाकी"},
        ),
        Reminder(
            id="rem-raju",
            household_id="hh-raju",
            worker_id="wrk-anitha",
            category="tb",
            due_date=day_str(0),
            status="pending",
            reason_json={"ta": "TB மாத்திரை பின்தொடர்தல்", "hi": "TB दवा फॉलो-अप"},
        ),
        Reminder(
            id="rem-lakshmi",
            household_id="hh-lakshmi",
            worker_id="wrk-anitha",
            category="pregnancy",
            due_date=day_str(0),
            status="pending",
            reason_json={"ta": "கர்ப்பிணி பரிசோதனை", "hi": "गर्भावस्था जांच"},
        ),
        Reminder(
            id="rem-selvi",
            household_id="hh-selvi",
            worker_id="wrk-anitha",
            category="general",
            due_date=day_str(1),
            status="pending",
            reason_json={"ta": "சர்க்கரை நோய் பின்தொடர்தல்", "hi": "शुगर फॉलो-अप"},
        ),
        Reminder(
            id="rem-kavitha",
            household_id="hh-kavitha",
            worker_id="wrk-anitha",
            category="pregnancy",
            due_date=day_str(3),
            status="pending",
            reason_json={"ta": "5 மாத கர்ப்பிணி பின்தொடர்தல்", "hi": "5 माह गर्भवती फॉलो-अप"},
        ),
    ]
    db.add_all(reminders)
    db.commit()
