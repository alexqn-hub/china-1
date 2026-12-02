"""Fetch cited pages and check that each fact's quote and value really appear there."""

import hashlib
import html
import io
import re
import unicodedata
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import httpx

from mebrief import numbers
from mebrief.schemas import Fact

CACHE_DIR = Path(".cache/pages")
USER_AGENT = "mebrief/0.1 (market entry research; source verification)"

_TAGS = re.compile(r"<(script|style|noscript|svg)\b.*?</\1>|<[^>]+>", re.S | re.I)


def _normalize(text: str) -> str:
    text = unicodedata.normalize("NFKC", text).lower()
    text = text.translate(str.maketrans({"’": "'", "‘": "'", "“": '"', "”": '"', "–": "-", "—": "-"}))
    text = re.sub(r"[^\w%.,'-]+", " ", text)
    return re.sub(r"\s+", " ", text).strip()


def html_to_text(raw: str) -> str:
    return html.unescape(_TAGS.sub(" ", raw))


def pdf_to_text(data: bytes) -> str:
    from pypdf import PdfReader
    reader = PdfReader(io.BytesIO(data))
    return "\n".join((page.extract_text() or "") for page in reader.pages[:200])


def fetch(url: str, timeout: float = 25.0) -> dict:
    """Return {status, http_status, text}. Status: ok | http_error | unreachable | unsupported. Cached on disk."""
    CACHE_DIR.mkdir(parents=True, exist_ok=True)
    key = hashlib.sha256(url.encode()).hexdigest()[:24]
    cached = CACHE_DIR / f"{key}.txt"
    if cached.exists():
        return {"status": "ok", "http_status": 200, "text": cached.read_text(), "cached": True}
    try:
        with httpx.Client(follow_redirects=True, timeout=timeout, headers={"User-Agent": USER_AGENT}) as client:
            resp = client.get(url)
    except httpx.HTTPError as exc:
        return {"status": "unreachable", "http_status": None, "text": "", "error": type(exc).__name__}
    if resp.status_code >= 400:
        return {"status": "http_error", "http_status": resp.status_code, "text": ""}
    ctype = resp.headers.get("content-type", "")
    if "pdf" in ctype or url.lower().endswith(".pdf"):
        try:
            text = pdf_to_text(resp.content)
        except Exception as exc:  # malformed PDFs are common on government sites
            return {"status": "unsupported", "http_status": resp.status_code, "text": "", "error": str(exc)[:200]}
    elif "html" in ctype or "text" in ctype or not ctype:
        text = html_to_text(resp.text)
    else:
        return {"status": "unsupported", "http_status": resp.status_code, "text": "", "error": ctype}
    cached.write_text(text)
    return {"status": "ok", "http_status": resp.status_code, "text": text, "cached": False}


def quote_match(quote: str, page_text: str) -> tuple[str, float]:
    """'exact' if the normalized quote is in the page, 'close' if most of its word 3-grams are, else 'absent'."""
    q, page = _normalize(quote), _normalize(page_text)
    if not q or not page:
        return "absent", 0.0
    if q in page:
        return "exact", 1.0
    words = q.split()
    if len(words) < 4:
        return "absent", 0.0
    grams = {" ".join(words[i:i + 3]) for i in range(len(words) - 2)}
    page_grams = set()
    pw = page.split()
    for i in range(len(pw) - 2):
        page_grams.add(" ".join(pw[i:i + 3]))
    ratio = len(grams & page_grams) / len(grams)
    return ("close" if ratio >= 0.6 else "absent"), round(ratio, 2)


def value_in_text(fact: Fact, text: str) -> bool | None:
    if fact.value is None:
        return None
    raw = f"{fact.value:g}"
    decimals = len(raw.split(".")[1]) if "." in raw and "e" not in raw else 0
    probe = numbers.Number(raw, fact.value, decimals, False)
    return numbers.matches(probe, [n.value for n in numbers.extract(text)])


def check_facts(facts: list[Fact], workers: int = 8) -> dict:
    urls = sorted({str(f.source_url) for f in facts})
    with ThreadPoolExecutor(max_workers=workers) as pool:
        pages = dict(zip(urls, pool.map(fetch, urls)))

    url_report = {u: {k: v for k, v in p.items() if k != "text"} | {"chars": len(p["text"])}
                  for u, p in pages.items()}
    fact_report = {}
    for f in facts:
        page = pages[str(f.source_url)]
        if page["status"] != "ok" or len(page["text"]) < 200:
            fact_report[f.id] = {"quote": "unverified", "quote_score": None, "value_on_page": None,
                                 "reason": page["status"] if page["status"] != "ok" else "empty_page"}
            continue
        status, score = quote_match(f.quote, page["text"])
        fact_report[f.id] = {"quote": status, "quote_score": score,
                             "value_on_page": value_in_text(f, page["text"])}
    return {"urls": url_report, "facts": fact_report}
