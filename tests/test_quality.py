from datetime import date

from mebrief.quality import classify_source, effective_confidence, find_contradictions
from mebrief.schemas import Fact
from mebrief.sources import quote_match

COUNTRY = {"preferred_sources": {"primary_stat": ["gso.gov.vn"], "consultancy": ["vietnam-briefing.com"]}}


def fact(**kw):
    base = dict(id="OPX-01", section="OPX", claim="Region I minimum wage is VND 4.96 million per month",
                source_url="https://www.gso.gov.vn/x", source_title="t", publisher="GSO", source_date="2025-06",
                source_type="primary_stat", confidence="high", quote="the minimum wage in region I is")
    base.update(kw)
    return Fact(**base)


def test_classify_known_and_unknown_domains():
    assert classify_source("https://www.gso.gov.vn/a", "press", COUNTRY)[0] == "primary_stat"
    assert classify_source("https://moit.gov.vn/a", "press", COUNTRY)[0] == "official"
    assert classify_source("https://data.worldbank.org/a", "other", COUNTRY)[0] == "intl_org"
    stype, note = classify_source("https://randomblog.com/a", "official", COUNTRY)
    assert stype == "other" and "unrecognised" in note


def test_confidence_requires_verification_recency_and_authority():
    today = date(2026, 12, 1)
    ok = {"quote": "exact", "value_on_page": None}
    assert effective_confidence(fact(), "primary_stat", ok, today)[0] == "high"
    assert effective_confidence(fact(), "primary_stat", {"quote": "unverified"}, today)[0] == "medium"
    assert effective_confidence(fact(), "primary_stat", {"quote": "absent"}, today)[0] == "low"
    assert effective_confidence(fact(source_date="2021"), "primary_stat", ok, today)[0] == "medium"
    assert effective_confidence(fact(source_date="2018"), "primary_stat", ok, today)[0] == "low"
    assert effective_confidence(fact(), "press", ok, today)[0] == "medium"
    level, reasons = effective_confidence(fact(source_date=None), "primary_stat", ok, today)
    assert level == "medium" and reasons == ["source date unknown"]


def test_contradictions():
    a = fact(id="OPX-01", metric="min_wage_region_1", value=4.96, unit="VND million/month", period="2025")
    b = fact(id="OPX-02", metric="min_wage_region_1", value=4.68, unit="VND million/month", period="2025")
    c = fact(id="OPX-03", metric="min_wage_region_1", value=4.97, unit="VND million/month", period="2025")
    assert find_contradictions([a, c]) == []
    found = find_contradictions([a, b, c])
    assert found == [] or found[0]["fact_ids"] == ["OPX-01", "OPX-02", "OPX-03"]
    d = fact(id="OPX-04", metric="min_wage_region_1", value=3.0, unit="VND million/month", period="2025")
    assert find_contradictions([a, d])[0]["kind"] == "value_divergence"
    e = fact(id="OPX-05", metric="min_wage_region_1", value=190, unit="USD/month", period="2025")
    assert find_contradictions([a, e])[0]["kind"] == "unit_mismatch"


def test_quote_match():
    page = "<p>In 2025, the minimum wage in Region I is VND 4,960,000 per month.</p>"
    assert quote_match("the minimum wage in Region I is VND 4,960,000", page)[0] == "exact"
    assert quote_match("minimum wage in Region I is VND 4,960,000 monthly as of", page)[0] == "close"
    assert quote_match("average factory rents rose sharply in the north", page)[0] == "absent"
