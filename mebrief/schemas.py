"""Data contracts shared by every stage. Anything the model writes is validated against these."""

import re
from datetime import datetime
from enum import Enum

from pydantic import BaseModel, ConfigDict, Field, HttpUrl, field_validator, model_validator

from mebrief.sections import BY_CODE

FACT_ID = re.compile(r"^[A-Z][A-Z0-9]{2}-\d{2,3}$")
QUESTION_ID = re.compile(r"^[A-Z][A-Z0-9]{2}-Q\d{1,2}$")
PARTIAL_DATE = re.compile(r"^\d{4}(-\d{2}(-\d{2})?)?$")


class Strict(BaseModel):
    model_config = ConfigDict(extra="forbid", use_enum_values=True)


class Intent(str, Enum):
    SELL = "SELL"
    PRODUCE = "PRODUCE"
    BOTH = "BOTH"


class Confidence(str, Enum):
    HIGH = "high"
    MEDIUM = "medium"
    LOW = "low"


class SourceType(str, Enum):
    PRIMARY_STAT = "primary_stat"      # national statistics office, customs data
    OFFICIAL = "official"              # government, ministries, legal texts, European Commission
    INTL_ORG = "intl_org"              # World Bank, IMF, WTO, OECD, ADB, ILO, UN
    INDUSTRY_BODY = "industry_body"    # chambers of commerce, trade associations
    CONSULTANCY = "consultancy"        # advisory firms, market research
    COMPANY = "company"                # company reports, press releases
    PRESS = "press"
    OTHER = "other"                    # blogs, aggregators, unknown


class BriefRequest(Strict):
    run_id: str
    sector: str
    country: str = "vietnam"
    company_profile: str
    intent: Intent
    question: str | None = None
    lang: str = Field(default="en", pattern="^(en|fr)$")
    created_at: datetime
    engine: str = "claude-code"


class PlanQuestion(Strict):
    id: str
    question: str
    why: str
    preferred_sources: list[str] = []

    @field_validator("id")
    @classmethod
    def _id(cls, v: str) -> str:
        if not QUESTION_ID.match(v):
            raise ValueError(f"question id {v!r} must look like 'TAR-Q1'")
        return v


class SectionPlan(Strict):
    section: str
    questions: list[PlanQuestion] = Field(min_length=1, max_length=8)

    @model_validator(mode="after")
    def _prefix(self):
        if self.section not in BY_CODE:
            raise ValueError(f"unknown section {self.section}")
        for q in self.questions:
            if not q.id.startswith(self.section + "-"):
                raise ValueError(f"{q.id} does not belong to section {self.section}")
        return self


class ResearchPlan(Strict):
    sections: list[SectionPlan]

    def question_ids(self) -> set[str]:
        return {q.id for s in self.sections for q in s.questions}


class Fact(Strict):
    id: str
    section: str
    question_ids: list[str] = []
    claim: str = Field(min_length=10)
    metric: str | None = Field(default=None, pattern=r"^[a-z0-9_]+$")
    value: float | None = None
    value_max: float | None = Field(default=None, description="upper bound when the source gives a range")
    unit: str | None = None
    period: str | None = None
    source_url: HttpUrl
    source_title: str
    publisher: str
    source_date: str | None = None
    source_type: SourceType
    confidence: Confidence
    quote: str = Field(min_length=10)
    notes: str | None = None

    @field_validator("id")
    @classmethod
    def _id(cls, v: str) -> str:
        if not FACT_ID.match(v):
            raise ValueError(f"fact id {v!r} must look like 'TAR-01'")
        return v

    @field_validator("source_date")
    @classmethod
    def _date(cls, v: str | None) -> str | None:
        if v is not None and not PARTIAL_DATE.match(v):
            raise ValueError("source_date must be YYYY, YYYY-MM or YYYY-MM-DD (or null if unknown)")
        return v

    @model_validator(mode="after")
    def _consistency(self):
        if not self.id.startswith(self.section + "-"):
            raise ValueError(f"fact {self.id} does not belong to section {self.section}")
        if self.value_max is not None and (self.value is None or self.value_max < self.value):
            raise ValueError(f"fact {self.id}: value_max needs a lower value <= value_max")
        if self.value is not None and not self.unit:
            raise ValueError(f"fact {self.id} has a value but no unit")
        return self


class NotFound(Strict):
    question_id: str
    searched: list[str] = Field(min_length=1, description="queries tried")
    note: str


class SectionResearch(Strict):
    section: str
    facts: list[Fact]
    not_found: list[NotFound] = []
    searches: list[str] = Field(default=[], description="every query run, for the metrics log")
    notes: str | None = None

    @model_validator(mode="after")
    def _same_section(self):
        for f in self.facts:
            if f.section != self.section:
                raise ValueError(f"fact {f.id} is filed under {self.section}")
        return self


class CriterionScore(Strict):
    id: str
    score: int | None = Field(default=None, ge=1, le=5, description="null when facts are insufficient")
    rationale: str
    fact_ids: list[str] = []
    condition: str | None = Field(default=None, description="what must hold for this criterion to pass")


class DecisionScores(Strict):
    criteria: list[CriterionScore]


class ReviewIssue(Strict):
    severity: str = Field(pattern="^(error|warning|info)$")
    location: str
    issue: str
    fact_ids: list[str] = []
    suggestion: str | None = None
    resolved: bool = False


class Review(Strict):
    reviewer: str = "claude-code-subagent"
    issues: list[ReviewIssue]
    summary: str
