"""GO / NO-GO computed by fixed rules from criterion scores that cite facts."""

from mebrief.schemas import DecisionScores

GO, CONDITIONAL, NO_GO = "GO", "GO UNDER CONDITIONS", "NO-GO"


def decide(rubric: dict, scores: DecisionScores, fact_ids: set[str]) -> dict:
    criteria = {c["id"]: c for c in rubric["criteria"]}
    given = {s.id: s for s in scores.criteria}
    errors = []
    missing = sorted(set(criteria) - set(given))
    unknown = sorted(set(given) - set(criteria))
    if missing:
        errors.append(f"criteria not scored (use score null if facts are insufficient): {missing}")
    if unknown:
        errors.append(f"criteria not in the rubric: {unknown}")
    for s in scores.criteria:
        bad = [i for i in s.fact_ids if i not in fact_ids]
        if bad:
            errors.append(f"{s.id}: unknown fact ids {bad}")
        if s.score is not None and not s.fact_ids:
            errors.append(f"{s.id}: a score must cite at least one fact")
    if errors:
        return {"valid": False, "errors": errors}

    t = rubric["thresholds"]
    total_w = sum(c["weight"] for c in criteria.values())
    scored = [(criteria[s.id], s) for s in scores.criteria if s.score is not None]
    scored_w = sum(c["weight"] for c, _ in scored)
    coverage = scored_w / total_w
    weighted = sum(c["weight"] * s.score for c, s in scored) / scored_w if scored_w else 0.0
    breakers = [s.id for c, s in scored if c.get("dealbreaker") and s.score <= 2]
    unscored_breakers = [cid for cid, c in criteria.items() if c.get("dealbreaker") and given[cid].score is None]
    min_score = min((s.score for _, s in scored), default=0)

    if breakers:
        rec, rule = NO_GO, f"dealbreaker criteria scored 2 or less: {breakers}"
    elif weighted >= t["go"] and min_score >= 3 and coverage >= t["min_coverage"] and not unscored_breakers:
        rec, rule = GO, f"weighted score {weighted:.2f} >= {t['go']}, no criterion below 3, coverage {coverage:.0%}"
    elif weighted >= t["conditional"]:
        rec, rule = CONDITIONAL, f"weighted score {weighted:.2f} >= {t['conditional']}"
        if weighted >= t["go"]:
            rule += " but " + ("; ".join(filter(None, [
                f"a criterion scored {min_score}" if min_score < 3 else "",
                f"coverage {coverage:.0%} < {t['min_coverage']:.0%}" if coverage < t["min_coverage"] else "",
                f"dealbreakers unscored: {unscored_breakers}" if unscored_breakers else "",
            ])))
    else:
        rec, rule = NO_GO, f"weighted score {weighted:.2f} < {t['conditional']}"

    def impact(cid: str) -> float:
        """How much a criterion holds the case back: weight x distance to a favourable score (4)."""
        s = given[cid].score
        return criteria[cid]["weight"] * (4 - s if s is not None else 2)

    if rec == CONDITIONAL:
        pool = [cid for cid in criteria if given[cid].condition and (given[cid].score or 0) <= 3]
        drivers = sorted(pool or criteria, key=impact, reverse=True)[:3]
    elif rec == NO_GO:
        drivers = sorted(criteria, key=impact, reverse=True)[:3]
    else:
        drivers = sorted(criteria, key=lambda cid: criteria[cid]["weight"] * (given[cid].score or 0),
                         reverse=True)[:3]

    table = [{
        "id": cid, "name": c["name"], "weight": c["weight"], "dealbreaker": bool(c.get("dealbreaker")),
        "score": given[cid].score, "rationale": given[cid].rationale,
        "fact_ids": given[cid].fact_ids, "condition": given[cid].condition,
    } for cid, c in criteria.items()]
    return {
        "valid": True, "recommendation": rec, "rule": rule,
        "weighted_score": round(weighted, 2), "coverage": round(coverage, 2),
        "drivers": [{"id": d, "name": criteria[d]["name"], "score": given[d].score,
                     "condition": given[d].condition, "fact_ids": given[d].fact_ids} for d in drivers],
        "criteria": table, "thresholds": t,
    }
