# Interactive brief (source)

The page `mebrief render` writes as `brief_app.html`: React, [shadcn/ui](https://ui.shadcn.com) (Radix) and
Tailwind, compiled by Vite into one self-contained HTML file with fonts and scripts inlined, so a study can
be sent as a single file and opened offline.

The compiled template is committed at `mebrief/templates/app.html`, so generating a study needs Python only.
Node is needed only to change the design:

```bash
cd app
npm install
npm run build      # type-checks, builds, writes ../mebrief/templates/app.html
cd .. && uv run mebrief render runs/<run>
```

`render` fills five placeholders in the template: `__LANG__`, `__TITLE__`, `__DESCRIPTION__`, `__BRIEF__`
(the brief as HTML, also shown when scripts are off) and `__DATA__` (the run's decision, facts, gaps and
contradictions as JSON).

| File | Role |
|---|---|
| `src/Palette.tsx` | command palette (⌘K / Ctrl+K): views, criteria and every fact |
| `src/decide.ts` | the GO / NO-GO rule, mirrored from `mebrief/decision.py` |
| `src/Decision.tsx` | verdict and meter, conditions to clear, criteria chart, simulator to re-score and re-weight |
| `src/sensitivity.ts`, `src/Flip.tsx` | verdict at each score of each criterion, and the shortest path of score changes to GO or NO-GO |
| `src/EvidenceFlow.tsx` | ribbons from source types to criteria, one per cited fact, coloured by confidence |
| `src/Deck.tsx` | presentation mode: the study as slides |
| `src/Globe.tsx` | dotted WebGL globe ([cobe](https://github.com/shuding/cobe)) centred on the study country, coloured from the tokens; regions in the list focus their hubs |
| `src/Facts.tsx` | fact table with search and filters, kept in the URL (`#facts?conf=low`) |
| `src/Gaps.tsx` | unanswered questions and contradictions |
| `src/study.tsx` | fact ids and the fact sheet (quote, source, confidence and why) |
| `src/index.css` | page styles on the design tokens in `tokens.css` |

The design is dark, in the register of Linear and Vercel (Geist and Geist Mono, one blue accent, green / amber /
red kept for confidence and verdict). It follows the [Hallmark](../.claude/skills/hallmark) rules for app screens
and was checked with its linter.
