from .models import RiskRule
from .schemas import ObservationIn


def evaluate_server_risk(
    category: str,
    observation: ObservationIn,
    active_rules: list[RiskRule],
) -> list[dict]:
    """
    Server-side deterministic clinical safety evaluation against versioned RiskRules.
    Never diagnoses or prescribes; enforces safety rules regardless of client claims.
    """
    rules_by_code = {r.code: r for r in active_rules if r.is_active}
    triggers: list[dict] = []
    symptoms = set(observation.symptoms or [])

    if category == "pregnancy":
        bp_rule = rules_by_code.get("PREGNANCY_HIGH_BP")
        sys_max = (bp_rule.threshold_json or {}).get("systolic_max", 140) if bp_rule else 140
        dia_max = (bp_rule.threshold_json or {}).get("diastolic_max", 90) if bp_rule else 90
        if (
            observation.bp_systolic is not None
            and observation.bp_diastolic is not None
            and (observation.bp_systolic >= sys_max or observation.bp_diastolic >= dia_max)
        ):
            triggers.append(
                {
                    "rule_id": bp_rule.id if bp_rule else "rule-preg-bp",
                    "rule_version": bp_rule.version if bp_rule else "1.0.0",
                    "code": "PREGNANCY_HIGH_BP",
                    "observed": f"{observation.bp_systolic}/{observation.bp_diastolic}",
                }
            )

        if "bleeding" in symptoms:
            r = rules_by_code.get("PREGNANCY_BLEEDING")
            triggers.append(
                {
                    "rule_id": r.id if r else "rule-preg-bleed",
                    "rule_version": r.version if r else "1.0.0",
                    "code": "PREGNANCY_BLEEDING",
                    "observed": "bleeding",
                }
            )

        if "fits" in symptoms:
            r = rules_by_code.get("PREGNANCY_FITS")
            triggers.append(
                {
                    "rule_id": r.id if r else "rule-preg-fits",
                    "rule_version": r.version if r else "1.0.0",
                    "code": "PREGNANCY_FITS",
                    "observed": "fits",
                }
            )

    if category == "newborn" and observation.baby_feeding == "not_feeding":
        r = rules_by_code.get("NEWBORN_NOT_FEEDING")
        triggers.append(
            {
                "rule_id": r.id if r else "rule-newborn-feed",
                "rule_version": r.version if r else "1.0.0",
                "code": "NEWBORN_NOT_FEEDING",
                "observed": "not_feeding",
            }
        )

    fever_rule = rules_by_code.get("GENERAL_PROLONGED_FEVER")
    fever_max = (fever_rule.threshold_json or {}).get("fever_days_max", 3) if fever_rule else 3
    if "fever" in symptoms and observation.fever_days is not None and observation.fever_days > fever_max:
        triggers.append(
            {
                "rule_id": fever_rule.id if fever_rule else "rule-fever",
                "rule_version": fever_rule.version if fever_rule else "1.0.0",
                "code": "GENERAL_PROLONGED_FEVER",
                "observed": f"{observation.fever_days} days",
            }
        )

    tb_rule = rules_by_code.get("TB_MISSED_DOSES")
    tb_max = (tb_rule.threshold_json or {}).get("consecutive_missed_max", 2) if tb_rule else 2
    if category == "tb" and observation.tb_missed_doses is not None and observation.tb_missed_doses >= tb_max:
        triggers.append(
            {
                "rule_id": tb_rule.id if tb_rule else "rule-tb",
                "rule_version": tb_rule.version if tb_rule else "1.0.0",
                "code": "TB_MISSED_DOSES",
                "observed": f"{observation.tb_missed_doses} days",
            }
        )

    return triggers
