---
name: market-brief
description: Produce a sourced first-draft market entry brief (GO / NO-GO / GO UNDER CONDITIONS) for a company considering a Southeast Asian country, Vietnam by default. Use when asked for a market entry study, a China+1 assessment, or a "should we set up in <country>" brief.
argument-hint: <sector> <SELL|PRODUCE|BOTH> <en|fr> "<company profile>" ["<business question>"] [country]
---

# Market entry brief

You orchestrate. Python (`uv run mebrief ...`) does every deterministic step: validation, source
verification, confidence scoring, contradiction detection, the GO / NO-GO rule, citation checks,
rendering and metrics. Never do those steps by hand and never edit `facts.json`, `decision.json`
or `brief.md` directly.

Non-negotiable: no figure without a cited fact; nothing invented; gaps are written as
"not found, to validate" / « non trouvé, à valider ».

## 0. Inputs

From the arguments or the conversation, get: sector, intent (SELL, PRODUCE or BOTH), company profile,
optional business question, language (en / fr, default en), country (default vietnam).
Ask once only if sector, intent or profile is missing.

## 1. Init

```bash
uv run mebrief init --sector "<sector>" --intent <INTENT> --profile "<profile>" --lang <lang> \
  [--question "<question>"] [--country <country>]
```

Keep the printed `RUN_DIR`, section list and headings. Read `mebrief/countries/<country>.yaml`.

## 2. Plan

Write `RUN_DIR/plan.json`:

```json
{"sections": [{"section": "TAR", "questions": [
  {"id": "TAR-Q1", "question": "...", "why": "...", "preferred_sources": ["trade.ec.europa.eu"]}]}]}
```

- One entry per section printed by `init`, 3 to 6 questions each, ids `<CODE>-Q<n>`.
- Questions must be specific to the sector, the company profile, the intent and the business question
  (e.g. HS chapter 94 duties for furniture, not "what are the tariffs").
- Ask for numbers that drive the decision: size, growth, costs, duties, timelines, ownership caps.

Run `uv run mebrief check-plan RUN_DIR` and fix until it passes.

## 3. Research (parallel)

Launch one general-purpose subagent per section, all in the same message, in the background.
Each prompt starts with "Work from the repository root <absolute path>. First read
`.claude/skills/market-brief/researcher.md` and follow it exactly." followed by:

```
RUN_DIR: <path>   SECTION: <CODE> — <title>   SCOPE: <scope from init>
COMPANY: <profile>   SECTOR: <sector>   INTENT: <intent>   COUNTRY: <name>
BUSINESS QUESTION: <question or none>
QUESTIONS: <the section's questions from plan.json, as JSON>
COUNTRY HINTS: <search_hints and preferred_sources from the country yaml>
```

Wait for all of them. A subagent that failed or left no valid file: relaunch it once.

## 4. Analyze

```bash
uv run mebrief analyze RUN_DIR
```

This fetches every cited page, checks quotes and values, relabels source types and computes the
effective confidence. For facts reported as "quote not found on page": open the page with WebFetch;
correct the quote in `research/<CODE>.json` if the fact is right, otherwise delete the fact (and add a
`not_found` entry if its question is now unanswered). Re-run `analyze` after edits.

## 5. Decide

Read `mebrief/rubrics/<intent>.yaml` and `RUN_DIR/facts.json`. Write `RUN_DIR/decision_scores.json`:

```json
{"criteria": [{"id": "cost_advantage", "score": 4, "rationale": "...", "fact_ids": ["OPX-01", "CN1-03"],
               "condition": "..."}]}
```

- Score every criterion from the facts only (1 unfavourable … 5 favourable). Weigh low-confidence facts less.
- `score: null` when the facts cannot support a score; say why in the rationale.
- `condition`: what must be true for the move to work on this criterion (concrete, checkable).
- Write `rationale` and `condition` in the study's language (`lang` in `request.json`): the interactive page shows them as is.
- Take the company profile and business question into account (e.g. moving 30 % of sourcing, not 100 %).

Run `uv run mebrief decide RUN_DIR`. The recommendation it prints is final: do not argue with it in the
brief; explain it.

## 6. Write

Write `RUN_DIR/draft.md` following `writer.md` (next to this file). Then:

```bash
uv run mebrief check RUN_DIR
```

Fix every error. Fix warnings too: cite the fact behind an uncited number, correct a number that does
not match its cited fact, or remove the number. Re-run until there are no errors and only warnings you
can justify.

## 7. Independent review

Launch one general-purpose subagent (foreground) with the text of `reviewer.md` and `RUN_DIR`. It writes
`RUN_DIR/review.json`. Fix each `error` issue in `draft.md` (or in the research files followed by
`analyze`, `decide`, `check` again), then set `"resolved": true` on the issues you fixed. Leave the others
open: they are printed in the brief's verification annex.

## 8. Render

```bash
uv run mebrief render RUN_DIR
```

Give the user: the recommendation and its three drivers, the metrics line printed by `render`, the main
gaps, and send `RUN_DIR/brief_app.html` (interactive: decision simulator, filterable facts, sources) and
`RUN_DIR/brief.html` (static) with SendUserFile when available. Note that the legal content must be
validated by a local lawyer or advisor.
