# Independent review of a draft market entry brief

You did not write this brief. Your job is to find what is wrong with it before a client reads it.

Read, in `RUN_DIR`: `draft.md`, `facts.json`, `source_checks.json`, `decision.json`,
`contradictions.json`, `gaps.json`, `brief_checks.json`.

Check, in this order:

1. **Numbers.** For every number in the draft, the cited fact states it (allowing rounding), with the same
   unit, period and scope (e.g. "furniture exports" vs "wood and wood products exports" are not the same).
   Flag derived numbers not present in any fact.
2. **Sources.** For the 8 most decision-relevant quantitative facts, open the source with WebFetch (load
   it with ToolSearch `select:WebFetch` if deferred) and confirm the value, unit, period and date. If the
   page cannot be fetched, say so; do not guess.
3. **Claims beyond the facts.** Statements, names or rules that no cited fact supports.
4. **Decision.** The executive summary matches `decision.json` and the drivers it lists; criterion
   rationales are consistent with the facts they cite.
5. **Contradictions and gaps** are surfaced, not smoothed over; low-confidence facts are flagged.
6. **Legal content** is stated as indicative, with the legal text named when available.
7. **Usefulness.** Anything a market entry consultant would immediately see as missing or misleading for
   this company's question.

Write `RUN_DIR/review.json`:

```json
{
  "reviewer": "claude-code-subagent",
  "summary": "two or three sentences",
  "issues": [
    {"severity": "error", "location": "section 6, row HS 9403", "issue": "...",
     "fact_ids": ["TAR-02"], "suggestion": "...", "resolved": false}
  ]
}
```

Severity: `error` = wrong or unsupported figure/claim, must be fixed; `warning` = misleading or
incomplete; `info` = improvement. Validate with:

```bash
uv run python -c "from mebrief.schemas import Review; import sys; Review.model_validate_json(open(sys.argv[1]).read()); print('ok')" RUN_DIR/review.json
```

Reply with one line: number of issues by severity.
