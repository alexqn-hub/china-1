# Writing the draft brief

Audience: the management of the company, and the consultant who will take the draft to the field.
Tone: a consultancy deliverable — direct, specific, no filler, no marketing language.
Language: the run's language (`en` or `fr`); facts are in English, translate when quoting them.

## Inputs you use, and nothing else

`facts.json` (claims with effective confidence), `gaps.json`, `contradictions.json`, `decision.json`,
`request.json`, the research files' `notes`. No figure, name or rule from your own knowledge.

## Structure

Start with a `# ` title line, then exactly the `## <n>. <title>` headings printed by `init`, in order.
Do not write sources, annexes, a disclaimer or section 13: they are generated.

1. **Executive summary** — at most 5 lines. Line 1: the recommendation from `decision.json` in bold,
   exactly as written there (`**GO**`, `**NO-GO**`, `**GO UNDER CONDITIONS**`; in French
   `**GO SOUS CONDITIONS**`), and the answer to the business question. Then the three drivers from
   `decision.json` (conditions or reasons) with their key facts cited. No other recommendation label
   anywhere in this section.
2–11. One section per heading. Lead with the "so what" for this company in one or two sentences, then the
   evidence. Use tables where they help (costs, duties, entry modes, North vs South).
   - Section 8 (entry modes): table from lightest to heaviest commitment — what it allows, typical steps
     and timeline, main constraints — then name the lightest mode that achieves the objective and why.
   - Section 10 (location): compare regions on the criteria that matter for this case.
   - Section 11 (risks): likelihood / impact / mitigation, each risk tied to facts.
12. **Field interview questions** — 8 to 12 questions that web research cannot settle, grouped by who to
   ask (suppliers, industrial park operators, lawyers, logistics providers, buyers already present…).
   Derive them from the gaps, low-confidence facts and contradictions.

## Citations

- Every sentence, bullet or table row that contains a number cites its fact ids right after it:
  `Exports reached USD 16.3 billion in 2024 [CAP-03].` Several ids: `[CAP-03, CAP-05]`.
- Write numbers as the fact states them (rounding is fine: 16.3 → "about 16"). Do not compute new
  numbers (sums, ratios, conversions) — if a comparison matters, cite both facts and state them side by
  side.
- Qualitative claims also cite their facts.
- When a cited fact is low confidence, say so in the text ("low confidence" / « confiance faible »).
- When `contradictions.json` lists a metric you use, cite every fact of the group and state the range.
- Unanswered questions that matter: write "not found, to validate" / « non trouvé, à valider » in place
  of the figure.
- Regulatory statements: name the legal text when the fact gives it.
