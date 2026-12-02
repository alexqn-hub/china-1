from mebrief.verify import cited_ids, check_brief

FACTS = [{"id": "CAP-01", "claim": "Exports reached USD 17.2 billion in 2025", "value": 17.2, "quote": "17.2 billion"},
         {"id": "CN1-06", "claim": "70-80% of raw materials are imported", "value": 70, "value_max": 80, "quote": "70-80%"}]
DECISION = {"recommendation": "GO UNDER CONDITIONS"}


def brief(body: str, label: str = "**GO SOUS CONDITIONS**") -> str:
    rest = "\n\n".join(f"## {n}. T\n\ntext" for n in range(3, 13))
    return f"# T\n\n## 1. Synthèse\n\n{label}\n\n## 2. T\n\n{body}\n\n{rest}"


def test_citation_with_note_is_parsed():
    assert cited_ids("x [CAP-01, CN1-06, confiance faible]") == ["CAP-01", "CN1-06"]


def test_numbers_traced_and_request_numbers_allowed():
    ok = check_brief(brief("Exports were USD 17,2 Md [CAP-01] ; 70 à 80 % importés [CN1-06, confiance faible]. "
                           "Move 30% of sourcing."), FACTS, DECISION, "PRODUCE", "fr", given_numbers=[30])
    assert ok["ok"] and not ok["warnings"]


def test_french_label_required():
    report = check_brief(brief("x", label="**GO**"), FACTS, DECISION, "PRODUCE", "fr")
    assert report["errors"][0]["kind"] == "recommendation_mismatch"
