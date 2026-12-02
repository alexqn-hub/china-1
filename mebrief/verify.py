"""Deterministic checks on the draft brief: structure, citations, and numbers traceable to facts."""

import re

from mebrief import numbers
from mebrief.sections import brief_headings

CITATION = re.compile(r"\[([A-Z][A-Z0-9]{2}-\d{2,3}(?:\s*,\s*[A-Z][A-Z0-9]{2}-\d{2,3})*)(?:\s*[,;]\s*([^\]\[]{1,40}))?\]")
HEADING = re.compile(r"^##\s+(\d+)\.\s*(.*)$", re.M)
LABELS = re.compile(r"NO-GO|GO UNDER CONDITIONS|GO SOUS CONDITIONS|\bGO\b")
LABEL_FR = {"GO UNDER CONDITIONS": "GO SOUS CONDITIONS"}
UNCHECKED_SECTIONS = {12}


def split_sections(md: str) -> dict[int, str]:
    parts, matches = {}, list(HEADING.finditer(md))
    for i, m in enumerate(matches):
        end = matches[i + 1].start() if i + 1 < len(matches) else len(md)
        parts[int(m.group(1))] = md[m.end():end]
    return parts


def cited_ids(text: str) -> list[str]:
    return [i.strip() for m in CITATION.finditer(text) for i in m.group(1).split(",")]


def _units(section_text: str):
    """Sentences, list items and table rows: the unit a citation must sit in."""
    for line in section_text.splitlines():
        line = line.strip()
        if not line or line.startswith("#") or re.fullmatch(r"\|?[\s:|-]+\|?", line):
            continue
        if line.startswith("|"):
            yield line
            continue
        yield from (s for s in re.split(r"(?<=[.!?;])\s+(?=[A-ZÀ-Ý(*])", line) if s.strip())


def _fact_numbers(fact: dict) -> list[float]:
    vals = [fact[k] for k in ("value", "value_max") if fact.get(k) is not None]
    vals += [n.value for n in numbers.extract(fact["claim"])]
    vals += [n.value for n in numbers.extract(fact.get("quote", ""))]
    return vals


def check_brief(draft: str, facts: list[dict], decision: dict, intent: str, lang: str,
                given_numbers: list[float] | None = None) -> dict:
    """given_numbers: numbers from the request itself (e.g. "move 30% of sourcing"), allowed uncited."""
    by_id = {f["id"]: f for f in facts}
    errors, warnings = [], []
    sections = split_sections(draft)

    expected = [n for n, _ in brief_headings(intent, lang)]
    found = [int(m.group(1)) for m in HEADING.finditer(draft)]
    missing = [n for n in expected if n not in found]
    if missing:
        errors.append({"kind": "missing_sections", "detail": f"missing '## <n>.' headings for sections {missing}"})
    if found != sorted(found):
        errors.append({"kind": "section_order", "detail": f"sections out of order: {found}"})
    if 13 in found:
        warnings.append({"kind": "sources_section", "detail": "do not write section 13; sources are generated"})

    all_cited = cited_ids(draft)
    unknown = sorted({i for i in all_cited if i not in by_id})
    if unknown:
        errors.append({"kind": "unknown_fact_ids", "detail": unknown})

    exe = sections.get(1, "")
    expected_label = decision.get("recommendation", "")
    if lang == "fr":
        expected_label = LABEL_FR.get(expected_label, expected_label)
    labels = set(LABELS.findall(exe))
    if labels != {expected_label}:
        errors.append({"kind": "recommendation_mismatch",
                       "detail": f"executive summary shows {sorted(labels) or 'no label'}, decision is {expected_label}"})
    exe_lines = [line for line in exe.splitlines() if line.strip()]
    if len(exe_lines) > 8:
        warnings.append({"kind": "long_summary", "detail": f"executive summary has {len(exe_lines)} lines"})

    n_numbers = n_traced = 0
    for num, text in sections.items():
        if num in UNCHECKED_SECTIONS:
            continue
        for unit in _units(text):
            nums = numbers.extract(unit)
            if not nums:
                continue
            ids = [i for i in cited_ids(unit) if i in by_id]
            nums = [n for n in nums if not numbers.matches(n, given_numbers or [])]
            if not nums:
                continue
            n_numbers += len(nums)
            if not ids:
                warnings.append({"kind": "uncited_number", "location": f"section {num}",
                                 "detail": unit[:200]})
                continue
            pool = [v for i in ids for v in _fact_numbers(by_id[i])]
            for n in nums:
                if numbers.matches(n, pool):
                    n_traced += 1
                else:
                    warnings.append({"kind": "number_not_in_cited_facts", "location": f"section {num}",
                                     "detail": f"{n.raw}{'%' if n.percent else ''} not found in {ids}: {unit[:160]}"})

    cited = set(all_cited)
    for f in facts:
        if f["id"] in cited and f.get("confidence") == "low" and "low confidence" not in draft.lower() \
                and "faible" not in draft.lower():
            warnings.append({"kind": "low_confidence_unflagged",
                             "detail": f"{f['id']} is low confidence; say so where it is used"})
            break

    return {
        "ok": not errors,
        "errors": errors,
        "warnings": warnings,
        "stats": {"numbers_checked": n_numbers, "numbers_traced": n_traced,
                  "facts_cited": len(cited & set(by_id)), "facts_available": len(by_id)},
    }


def check_contradictions_surfaced(draft: str, contradictions: list[dict]) -> list[dict]:
    cited = set(cited_ids(draft))
    out = []
    for c in contradictions:
        ids = set(c["fact_ids"])
        if ids & cited and not ids <= cited:
            out.append({"kind": "contradiction_hidden", "detail":
                        f"{c['metric']} ({c['period'] or 'n/a'}): cite all of {sorted(ids)} and state the divergence"})
    return out
