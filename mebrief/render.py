"""Assemble the final brief (Markdown + HTML): draft + generated appendices + sources."""

import html
import re
from collections import OrderedDict

import markdown as md_lib

from mebrief.verify import CITATION, cited_ids

TEXT = {
    "en": {
        "title": "Market entry brief", "sector": "Sector", "country": "Country", "company": "Company",
        "intent": "Entry intent", "question": "Business question", "date": "Generated",
        "recommendation": "Recommendation",
        "disclaimer": "**First draft generated with AI-assisted research.** Every figure is linked to a source "
                      "with its date and a confidence level; gaps are stated, not estimated. Legal and regulatory "
                      "content is indicative only: any setup decision requires validation by a local lawyer or advisor.",
        "criteria": "Annex A — How the recommendation was reached",
        "criteria_intro": "Criteria and weights are fixed per entry intent. Each score (1 = unfavourable, "
                          "5 = favourable) cites the facts it rests on; the recommendation follows a fixed rule.",
        "rule": "Rule applied", "weighted": "Weighted score", "coverage": "Share of weight with enough facts",
        "criterion": "Criterion", "weight": "Weight", "score": "Score", "basis": "Assessment", "facts": "Facts",
        "gaps": "Annex B — Data not found (to validate)",
        "gaps_none": "No gaps recorded.",
        "contradictions": "Annex C — Contradictions between sources",
        "contradictions_none": "No contradictions detected on comparable metrics.",
        "verification": "Annex D — Verification notes",
        "verification_none": "No open issues.",
        "sources": "13. Sources",
        "sources_intro": "Confidence: high = authoritative source, under 3 years old, quote found on the page; "
                         "medium / low otherwise (reason given).",
        "verified": {"exact": "quote verified", "close": "quote approximately verified",
                     "absent": "quote NOT found on page", "unverified": "page not checked"},
        "method": "Method",
    },
    "fr": {
        "title": "Note d'entrée sur le marché", "sector": "Secteur", "country": "Pays", "company": "Entreprise",
        "intent": "Intention", "question": "Question business", "date": "Générée le",
        "recommendation": "Recommandation",
        "disclaimer": "**Premier jet produit avec une recherche assistée par IA.** Chaque chiffre renvoie à une "
                      "source datée avec un niveau de confiance ; les lacunes sont signalées, jamais estimées. "
                      "Le contenu juridique et réglementaire est indicatif : toute décision d'implantation doit être "
                      "validée par un avocat ou un conseil local.",
        "criteria": "Annexe A — Comment la recommandation a été établie",
        "criteria_intro": "Les critères et pondérations sont fixés par intention d'entrée. Chaque note "
                          "(1 = défavorable, 5 = favorable) cite les faits sur lesquels elle repose ; la "
                          "recommandation découle d'une règle fixe.",
        "rule": "Règle appliquée", "weighted": "Note pondérée", "coverage": "Part du poids documentée",
        "criterion": "Critère", "weight": "Poids", "score": "Note", "basis": "Appréciation", "facts": "Faits",
        "gaps": "Annexe B — Données non trouvées (à valider)",
        "gaps_none": "Aucune lacune enregistrée.",
        "contradictions": "Annexe C — Contradictions entre sources",
        "contradictions_none": "Aucune contradiction détectée sur des indicateurs comparables.",
        "verification": "Annexe D — Notes de vérification",
        "verification_none": "Aucun point ouvert.",
        "sources": "13. Sources",
        "sources_intro": "Confiance : élevée = source de référence, moins de 3 ans, citation retrouvée sur la "
                         "page ; moyenne / faible sinon (raison indiquée).",
        "verified": {"exact": "citation vérifiée", "close": "citation vérifiée (approx.)",
                     "absent": "citation NON retrouvée", "unverified": "page non vérifiée"},
        "method": "Méthode",
    },
}
CONF_FR = {"high": "élevée", "medium": "moyenne", "low": "faible"}


def display_label(recommendation: str, lang: str) -> str:
    return "GO SOUS CONDITIONS" if lang == "fr" and recommendation == "GO UNDER CONDITIONS" else recommendation


def _conf(level: str, lang: str) -> str:
    return CONF_FR[level] if lang == "fr" else level


def _esc_cell(text: str) -> str:
    return (text or "").replace("|", "/").replace("\n", " ")


def _sources(facts: list[dict], cited: list[str]) -> "OrderedDict[str, list[dict]]":
    by_id = {f["id"]: f for f in facts}
    groups: OrderedDict[str, list[dict]] = OrderedDict()
    for fid in dict.fromkeys(cited):
        if fid in by_id:
            groups.setdefault(by_id[fid]["source_url"], []).append(by_id[fid])
    return groups


def build_markdown(ctx: dict) -> str:
    req, lang = ctx["request"], ctx["request"]["lang"]
    t, decision, draft = TEXT[lang], ctx["decision"], ctx["draft"].strip()
    label = display_label(decision["recommendation"], lang)

    out = [f"# {t['title']}: {req['sector']} — {ctx['country']['name_fr' if lang == 'fr' else 'name']}", ""]
    meta = [(t["company"], req["company_profile"]), (t["intent"], req["intent"]),
            (t["question"], req.get("question") or "—"), (t["recommendation"], f"**{label}**"),
            (t["date"], ctx["generated_at"])]
    out += [f"- **{k}:** {v}" for k, v in meta] + ["", f"> {t['disclaimer']}", ""]
    title_match = re.match(r"^#\s+.*\n", draft)
    out += [draft[title_match.end():].strip() if title_match else draft, ""]

    out += [f"## {t['criteria']}", "", t["criteria_intro"], "",
            f"- **{t['rule']}:** {decision['rule']}",
            f"- **{t['weighted']}:** {decision['weighted_score']} / 5 — **{t['coverage']}:** "
            f"{decision['coverage']:.0%}", "",
            f"| {t['criterion']} | {t['weight']} | {t['score']} | {t['basis']} | {t['facts']} |",
            "|---|---|---|---|---|"]
    names = _criterion_names(req["intent"], lang)
    for c in decision["criteria"]:
        name = names.get(c["id"], c["name"]) + (" ⚑" if c["dealbreaker"] else "")
        score = "n/a" if c["score"] is None else str(c["score"])
        facts = f"[{', '.join(c['fact_ids'])}]" if c["fact_ids"] else "—"
        out.append(f"| {name} | {c['weight']:.0%} | {score} | {_esc_cell(c['rationale'])} | {facts} |")
    out.append("")

    out += [f"## {t['gaps']}", ""]
    gaps = ctx["gaps"]
    out += [f"- **{g['question_id']}** — {g['question']}: {g['note']} "
            f"_(searched: {'; '.join(g['searched'][:3])})_" for g in gaps] or [t["gaps_none"]]
    out.append("")

    out += [f"## {t['contradictions']}", ""]
    out += [f"- **{c['metric']}** ({c['period'] or 'n/a'}): {'; '.join(c['values'])} "
            f"[{', '.join(c['fact_ids'])}]" for c in ctx["contradictions"]] or [t["contradictions_none"]]
    out.append("")

    out += [f"## {t['verification']}", ""]
    notes = [f"- **{i['severity']}** ({i['location']}): {i['issue']}" for i in ctx["review_issues"]]
    notes += [f"- **check** ({w.get('location', 'brief')}): {w['kind']} — {w['detail']}"
              for w in ctx["check_warnings"]]
    out += notes or [t["verification_none"]]
    out.append("")

    out += [f"## {t['sources']}", "", t["sources_intro"], ""]
    for n, (url, group) in enumerate(_sources(ctx["facts"], cited_ids(draft) + [
            i for c in decision["criteria"] for i in c["fact_ids"]]).items(), 1):
        s = group[0]
        out.append(f"{n}. {s['publisher']}, *{s['source_title']}*, {s['source_date'] or 'n.d.'} "
                   f"({s['source_type']}) — <{url}>")
        for f in group:
            why = f" — {'; '.join(f['confidence_reasons'])}" if f["confidence_reasons"] else ""
            check = t["verified"].get(f["verification"]["quote"], "")
            out.append(f"    - <a id=\"{f['id']}\"></a>**{f['id']}** {f['claim']} — "
                       f"{_conf(f['confidence'], lang)}, {check}{why}")
    out.append("")
    m = ctx["method"]
    out += [f"*{t['method']}: {m}*", ""]
    return "\n".join(out)


CSS = """
body{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;max-width:860px;margin:2rem auto;
padding:0 1rem;color:#1d2329;line-height:1.55;font-size:15px}
h1{font-size:1.6rem;border-bottom:3px solid #0b5f73;padding-bottom:.4rem}
h2{font-size:1.2rem;margin-top:2.2rem;color:#0b5f73;border-bottom:1px solid #d5dde2;padding-bottom:.2rem}
h3{font-size:1.02rem}
blockquote{margin:1rem 0;padding:.7rem 1rem;background:#f4f7f8;border-left:4px solid #0b5f73;color:#38434c}
table{border-collapse:collapse;width:100%;font-size:.88rem;margin:1rem 0}
th,td{border:1px solid #d5dde2;padding:.35rem .5rem;vertical-align:top;text-align:left}
th{background:#eef3f5}
sup.cite a{font-size:.68rem;text-decoration:none;padding:0 .22rem;border-radius:3px;margin-left:1px;color:#fff}
.c-high{background:#1d7a46}.c-medium{background:#b7791f}.c-low{background:#b83232}
.badge{display:inline-block;padding:.15rem .6rem;border-radius:4px;color:#fff;font-weight:600}
.b-GO{background:#1d7a46}.b-NO-GO{background:#b83232}.b-COND{background:#b7791f}
a{color:#0b5f73}
@media print{body{margin:0;font-size:11pt}h2{page-break-after:avoid}}
"""


def _separate_lists(text: str) -> str:
    """Python-Markdown needs a blank line between a paragraph and a list."""
    out = []
    for line in text.splitlines():
        prev = out[-1] if out else ""
        if re.match(r"\s*([-*]|\d+\.)\s", line) and prev.strip() and not re.match(r"\s*([-*]|\d+\.)\s", prev):
            out.append("")
        out.append(line)
    return "\n".join(out)


def build_body(markdown_text: str, facts: list[dict], label: str) -> str:
    conf = {f["id"]: f["confidence"] for f in facts}

    def cite(m: re.Match) -> str:
        links = "".join(f'<a class="c-{conf.get(i, "low")}" href="#{i}" title="confidence: {conf.get(i, "?")}">'
                        f"{i}</a>" for i in (x.strip() for x in m.group(1).split(",")))
        note = f" <em>{html.escape(m.group(2))}</em>" if m.group(2) else ""
        return f'<sup class="cite">{links}{note}</sup>'

    body = md_lib.markdown(_separate_lists(markdown_text), extensions=["tables", "sane_lists"])
    body = CITATION.sub(cite, body)
    cls = "COND" if "CONDITIONS" in label else label
    return body.replace(f"<strong>{label}</strong>", f'<span class="badge b-{cls}">{label}</span>')


def build_html(markdown_text: str, facts: list[dict], title: str, label: str) -> str:
    body = build_body(markdown_text, facts, label)
    return (f"<!DOCTYPE html>\n<html><head><meta charset=\"utf-8\">"
            f"<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">"
            f"<title>{html.escape(title)}</title><style>{CSS}</style></head><body>\n{body}\n</body></html>\n")


APP_KEYS = ("id", "section", "claim", "value", "value_max", "unit", "period", "source_url", "source_title",
            "publisher", "source_date", "source_type", "confidence", "confidence_reasons", "quote", "notes")


def _rubric(intent: str) -> dict:
    from mebrief.run import load_rubric

    return {c["id"]: c for c in load_rubric(intent)["criteria"]}


def _criterion_names(intent: str, lang: str) -> dict:
    key = "name_fr" if lang == "fr" else "name"
    return {cid: c.get(key, c["name"]) for cid, c in _rubric(intent).items()}


def _answer(markdown_text: str) -> str | None:
    """The synthesis' opening clause after the verdict, e.g. "pour transférer environ 30 % du sourcing ..."."""
    m = re.search(r"^## 1\.[^\n]*\n+(.+)", markdown_text, re.M)
    if not m:
        return None
    line = CITATION.sub("", m.group(1))
    line = re.sub(r"^\*\*[^*]+\*\*\s*", "", line).split(" : ")[0].split(": ")[0].strip()
    line = re.split(r"(?<=[a-zà-ÿ0-9)])\.\s", line)[0].rstrip(" .;")
    return line + "." if len(line) > 20 else None


def _geo(geo: dict | None, lang: str) -> dict | None:
    if not geo:
        return None
    return {"center": geo["center"], "hubs": [
        {"region": h.get("region_fr", h["region"]) if lang == "fr" else h["region"],
         "cities": [{"name": n, "lat": lat, "lon": lon} for n, lat, lon in h["cities"]]}
        for h in geo["hubs"]]}


def build_app(ctx: dict, markdown_text: str, metrics: dict, label: str) -> str:
    """Interactive single-file page: decision simulator, fact explorer, gaps, full brief."""
    from importlib.resources import files
    import json

    from mebrief.sections import BY_CODE

    req, lang = ctx["request"], ctx["request"]["lang"]
    country = ctx["country"]["name_fr" if lang == "fr" else "name"]
    data = {
        "lang": lang,
        "request": {"sector": req["sector"], "company_profile": req["company_profile"],
                    "question": req.get("question"), "intent": req["intent"], "country": country},
        "decision": {k: ctx["decision"][k] for k in
                     ("recommendation", "rule", "weighted_score", "coverage", "thresholds", "criteria")}
                    | {"drivers": [d["id"] for d in ctx["decision"].get("drivers", [])]},
        "facts": [{k: f.get(k) for k in APP_KEYS} | {"verification": {"quote": f["verification"]["quote"]}}
                  for f in ctx["facts"]],
        "gaps": ctx["gaps"], "contradictions": ctx["contradictions"], "metrics": metrics,
        "sections": {code: s.title(lang) for code, s in BY_CODE.items()},
        "geo": _geo(ctx["country"].get("geo"), lang),
    }
    names, rubric = _criterion_names(req["intent"], lang), _rubric(req["intent"])
    data["decision"]["criteria"] = [c | {"name": names.get(c["id"], c["name"]), "sections": rubric.get(c["id"], {}).get("sections", [])}
                                    for c in data["decision"]["criteria"]]
    data["answer"] = _answer(markdown_text)
    payload = json.dumps(data, ensure_ascii=False).replace("</", "<\\/")
    template = files("mebrief").joinpath("templates/app.html").read_text()
    description = ("Étude d’implantation interactive : verdict, critères, faits sourcés et lacunes." if lang == "fr"
                   else "Interactive market entry study: verdict, criteria, sourced facts and gaps.")
    return (template.replace("__LANG__", lang)
            .replace("__TITLE__", html.escape(f"{req['sector'].capitalize()}, {country}"))
            .replace("__DESCRIPTION__", description)
            .replace("__BRIEF__", build_body(markdown_text, ctx["facts"], label))
            .replace("__DATA__", payload))
