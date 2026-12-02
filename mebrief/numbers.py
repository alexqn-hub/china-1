"""Extract numbers from English or French prose and match them against sourced values."""

import re
from dataclasses import dataclass

_NUM = re.compile(
    r"(?<![\w.,/])("
    r"\d{1,3}(?:[,   ]\d{3})+(?:[.,]\d+)?"   # 1,234,567.8 / 1 234 567,8
    r"|\d{1,3}(?:\.\d{3}){2,}(?:,\d+)?"                # 1.234.567,8
    r"|\d+(?:[.,]\d+)?"                                # 1234.5 / 12,5
    r")(?!\d)(\s?%)?"
)
_LEGAL_REF = re.compile(r"\b\d+/\d{4}(?:/[A-Z\-ĐđQH0-9]+)?")
_FACT_REF = re.compile(r"\[[A-Z][A-Z0-9]{2}-\d{2,3}(?:\s*,\s*[A-Z][A-Z0-9]{2}-\d{2,3})*(?:\s*[,;][^\]\[]{1,40})?\]")
_HS_CODE = re.compile(r"\b(?:HS|SH|CN|NC|chapters?|chapitres?|headings?|positions?)\s*\d+(?:[.\s]\d+)*"
                      r"|\b\d{4}(?:[ .]\d{2}){1,2}(?!\d)", re.I)


@dataclass(frozen=True)
class Number:
    raw: str
    value: float
    decimals: int
    percent: bool


def _parse(token: str) -> tuple[float, int]:
    t = token.replace(" ", " ").replace(" ", " ")
    if " " in t:
        t = t.replace(" ", "")
        t = t.replace(",", ".")
    elif "," in t and "." in t:
        if t.rfind(",") > t.rfind("."):
            t = t.replace(".", "").replace(",", ".")
        else:
            t = t.replace(",", "")
    elif t.count(".") > 1:
        t = t.replace(".", "")
    elif "," in t:
        head, _, tail = t.rpartition(",")
        if len(tail) == 3 and re.fullmatch(r"\d{1,3}(,\d{3})*", t):
            t = t.replace(",", "")
        else:
            t = head.replace(",", "") + "." + tail
    decimals = len(t.split(".")[1]) if "." in t else 0
    return float(t), decimals


def extract(text: str) -> list[Number]:
    text = _FACT_REF.sub(" ", text)
    text = _LEGAL_REF.sub(" ", text)
    text = _HS_CODE.sub(" ", text)
    out = []
    for m in _NUM.finditer(text):
        raw, pct = m.group(1), bool(m.group(2))
        value, decimals = _parse(raw)
        has_separator = bool(re.search(r"[,.\s  ]", raw))
        if not pct and not has_separator and 1900 <= value <= 2100:
            continue  # a year
        if not pct and decimals == 0 and value < 10:
            continue  # small counts ("3 conditions", "5 years")
        out.append(Number(raw, value, decimals, pct))
    return out


def matches(n: Number, candidates: list[float]) -> bool:
    """True if n equals a candidate up to rounding, a scale change (thousand / million / billion) or 1 %."""
    rounding = 0.5 * 10 ** (-n.decimals)
    for c in candidates:
        for scale in (1, 1e3, 1e6, 1e9, 1e-3, 1e-6, 1e-9, 100, 0.01):
            target = c / scale
            if target == 0:
                if n.value == 0:
                    return True
                continue
            if abs(n.value - target) <= max(rounding, 0.01 * abs(target)):
                return True
    return False
