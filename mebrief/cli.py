"""Deterministic steps of the pipeline. The research and writing steps are done by an LLM
(Claude Code skill in this version) and validated here."""

import argparse
import csv
import sys
from collections import Counter
from datetime import datetime
from pathlib import Path

from pydantic import ValidationError

from mebrief import decision as decision_mod
from mebrief import numbers, quality, render, sources, verify
from mebrief.run import Run, load_country, load_rubric, now, read_json, slugify, write_json
from mebrief.schemas import BriefRequest, DecisionScores, ResearchPlan, Review, SectionResearch
from mebrief.sections import brief_headings, research_sections

METRICS_CSV = Path("logs/metrics.csv")


def _fail(msg: str) -> None:
    print(f"ERROR: {msg}", file=sys.stderr)
    sys.exit(1)


def _validate(path: Path, model):
    if not path.exists():
        _fail(f"{path} not found")
    try:
        return model.model_validate_json(path.read_text())
    except ValidationError as exc:
        _fail(f"{path} is invalid:\n{exc}")


def cmd_init(a) -> None:
    country = load_country(a.country)
    created = now()
    run_id = f"{created:%Y%m%d-%H%M}-{slugify(a.sector, 24)}-{a.intent.lower()}"
    run = Run(Path(a.runs_dir) / run_id)
    run.research_dir.mkdir(parents=True, exist_ok=False)
    req = BriefRequest(run_id=run_id, sector=a.sector, country=slugify(a.country), company_profile=a.profile,
                       intent=a.intent, question=a.question, lang=a.lang, created_at=created)
    write_json(run.request, req)
    print(f"RUN_DIR={run.root}")
    print(f"Country: {country['name']}  Intent: {a.intent}  Language: {a.lang}")
    print("Sections to research:")
    for s in research_sections(a.intent):
        print(f"  {s.code}  {s.title_en}: {s.scope}")
    print("Brief headings (draft.md must use exactly these numbers):")
    for n, title in brief_headings(a.intent, a.lang):
        print(f"  ## {n}. {title}")


def cmd_check_plan(a) -> None:
    run = Run(a.run)
    req = run.load_request()
    plan = _validate(run.plan, ResearchPlan)
    expected = {s.code for s in research_sections(req.intent)}
    got = {s.section for s in plan.sections}
    if expected - got:
        _fail(f"plan misses sections {sorted(expected - got)}")
    if got - expected:
        _fail(f"plan has sections not used for intent {req.intent}: {sorted(got - expected)}")
    print(f"Plan OK: {len(plan.question_ids())} questions over {len(got)} sections.")


def cmd_fetch(a) -> None:
    page = sources.fetch(a.url)
    if page["status"] != "ok":
        _fail(f"{page['status']} {page.get('http_status') or ''} {page.get('error', '')}".strip())
    text = " ".join(page["text"].split())
    if a.grep:
        terms = [t.lower() for t in a.grep]
        low = text.lower()
        hits = sorted({i for t in terms for i in range(len(low)) if low.startswith(t, i)})
        shown = -1
        for i in hits[:40]:
            if i <= shown:
                continue
            start, end = max(0, i - a.context), min(len(text), i + a.context)
            print(f"…{text[start:end]}…\n")
            shown = end
        if not hits:
            print("no match")
    else:
        print(text[a.offset:a.offset + a.max_chars])
        if len(text) > a.offset + a.max_chars:
            print(f"\n[{len(text)} chars in total; use --offset or --grep]")


def cmd_check_research(a) -> None:
    path = Path(a.file)
    research = _validate(path, SectionResearch)
    if path.stem != research.section:
        _fail(f"file name must be {research.section}.json")
    run = Run(path.parent.parent)
    plan_ids = {q.id for s in run.load_plan().sections if s.section == research.section for q in s.questions}
    covered = {q for f in research.facts for q in f.question_ids} | {g.question_id for g in research.not_found}
    if plan_ids - covered:
        _fail(f"questions neither answered nor listed in not_found: {sorted(plan_ids - covered)}")
    print(f"{research.section} OK: {len(research.facts)} facts, {len(research.not_found)} not found, "
          f"{len(research.searches)} searches.")


def cmd_analyze(a) -> None:
    run = Run(a.run)
    req, plan = run.load_request(), run.load_plan()
    country = load_country(req.country)
    research = []
    for p in sorted(run.research_dir.glob("*.json")):
        research.append(_validate(p, SectionResearch))
    expected = {s.code for s in research_sections(req.intent)}
    done = {r.section for r in research}
    if expected - done:
        print(f"WARNING: no research file for {sorted(expected - done)}")

    facts = [f for r in research for f in r.facts]
    dupes = [i for i, n in Counter(f.id for f in facts).items() if n > 1]
    if dupes:
        _fail(f"duplicate fact ids: {dupes}")
    qids = plan.question_ids()
    stray = sorted({q for f in facts for q in f.question_ids if q not in qids})
    if stray:
        print(f"WARNING: facts reference unknown questions {stray}")

    checks = {"urls": {}, "facts": {}} if a.offline else sources.check_facts(facts)
    write_json(run.source_checks, checks)

    today = now().date()
    merged = []
    for f in facts:
        stype, note = quality.classify_source(str(f.source_url), f.source_type, country)
        check = checks["facts"].get(f.id, {"quote": "unverified", "quote_score": None, "value_on_page": None})
        level, reasons = quality.effective_confidence(f, stype, check, today)
        row = f.model_dump(mode="json")
        row.update(source_type_stated=f.source_type, source_type=stype, source_type_note=note,
                   confidence_stated=f.confidence, confidence=level, confidence_reasons=reasons,
                   verification=check)
        merged.append(row)
    write_json(run.facts, merged)

    questions = {q.id: q.question for s in plan.sections for q in s.questions}
    gaps = [g.model_dump() | {"section": r.section, "question": questions.get(g.question_id, "")}
            for r in research for g in r.not_found]
    answered = {q for f in facts for q in f.question_ids} | {g["question_id"] for g in gaps}
    for qid in sorted(qids - answered):
        gaps.append({"question_id": qid, "section": qid[:3], "question": questions[qid],
                     "searched": ["(no record)"], "note": "question neither answered nor reported as not found"})
    write_json(run.root / "gaps.json", gaps)

    contradictions = quality.find_contradictions(facts)
    write_json(run.contradictions, contradictions)

    print(f"{'section':8}{'facts':>6}{'high':>6}{'med':>6}{'low':>6}{'quote ok':>10}{'absent':>8}{'unchecked':>11}")
    for code in sorted(done):
        rows = [m for m in merged if m["section"] == code]
        c = Counter(m["confidence"] for m in rows)
        q = Counter(m["verification"]["quote"] for m in rows)
        print(f"{code:8}{len(rows):>6}{c['high']:>6}{c['medium']:>6}{c['low']:>6}"
              f"{q['exact'] + q['close']:>10}{q['absent']:>8}{q['unverified']:>11}")
    url_status = Counter(u["status"] for u in checks["urls"].values())
    print(f"Sources: {len({m['source_url'] for m in merged})} URLs, fetch status {dict(url_status)}")
    print(f"Gaps: {len(gaps)}  Contradictions: {len(contradictions)}")
    absent = [m["id"] for m in merged if m["verification"]["quote"] == "absent"]
    if absent:
        print(f"Quotes not found on their page (fix or drop): {absent}")
    for m in merged:
        if m["source_type_note"]:
            print(f"  {m['id']}: {m['source_type_note']}")


def cmd_decide(a) -> None:
    run = Run(a.run)
    req = run.load_request()
    scores = _validate(run.decision_scores, DecisionScores)
    fact_ids = {f["id"] for f in read_json(run.facts)}
    result = decision_mod.decide(load_rubric(req.intent), scores, fact_ids)
    write_json(run.decision, result)
    if not result["valid"]:
        _fail("decision_scores.json rejected:\n  " + "\n  ".join(result["errors"]))
    print(f"{result['recommendation']}  ({result['rule']})")
    for d in result["drivers"]:
        print(f"  driver: {d['name']} (score {d['score']}) {d['condition'] or ''}")


def cmd_check(a) -> None:
    run = Run(a.run)
    req = run.load_request()
    if not run.draft.exists():
        _fail(f"{run.draft} not found")
    draft = run.draft.read_text()
    given = [n.value for n in numbers.extract(f"{req.company_profile} {req.question or ''}")]
    report = verify.check_brief(draft, read_json(run.facts), read_json(run.decision), req.intent, req.lang, given)
    report["warnings"] += verify.check_contradictions_surfaced(draft, read_json(run.contradictions))
    write_json(run.checks, report)
    for e in report["errors"]:
        print(f"ERROR {e['kind']}: {e['detail']}")
    for w in report["warnings"]:
        print(f"WARN  {w['kind']} [{w.get('location', '')}]: {w['detail']}")
    s = report["stats"]
    print(f"{len(report['errors'])} errors, {len(report['warnings'])} warnings; "
          f"{s['numbers_traced']}/{s['numbers_checked']} numbers traced; "
          f"{s['facts_cited']}/{s['facts_available']} facts cited")
    if report["errors"]:
        sys.exit(1)


def cmd_render(a) -> None:
    run = Run(a.run)
    req = run.load_request()
    decision = read_json(run.decision)
    checks = read_json(run.checks) if run.checks.exists() else None
    if not decision.get("valid"):
        _fail("run `decide` first")
    if checks is None or (checks["errors"] and not a.force):
        _fail("run `check` until it reports no errors (or pass --force)")
    review = _validate(run.review, Review) if run.review.exists() else None
    facts = read_json(run.facts)
    research = run.load_research()
    finished = now()
    if run.metrics.exists():  # re-rendering is not more work on the brief: keep the first end time
        finished = datetime.fromisoformat(read_json(run.metrics)["finished_at"])

    draft = run.draft.read_text()
    cited = set(verify.cited_ids(draft))
    cited_facts = [f for f in facts if f["id"] in cited]
    n_searches = sum(len(r.searches) for r in research)
    share = lambda rows, pred: round(sum(map(pred, rows)) / len(rows), 3) if rows else 0.0
    metrics = {
        "run_id": req.run_id, "sector": req.sector, "country": req.country, "intent": req.intent,
        "lang": req.lang, "engine": req.engine,
        "started_at": req.created_at.isoformat(), "finished_at": finished.isoformat(),
        "duration_min": round((finished - req.created_at).total_seconds() / 60, 1),
        "cost_eur": None,
        "searches": n_searches,
        "facts": len(facts), "facts_cited": len(cited_facts),
        "sources_cited": len({f["source_url"] for f in cited_facts}),
        "sources_total": len({f["source_url"] for f in facts}),
        "share_high_cited": share(cited_facts, lambda f: f["confidence"] == "high"),
        "share_high_all": share(facts, lambda f: f["confidence"] == "high"),
        "share_authoritative_sources": share(cited_facts, lambda f: f["source_type"] in quality.AUTHORITATIVE),
        "share_quotes_verified": share(facts, lambda f: f["verification"]["quote"] in ("exact", "close")),
        "gaps": len(read_json(run.root / "gaps.json")),
        "contradictions": len(read_json(run.contradictions)),
        "check_warnings": len(checks["warnings"]),
        "review_issues_open": sum(1 for i in review.issues if not i.resolved) if review else None,
        "recommendation": decision["recommendation"], "weighted_score": decision["weighted_score"],
    }
    method = (f"{metrics['facts']} facts from {metrics['sources_total']} sources, {n_searches} searches; "
              f"{metrics['share_high_cited']:.0%} of cited facts at high confidence; "
              f"{metrics['share_quotes_verified']:.0%} of quotes verified on the source page; "
              f"draft produced in {metrics['duration_min']} min")
    ctx = {
        "request": req.model_dump(mode="json"), "country": load_country(req.country), "decision": decision,
        "draft": draft, "facts": facts, "gaps": read_json(run.root / "gaps.json"),
        "contradictions": read_json(run.contradictions),
        "review_issues": [i.model_dump() for i in review.issues if not i.resolved] if review else [],
        "check_warnings": checks["warnings"], "generated_at": f"{finished:%Y-%m-%d}", "method": method,
    }
    md_text = render.build_markdown(ctx)
    run.brief_md.write_text(md_text)
    label = render.display_label(decision["recommendation"], req.lang)
    run.brief_html.write_text(render.build_html(md_text, facts, f"{req.sector} — {req.country}", label))
    write_json(run.metrics, metrics)
    (run.root / "brief_app.html").write_text(render.build_app(ctx, md_text, metrics, label))

    METRICS_CSV.parent.mkdir(exist_ok=True)
    rows = []
    if METRICS_CSV.exists():
        with METRICS_CSV.open(newline="") as fh:
            rows = [r for r in csv.DictReader(fh) if r["run_id"] != metrics["run_id"]]
    with METRICS_CSV.open("w", newline="") as fh:
        writer = csv.DictWriter(fh, fieldnames=list(metrics))
        writer.writeheader()
        writer.writerows(rows + [metrics])
    print(f"Wrote {run.brief_md}, {run.brief_html} and {run.root / 'brief_app.html'}")
    print(f"Draft in {metrics['duration_min']} min, {metrics['sources_cited']} sources cited "
          f"({metrics['sources_total']} consulted), {metrics['searches']} searches, "
          f"{metrics['share_high_cited']:.0%} of cited facts high confidence -> {decision['recommendation']}")


def main(argv: list[str] | None = None) -> None:
    p = argparse.ArgumentParser(prog="mebrief", description=__doc__)
    sub = p.add_subparsers(dest="cmd", required=True)

    i = sub.add_parser("init", help="create a run directory")
    i.add_argument("--sector", required=True)
    i.add_argument("--profile", required=True, help="company profile")
    i.add_argument("--intent", required=True, choices=["SELL", "PRODUCE", "BOTH"], type=str.upper)
    i.add_argument("--country", default="vietnam")
    i.add_argument("--question")
    i.add_argument("--lang", default="en", choices=["en", "fr"])
    i.add_argument("--runs-dir", default="runs")
    i.set_defaults(fn=cmd_init)

    for name, fn, help_ in [("check-plan", cmd_check_plan, "validate plan.json"),
                            ("analyze", cmd_analyze, "validate research, verify sources, score confidence"),
                            ("decide", cmd_decide, "compute GO / NO-GO from decision_scores.json"),
                            ("check", cmd_check, "check draft.md against facts and decision"),
                            ("render", cmd_render, "write brief.md, brief.html and metrics")]:
        s = sub.add_parser(name, help=help_)
        s.add_argument("run", help="run directory")
        s.set_defaults(fn=fn)
        if name == "analyze":
            s.add_argument("--offline", action="store_true", help="skip fetching sources")
        if name == "render":
            s.add_argument("--force", action="store_true")

    f = sub.add_parser("fetch", help="print the text of a web page or PDF (cached), to copy exact quotes")
    f.add_argument("url")
    f.add_argument("--grep", nargs="+", help="show passages containing these terms")
    f.add_argument("--context", type=int, default=300)
    f.add_argument("--offset", type=int, default=0)
    f.add_argument("--max-chars", type=int, default=6000)
    f.set_defaults(fn=cmd_fetch)

    r = sub.add_parser("check-research", help="validate one research/<SECTION>.json file")
    r.add_argument("file")
    r.set_defaults(fn=cmd_check_research)

    a = p.parse_args(argv)
    a.fn(a)


if __name__ == "__main__":
    main()
