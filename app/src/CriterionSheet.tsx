import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { Slider } from '@/components/ui/slider'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { decide, recKey } from './decide'
import { Pips, fmt, pct, useStudy } from './study'

const SCORES = ['1', '2', '3', '4', '5', 'na']

/** Everything about one criterion in one place: the score and weight to try, the verdict they give, the reasoning and its facts. */
export function CriterionSheet({ id, onClose }: { id: string | null; onClose: () => void }) {
  const { study, t, byId, crit, setScore, open } = useStudy()
  const c = crit.find((x) => x.id === id)
  const base = study.decision.criteria.find((x) => x.id === id)
  const d = decide(crit, study.decision.thresholds)
  const facts = c ? c.fact_ids.map((f) => byId[f]).filter(Boolean) : []
  const gaps = c ? study.gaps.filter((g) => c.sections?.includes(g.section)) : []

  return (
    <Sheet open={!!c} onOpenChange={(o) => !o && onClose()}>
      <SheetContent side="right" className="w-full gap-0 overflow-y-auto sm:max-w-xl">
        {c && base && (
          <>
            <SheetHeader className="crit-head">
              <SheetTitle className="sheet-title">{c.name}</SheetTitle>
              <SheetDescription className={c.dealbreaker ? 'crit-note' : 'sr-only'}>{c.dealbreaker ? t.dealbreakerNote : c.name}</SheetDescription>
            </SheetHeader>
            <div className="crit-panel">
              <div className="crit-live" aria-live="polite">
                <span>{t.panelVerdict}</span>
                <b data-r={recKey(d.rec)}>{t.recs[d.rec]}</b>
                <span className="num">{fmt(study.lang, Math.round(d.score * 100) / 100)} {t.outOf}</span>
              </div>
              <div className="field">
                <span className="field-label" id={`sc-${c.id}`}>{t.scoreField}{base.score !== c.score && <em>{t.changedFrom} {base.score ?? t.na}</em>}</span>
                <ToggleGroup type="single" className="tray" aria-labelledby={`sc-${c.id}`} value={c.score == null ? 'na' : String(c.score)}
                  onValueChange={(v) => v && setScore(c.id, { score: v === 'na' ? null : Number(v) })}>
                  {SCORES.map((s) => <ToggleGroupItem key={s} value={s} aria-label={s === 'na' ? t.na : `${s} / 5`}>{s === 'na' ? t.na : s}</ToggleGroupItem>)}
                </ToggleGroup>
              </div>
              <div className="field">
                <span className="field-label">{t.weight}{base.weight !== c.weight && <em>{t.changedFrom} {pct(study.lang, base.weight)}</em>}</span>
                <div className="weight">
                  <Slider className="w-48" min={0} max={40} step={5} value={[Math.round(c.weight * 100)]} aria-label={`${t.weight}, ${c.name}`}
                    onValueChange={([v]) => setScore(c.id, { weight: v / 100 })} />
                  <output>{pct(study.lang, c.weight)}</output>
                </div>
              </div>

              <h3 className="panel-h">{t.assessment}</h3>
              <p className="prose">{c.rationale}</p>
              {c.condition && (<><h3 className="panel-h">{t.condition}</h3><p className="prose">{c.condition}</p></>)}

              <h3 className="panel-h">{t.factsTitle(facts.length)}</h3>
              <ul className="panel-facts">
                {facts.map((f) => (
                  <li key={f.id}>
                    <button type="button" onClick={() => open(f.id)}>
                      <span className="pf-claim">{f.claim}</span>
                      <span className="pf-meta"><Pips c={f.confidence} />{f.publisher}{f.source_date ? `, ${f.source_date}` : ''}<span className="pf-id">{f.id}</span></span>
                    </button>
                  </li>
                ))}
              </ul>

              {gaps.length > 0 && (
                <>
                  <h3 className="panel-h">{t.gapsTitle(gaps.length)}</h3>
                  <ul className="panel-gaps">{gaps.map((g) => <li key={g.question_id}>{g.question}</li>)}</ul>
                </>
              )}
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  )
}
