"""Deterministic quality rules: source typing, effective confidence, contradictions."""

import re
from collections import defaultdict
from datetime import date
from urllib.parse import urlparse

from mebrief.schemas import Fact

LEVELS = ["low", "medium", "high"]

TYPE_CAP = {
    "primary_stat": "high", "official": "high", "intl_org": "high",
    "industry_body": "medium", "consultancy": "medium", "company": "medium", "press": "medium",
    "other": "low",
}
AUTHORITATIVE = {"primary_stat", "official", "intl_org"}
GOV_SUFFIXES = (".gov.vn", ".gov", ".gouv.fr", ".europa.eu", ".go.th", ".go.id", ".gov.uk", ".gc.ca", ".int")
INTL_DOMAINS = ("worldbank.org", "imf.org", "wto.org", "unctad.org", "oecd.org", "adb.org", "ilo.org",
                "un.org", "intracen.org", "wits.worldbank.org")
MAX_AGE_HIGH, MAX_AGE_MEDIUM = 3, 6


def _host(url: str) -> str:
    return (urlparse(url).hostname or "").lower().removeprefix("www.")


def _domain_match(host: str, domain: str) -> bool:
    return host == domain or host.endswith("." + domain)


def classify_source(url: str, claimed: str, country_cfg: dict) -> tuple[str, str | None]:
    """Return (source_type, note). Known domains override the researcher's label;
    an unknown domain cannot be labelled authoritative."""
    host = _host(url)
    for stype, domains in (country_cfg.get("preferred_sources") or {}).items():
        if any(_domain_match(host, d) for d in domains):
            return stype, None if stype == claimed else f"relabelled {claimed} -> {stype} (known domain)"
    if any(_domain_match(host, d) for d in INTL_DOMAINS):
        return "intl_org", None if claimed == "intl_org" else f"relabelled {claimed} -> intl_org"
    if host.endswith(GOV_SUFFIXES):
        stype = claimed if claimed in ("primary_stat", "official") else "official"
        return stype, None if stype == claimed else f"relabelled {claimed} -> official (government domain)"
    if claimed in AUTHORITATIVE:
        return "other", f"relabelled {claimed} -> other (unrecognised domain {host})"
    return claimed, None


def _age_years(source_date: str | None, today: date) -> float | None:
    if not source_date:
        return None
    parts = [int(p) for p in source_date.split("-")]
    d = date(parts[0], parts[1] if len(parts) > 1 else 7, parts[2] if len(parts) > 2 else 1)
    return (today - d).days / 365.25


def _cap(level: str, cap: str) -> str:
    return LEVELS[min(LEVELS.index(level), LEVELS.index(cap))]


def effective_confidence(fact: Fact, source_type: str, check: dict | None, today: date) -> tuple[str, list[str]]:
    """High means: authoritative source, recent, and the quote was found on the page."""
    level, reasons = fact.confidence, []

    def apply(cap: str, reason: str):
        nonlocal level
        new = _cap(level, cap)
        if new != level:
            reasons.append(reason)
            level = new

    apply(TYPE_CAP[source_type], f"source type {source_type}")
    age = _age_years(fact.source_date, today)
    if age is None:
        apply("medium", "source date unknown")
    elif age > MAX_AGE_MEDIUM:
        apply("low", f"source older than {MAX_AGE_MEDIUM} years")
    elif age > MAX_AGE_HIGH:
        apply("medium", f"source older than {MAX_AGE_HIGH} years")
    quote = (check or {}).get("quote", "unverified")
    if quote == "absent":
        apply("low", "quote not found on the cited page")
    elif quote == "unverified":
        apply("medium", "source page could not be fetched for verification")
    if (check or {}).get("value_on_page") is False:
        apply("low", "value not found on the cited page")
    return level, reasons


def _unit_key(unit: str | None) -> str:
    u = re.sub(r"\(.*?\)", "", (unit or "").lower())
    u = re.sub(r"\b(about|approx\.?|over|more than|low end|lower bound|upper bound|of stated range)\b", "", u)
    return re.sub(r"[^a-z0-9%$/]+", "", u)


def find_contradictions(facts: list[Fact], tolerance: float = 0.10) -> list[dict]:
    """Facts sharing a metric and period whose values diverge by more than `tolerance`."""
    groups: dict[tuple, list[Fact]] = defaultdict(list)
    for f in facts:
        if f.metric and f.value is not None:
            groups[(f.metric, (f.period or "").strip().lower())].append(f)
    out = []
    for (metric, period), group in groups.items():
        if len(group) < 2:
            continue
        units = {_unit_key(f.unit) for f in group}
        if len(units) > 1:
            out.append({"metric": metric, "period": period, "kind": "unit_mismatch",
                        "fact_ids": [f.id for f in group],
                        "values": [f"{f.value:g} {f.unit}" for f in group]})
            continue
        lo, hi = min(f.value for f in group), max(f.value for f in group)
        spread = (hi - lo) / max(abs(hi), abs(lo), 1e-12)
        if spread > tolerance:
            out.append({"metric": metric, "period": period, "kind": "value_divergence",
                        "spread": round(spread, 3), "fact_ids": [f.id for f in group],
                        "values": [f"{f.value:g} {f.unit} ({f.publisher})" for f in group]})
    return out
