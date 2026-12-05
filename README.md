# mebrief — sourced market entry briefs for Southeast Asia

**Question it answers:** *Should this company set up in Vietnam (or Thailand, Indonesia…), how, and under
what conditions?*

`mebrief` produces, in about half an hour of unattended work, the first draft of a market entry study that
usually takes a consultant one to two days of desk research: market or production ecosystem, suppliers,
competition, regulation and foreign ownership rules, tariffs and rules of origin (incl. the EU–Vietnam FTA),
the China+1 angle, entry modes from lightest to heaviest, operating costs, North vs South, risks, and the
questions only field interviews can settle — with a traceable **GO / NO-GO / GO UNDER CONDITIONS**.

It is built for the desk-research phase of a market entry engagement. It does not replace field
interviews, and its legal content must be validated by a local lawyer.

## What makes it trustworthy

The model researches and writes; plain Python code checks its work. Nothing the model says is taken on
trust:

| Requirement | How it is enforced |
|---|---|
| Every figure has a source | Facts are JSON records (claim, value, unit, period, URL, publisher, date, quote) validated against a schema. The brief cites fact ids; a checker flags any number without a citation or that does not match its cited fact. |
| No invented sources or quotes | Every cited page is fetched again and the quote searched for on it. A quote not found drops the fact to *low* confidence. |
| Confidence means something | *High* = authoritative source (statistics office, government, EU, international organisation) **and** under 3 years old **and** quote found on the page. Any missing condition caps it, and the reason is printed next to the fact. Source types are re-labelled from the domain, so a blog cannot pass as "official". |
| Gaps are explicit | Every research question ends either as facts or as a "not found, to validate" entry with the queries tried. Gaps are listed in an annex and feed the field-interview questions. |
| Contradictions are surfaced | Facts on the same metric and period that diverge by more than 10 % are grouped; the brief must cite all of them. |
| Recommendation is traceable | Criteria and weights are fixed per intent ([rubrics](mebrief/rubrics)). The model scores each criterion only by citing facts; the GO / NO-GO follows a fixed rule in code. The full table is printed in the brief. |
| Independent review | A second agent, with fresh context, re-opens the key sources and reviews every number before rendering. Open issues are printed in the brief. |
| Measured | Each run logs duration, searches, sources, share of high-confidence facts and share of verified quotes to `logs/metrics.csv`. |

## How it works

```
init ─▶ plan ─▶ research ×10 (parallel) ─▶ analyze ─▶ decide ─▶ write ─▶ check ─▶ review ─▶ render
        LLM     LLM + web search            code        LLM+code   LLM      code     LLM       code
```

| Step | Who | Output |
|---|---|---|
| `init` | code | run folder, sections for the intent (SELL / PRODUCE / BOTH) |
| plan | LLM | `plan.json`: 3–6 precise questions per section |
| research | one LLM sub-agent per section, web search + fetch | `research/<SECTION>.json`: facts + not found |
| `analyze` | code | `facts.json` (effective confidence, verification), `gaps.json`, `contradictions.json` |
| decide | LLM scores criteria citing facts; code applies the rule | `decision.json` |
| write | LLM | `draft.md` citing fact ids |
| `check` | code | `brief_checks.json`: structure, citations, numbers vs facts, recommendation |
| review | independent LLM sub-agent | `review.json` |
| `render` | code | `brief.md`, `brief.html` (+ annexes and sources), `brief_app.html` (interactive), `run.json`, `logs/metrics.csv` |

### Engine: Claude Code today, Claude API next

This version runs inside [Claude Code](https://claude.com/claude-code) as a skill
([.claude/skills/market-brief](.claude/skills/market-brief)): no API key needed, it uses the Claude Code
subscription, and it works from the Claude Code mobile app. All the deterministic parts live in the
`mebrief` Python package, so a standalone engine on the Claude API (server-side web search, cost cap,
per-brief cost tracking) can replace the orchestration without touching them.

## Install

Requires Python 3.11+ and [uv](https://docs.astral.sh/uv/).

```bash
git clone https://github.com/alexqn-hub/china-1.git && cd china-1
uv sync
uv run pytest          # offline tests
```

## Usage

In Claude Code, from the repository:

```
/market-brief furniture PRODUCE fr "French furniture mid-cap, €200M revenue, sourcing from China" "Should we move 30% of sourcing to Vietnam?"
```

The deterministic steps can also be run by hand:

```bash
uv run mebrief init --sector cosmetics --intent SELL --lang en --profile "French premium skincare brand"
uv run mebrief check-plan runs/<run>
uv run mebrief analyze runs/<run>      # fetches sources; --offline to skip
uv run mebrief decide runs/<run>
uv run mebrief check runs/<run>
uv run mebrief render runs/<run>
```

Countries are profiles in [mebrief/countries](mebrief/countries) (preferred source domains, regions, trade
agreements, search hints — never figures). Vietnam is the reference; Thailand and Indonesia are
starters.

## Sample output

First test case, in French: *French furniture mid-cap (≈ €200M revenue) sourcing from China — should it
move about 30 % of its sourcing to Vietnam?* Full output in
[examples/furniture-china-plus-one-fr](examples/furniture-china-plus-one-fr) (`brief_app.html` to explore, `brief.html` to read,
`facts.json` for the 236 sourced facts).

> **GO SOUS CONDITIONS** pour transférer environ 30 % du sourcing vers le Viêt Nam, sous forme de pilote
> sans entité locale, élargi seulement si le coût rendu est démontré : le pays exporte 11,7 Md USD de
> meubles en 2025 et le CSIL le classe 2e exportateur mondial (classement contesté par Statista)
> [CAP-06, CN1-11, CN1-10].
> - Coût rendu : pas de gain douanier attendu sur la ligne 9403 60 10 […] déjà à 0 % pour toute origine
>   selon une nomenclature ancienne [TAR-01] ; délais et fret non comparables entre sources […]
> - Échéance commune à tous les sourcings, Chine comprise : l'EUDR s'applique aux meubles en bois dès le
>   30 décembre 2026 [REG-21].

In the HTML, each fact id is a link to its source, coloured by confidence (green high, amber medium,
red low). Annex A shows the scored criteria, annex B the 24 questions research could not answer,
annex C the contradictions between sources, annex D the reviewer's open notes.

`brief_app.html` is the same study as an interactive page, one self-contained file with no server (React and
shadcn/ui compiled into a single HTML file, source in [app/](app)):
- **Summary**: the answer first, the verdict set large with the sentence that answers the client's question,
  the weighted score on its scale and the strength of the evidence. Then the conditions to go ahead, **what
  flips the decision** (the fewest score changes that reach GO or fall to NO-GO, and the verdict at every
  score of every criterion), the criteria as a dot plot, and a globe of the country's industrial hubs
  (coordinates in `mebrief/countries/*.yaml`, under `geo`).
- **Criterion panel**: click any criterion to read its assessment, condition, cited facts and related open
  questions, and to try another score or weight. The verdict is recomputed with the same rule as the code,
  so a partner can test "what if supplier capacity is only 2/5?" (answer: NO-GO, it is a dealbreaker).
  A scenario bar lists the changes, compares the verdict with the brief and copies a link that reopens it.
- **Evidence**: where the evidence comes from (source types to criteria, one ribbon per cited fact, shaded by
  confidence), then every fact, searchable and filterable by section, confidence and verification status.
- **Open questions**: unanswered questions, with the criteria they bear on, and contradictions between sources.
- **Full study**: the brief; a citation previews its fact on hover and opens it with its quote, source and
  the reasons for its confidence level.
- **⌘K**: a command palette to jump to any view, criterion or fact. Light theme by default, dark on request.
- **Present**: the study as an 8-slide client deck (verdict, conditions, criteria, what flips it, key facts,
  open questions, next steps), arrows to move.

What the checks caught on this run, before any human read it:
- 5 quotes that were not on their cited page. Two of them hid wrong figures: a setup time of "3–4
  months" that the page gives as 2–4, and a joint-venture timeline of "12–18 months" that belonged to
  building a factory. Corrected from the page text.
- The reviewer found 3 errors in the first draft (a US tariff rate, the EUDR date for small firms, an
  unsupported "longer transit than China" claim) and 8 warnings; all errors were fixed against the
  official page.

## Results

| Case | Intent | Duration | Searches | Sources (cited / consulted) | Facts | High-confidence cited facts | Quotes verified on page | Gaps | Recommendation |
|---|---|---|---|---|---|---|---|---|---|
| Furniture, French mid-cap, China+1 | PRODUCE | 13 min | 130 | 124 / 189 | 236 | 3 % | 9 % | 24 | GO UNDER CONDITIONS |

Read the confidence columns with the verification limit in mind: in the cloud environment used here, only
about 20 primary-source domains can be fetched, so 169 of 189 sources could not be re-checked and were
capped at *medium*. The rule is deliberately strict — high confidence is earned, not declared. With open
network access the same run would be re-checked in full.

Duration covers the whole pipeline from `init` to `render`, research agents running in parallel
(about 3 minutes for ten sections). Remaining test cases (cosmetics SELL, electronics assembly PRODUCE,
B2B SaaS SELL) are next.

## Limitations

- **Desk research only.** Paywalled databases (Trade Map, Euromonitor, industry reports), Vietnamese-only
  grey literature and anything learnt in conversations are out of reach. The field-interview section
  exists for that reason.
- **Legal content is indicative.** Investment, licensing and trade rules change often (Vietnam
  reorganised ministries and provinces in 2025). Validate with a local lawyer before any decision.
- **Verification is partial by design.** Only pages the environment can fetch are re-checked; others are
  capped at *medium* confidence. In the cloud environment used for the samples, fetching is limited to a
  list of about 20 primary-source domains.
- **Scores are judgement, the rule is not.** The model's criterion scores cite facts but remain
  judgement calls; the rubric and thresholds are explicit so they can be challenged and changed.
- **Mixed languages.** In a French brief, the facts and open questions keep the language of the research
  (English): their quotes are checked against the source page, so they are not translated.
- **No cost figure in Claude Code mode.** The run uses a subscription, so the metrics log duration,
  searches and source quality but not euros per brief. The API engine will add that.
- **Run-to-run variation.** Two runs on the same question can find different sources. Facts are saved
  as JSON so runs can be compared.

## Repository layout

```
.claude/skills/market-brief/   orchestration (SKILL.md) and prompts for researcher, writer, reviewer
mebrief/                       deterministic pipeline: schemas, sources, quality, decision, verify, render
mebrief/rubrics/               GO / NO-GO criteria and weights per intent
mebrief/countries/             country profiles
mebrief/templates/app.html     compiled interactive page (built from app/)
app/                           source of the interactive page: React, shadcn/ui, Tailwind, Vite
examples/                      sample briefs with their facts
logs/metrics.csv               one line per generated brief
tests/                         offline tests
```

## License

MIT
