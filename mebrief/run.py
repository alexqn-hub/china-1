"""Run directory layout and file IO."""

import json
import re
import unicodedata
from datetime import datetime, timezone
from pathlib import Path
from typing import TypeVar

import yaml
from pydantic import BaseModel

from mebrief.schemas import BriefRequest, ResearchPlan, SectionResearch

PACKAGE_DIR = Path(__file__).parent
T = TypeVar("T", bound=BaseModel)


def slugify(text: str, max_len: int = 40) -> str:
    text = unicodedata.normalize("NFKD", text).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")[:max_len].strip("-")


def now() -> datetime:
    return datetime.now(timezone.utc).replace(microsecond=0)


def load_country(country: str) -> dict:
    path = PACKAGE_DIR / "countries" / f"{slugify(country)}.yaml"
    if not path.exists():
        known = sorted(p.stem for p in (PACKAGE_DIR / "countries").glob("*.yaml"))
        raise SystemExit(f"No profile for country {country!r}. Known: {', '.join(known)}")
    return yaml.safe_load(path.read_text())


def load_rubric(intent: str) -> dict:
    return yaml.safe_load((PACKAGE_DIR / "rubrics" / f"{intent.lower()}.yaml").read_text())


class Run:
    def __init__(self, root: Path | str):
        self.root = Path(root)

    request = property(lambda self: self.root / "request.json")
    plan = property(lambda self: self.root / "plan.json")
    research_dir = property(lambda self: self.root / "research")
    facts = property(lambda self: self.root / "facts.json")
    source_checks = property(lambda self: self.root / "source_checks.json")
    contradictions = property(lambda self: self.root / "contradictions.json")
    decision_scores = property(lambda self: self.root / "decision_scores.json")
    decision = property(lambda self: self.root / "decision.json")
    draft = property(lambda self: self.root / "draft.md")
    checks = property(lambda self: self.root / "brief_checks.json")
    review = property(lambda self: self.root / "review.json")
    brief_md = property(lambda self: self.root / "brief.md")
    brief_html = property(lambda self: self.root / "brief.html")
    metrics = property(lambda self: self.root / "run.json")

    def load_request(self) -> BriefRequest:
        return BriefRequest.model_validate_json(self.request.read_text())

    def load_plan(self) -> ResearchPlan:
        return ResearchPlan.model_validate_json(self.plan.read_text())

    def load_research(self) -> list[SectionResearch]:
        return [SectionResearch.model_validate_json(p.read_text())
                for p in sorted(self.research_dir.glob("*.json"))]


def read_json(path: Path):
    return json.loads(path.read_text())


def write_json(path: Path, data) -> None:
    if isinstance(data, BaseModel):
        data = data.model_dump(mode="json")
    path.write_text(json.dumps(data, indent=2, ensure_ascii=False, default=str) + "\n")
