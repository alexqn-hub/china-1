"""End to end on a tiny hand-written run, offline."""

import json
from pathlib import Path

import pytest

from mebrief.cli import main
from mebrief.run import load_rubric


def write(path: Path, data) -> None:
    path.write_text(json.dumps(data) if not isinstance(data, str) else data)


def fact(fid, claim, value=None, unit=None, url="https://www.gso.gov.vn/report", stype="primary_stat", **kw):
    return {"id": fid, "section": fid[:3], "question_ids": [fid[:3] + "-Q1"], "claim": claim, "value": value,
            "unit": unit, "source_url": url, "source_title": "Report", "publisher": "GSO",
            "source_date": "2025-12", "source_type": stype, "confidence": "high",
            "quote": claim, **kw}


@pytest.fixture
def run_dir(tmp_path, monkeypatch, capsys):
    monkeypatch.chdir(tmp_path)
    main(["init", "--sector", "furniture", "--profile", "French mid-cap", "--intent", "PRODUCE"])
    run = next((tmp_path / "runs").iterdir())
    sections = ["CAP", "SUP", "CMP", "REG", "TAR", "CN1", "ENT", "OPX", "LOC", "RSK"]
    write(run / "plan.json", {"sections": [
        {"section": s, "questions": [{"id": f"{s}-Q1", "question": f"q {s}", "why": "w"}]} for s in sections]})
    for s in sections:
        facts = [fact(f"{s}-01", f"Sector fact for {s} with a value of 16.3 units", 16.3, "USD billion")]
        not_found = []
        if s == "OPX":
            facts.append(fact("OPX-02", "Another source puts the same figure at 12.0 units", 12.0, "USD billion",
                              url="https://someblog.com/x", stype="official", metric="exports", period="2025"))
            facts[0]["metric"], facts[0]["period"] = "exports", "2025"
        if s == "LOC":
            facts = []
            not_found = [{"question_id": "LOC-Q1", "searched": ["rent hanoi"], "note": "no recent data"}]
        write(run / "research" / f"{s}.json",
              {"section": s, "facts": facts, "not_found": not_found, "searches": ["a", "b"]})
    main(["check-plan", str(run)])
    capsys.readouterr()
    return run


def test_full_offline_run(run_dir, capsys):
    main(["analyze", str(run_dir), "--offline"])
    facts = json.loads((run_dir / "facts.json").read_text())
    blog = next(f for f in facts if f["id"] == "OPX-02")
    assert blog["source_type"] == "other" and blog["confidence"] == "low"
    assert len(json.loads((run_dir / "contradictions.json").read_text())) == 1

    criteria = [c["id"] for c in load_rubric("PRODUCE")["criteria"]]
    scores = [{"id": c, "score": 3, "rationale": "mixed", "fact_ids": ["CAP-01"], "condition": f"validate {c}"}
              for c in criteria]
    write(run_dir / "decision_scores.json", {"criteria": scores})
    main(["decide", str(run_dir)])
    assert json.loads((run_dir / "decision.json").read_text())["recommendation"] == "GO UNDER CONDITIONS"

    extra = {4: "\n\nAn uncited 45% share.\n\nWages at 99.9 [OPX-01]."}
    body = "\n\n".join(f"## {n}. Title\n\nCapacity reached 16.3 billion [CAP-01].{extra.get(n, '')}"
                       for n in range(2, 13))
    write(run_dir / "draft.md", "# Brief\n\n## 1. Executive summary\n\n**GO UNDER CONDITIONS** "
                                "because exports are USD 16.3 billion [CAP-01].\n\n" + body
          )
    main(["check", str(run_dir)])
    out = capsys.readouterr().out
    assert "uncited_number" in out and "number_not_in_cited_facts" in out

    main(["render", str(run_dir)])
    html = (run_dir / "brief.html").read_text()
    assert 'href="#CAP-01"' in html and "badge" in html
    md = (run_dir / "brief.md").read_text()
    assert "LOC-Q1" in md and "13. Sources" in md and "lawyer" in md
    metrics = json.loads((run_dir / "run.json").read_text())
    assert metrics["searches"] == 20 and metrics["gaps"] == 1
    assert Path("logs/metrics.csv").exists()

    app = (run_dir / "brief_app.html").read_text()
    raw = app.split('<script type="application/json" id="data">')[1].split("</script>")[0]
    data = json.loads(raw)
    assert "__DATA__" not in app and "</" not in raw
    assert {f["id"] for f in data["facts"]} >= {"CAP-01", "OPX-02"}
    assert {h["region"] for h in data["geo"]["hubs"]} >= {"North", "South"}


def test_check_rejects_wrong_recommendation(run_dir):
    main(["analyze", str(run_dir), "--offline"])
    criteria = [c["id"] for c in load_rubric("PRODUCE")["criteria"]]
    write(run_dir / "decision_scores.json", {"criteria": [
        {"id": c, "score": 1 if c == "supplier_ecosystem" else 4, "rationale": "r", "fact_ids": ["CAP-01"]}
        for c in criteria]})
    main(["decide", str(run_dir)])
    assert json.loads((run_dir / "decision.json").read_text())["recommendation"] == "NO-GO"
    write(run_dir / "draft.md", "## 1. Summary\n\n**GO**\n\n" +
          "\n\n".join(f"## {n}. T\n\ntext" for n in range(2, 13)))
    with pytest.raises(SystemExit):
        main(["check", str(run_dir)])


def test_decision_requires_cited_facts(run_dir):
    main(["analyze", str(run_dir), "--offline"])
    criteria = [c["id"] for c in load_rubric("PRODUCE")["criteria"]]
    write(run_dir / "decision_scores.json", {"criteria": [
        {"id": c, "score": 4, "rationale": "r", "fact_ids": []} for c in criteria]})
    with pytest.raises(SystemExit):
        main(["decide", str(run_dir)])
