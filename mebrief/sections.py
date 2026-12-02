"""Brief structure: which sections exist, which need web research, and for which intent."""

from dataclasses import dataclass

SELL, PRODUCE, BOTH = "SELL", "PRODUCE", "BOTH"


@dataclass(frozen=True)
class Section:
    code: str
    number: int
    title_en: str
    title_fr: str
    intents: tuple[str, ...]
    researched: bool
    scope: str

    def title(self, lang: str) -> str:
        return self.title_fr if lang == "fr" else self.title_en


ALL_INTENTS = (SELL, PRODUCE, BOTH)

SECTIONS: tuple[Section, ...] = (
    Section("EXE", 1, "Executive summary", "Synthèse", ALL_INTENTS, False,
            "Recommendation and the three conditions or reasons that drive it."),
    Section("MKT", 2, "Market size and growth", "Taille et croissance du marché", (SELL, BOTH), True,
            "Size of the addressable market in the target country, historical and forecast growth, "
            "segment split, price levels, import share."),
    Section("CAP", 2, "Production capacity and ecosystem", "Capacité de production et écosystème",
            (PRODUCE, BOTH), True,
            "Output and export volumes of the sector, number and size of manufacturers, industrial clusters, "
            "FDI in the sector, certifications and quality levels."),
    Section("DEM", 3, "Demand and customers", "Demande et clients", (SELL, BOTH), True,
            "Customer segments, purchasing power, buying behaviour, channels (retail, e-commerce, B2B), "
            "willingness to pay for foreign / French offerings."),
    Section("SUP", 3, "Supplier base", "Base fournisseurs", (PRODUCE, BOTH), True,
            "Who can supply: types and sizes of suppliers, capabilities, minimum order quantities, lead times, "
            "compliance (social, environmental, traceability), how buyers find and audit them."),
    Section("CMP", 4, "Competitive landscape", "Paysage concurrentiel", ALL_INTENTS, True,
            "Local, foreign and Chinese players, their positioning and market shares where available; "
            "for PRODUCE, competing buyers / brands already sourcing in the country."),
    Section("REG", 5, "Regulation and foreign investment rules",
            "Réglementation et règles d'investissement étranger", ALL_INTENTS, True,
            "Investment law, sector restrictions, foreign ownership limits, licensing steps (in Vietnam: IRC / ERC), "
            "product registration or certification, labelling, data rules for digital services."),
    Section("TAR", 6, "Tariffs, rules of origin and trade agreements",
            "Droits de douane, règles d'origine et accords commerciaux", ALL_INTENTS, True,
            "Applicable import duties in both directions (EU and target country), FTA preferential rates and "
            "phase-out, rules of origin for the relevant HS chapters, other trade measures (anti-dumping, "
            "transshipment scrutiny, US tariffs if relevant)."),
    Section("CN1", 7, "China+1 angle", "Angle China+1", (PRODUCE, BOTH), True,
            "Dependence of the sector on Chinese inputs, supply chain maturity vs China, cost and lead time "
            "comparison, examples of companies that moved part of their production."),
    Section("ENT", 8, "Entry modes and trade-offs", "Modes d'entrée et arbitrages", ALL_INTENTS, True,
            "From lightest to heaviest: no entity (distributor, agent, cross-border e-commerce, sourcing "
            "agent), representative office, branch, wholly foreign-owned company, joint venture, acquisition. "
            "What each allows, setup steps, typical timeline, constraints."),
    Section("OPX", 9, "Operating costs", "Coûts opérationnels", ALL_INTENTS, True,
            "Minimum and market wages by region, social charges, industrial land or office rents, utilities, "
            "logistics costs and transit times to Europe."),
    Section("LOC", 10, "Location", "Localisation", ALL_INTENTS, True,
            "The country's main regions (for Vietnam: North around Hanoi vs South around Ho Chi Minh City vs "
            "Centre): clusters, ports, costs, talent, customer concentration."),
    Section("RSK", 11, "Risks", "Risques", ALL_INTENTS, True,
            "Regulatory, political, FX, compliance (labour, ESG, origin fraud), IP, concentration, "
            "climate and infrastructure risks."),
    Section("FLD", 12, "Questions to validate in field interviews",
            "Questions à valider en entretiens terrain", ALL_INTENTS, False,
            "What web research cannot settle, derived from gaps and low-confidence facts."),
)

BY_CODE = {s.code: s for s in SECTIONS}


def sections_for(intent: str) -> list[Section]:
    return [s for s in SECTIONS if intent in s.intents]


def research_sections(intent: str) -> list[Section]:
    return [s for s in sections_for(intent) if s.researched]


def brief_headings(intent: str, lang: str) -> list[tuple[int, str]]:
    """Numbered headings the draft must contain, in order. With BOTH, sections 2 and 3 merge two topics."""
    seen: dict[int, list[str]] = {}
    for s in sections_for(intent):
        seen.setdefault(s.number, []).append(s.title(lang))
    return [(n, " / ".join(titles)) for n, titles in sorted(seen.items())]
