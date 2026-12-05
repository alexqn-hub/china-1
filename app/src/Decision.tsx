import { useState } from 'react'
import { ChevronRight } from 'lucide-react'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { Slider } from '@/components/ui/slider'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import type { Criterion } from './data'
import { decide, recKey } from './decide'
import { FactId, fmt, pct, useStudy } from './study'

const SCORES = ['1', '2', '3', '4', '5', 'na']

export function Decision() {
  const { study, t } = useStudy()
  const base = study.decision.criteria
  const [crit, setCrit] = useState<Criterion[]>(() => base.map((c) => ({ ...c })))
  const th = study.decision.thresholds
  const d = decide(crit, th)
  const changed = crit.some((c, i) => c.score !== base[i].score || c.weight !== base[i].weight)
  const set = (i: number, patch: Partial<Criterion>) => setCrit((cs) => cs.map((c, j) => (j === i ? { ...c, ...patch } : c)))
  const why = d.rule === 'breaker' ? `${t.breaker}: ${d.breakers.map((c) => c.name).join(', ')}.`
    : d.rule === 'go' ? t.ruleGo : d.rule === 'cond' ? t.ruleCond(fmt(study.lang, th.conditional)) : t.ruleNo(fmt(study.lang, th.conditional))
  const lit = Math.round(d.score * 10)

  return (
    <div className="decision">
      <aside className="panel verdict" aria-live="polite">
        <h2 className="verdict-rec" data-r={recKey(d.rec)}>{t.recs[d.rec]}</h2>
        <p className="score">{fmt(study.lang, Math.round(d.score * 100) / 100)}<small>{t.weighted}</small></p>
        <div className="meter" aria-hidden>
          <div className="cells">{Array.from({ length: 50 }, (_, i) => <i key={i} data-on={i < lit ? '' : undefined} />)}</div>
          <span className="tick" style={{ left: `${(th.conditional / 5) * 100}%` }}><span>{t.thresholdCond} {fmt(study.lang, th.conditional)}</span></span>
          <span className="tick" data-edge="end" style={{ left: `${(th.go / 5) * 100}%` }}><span>{t.thresholdGo} {fmt(study.lang, th.go)}</span></span>
        </div>
        <p className="why">{why}</p>
        <dl className="facts-dl">
          <dt>{t.coverage}</dt><dd>{pct(study.lang, d.coverage)}</dd>
          <dt>{t.nfacts}</dt><dd>{study.facts.length}</dd>
          <dt>{t.verified}</dt><dd>{pct(study.lang, study.metrics.share_quotes_verified ?? 0)}</dd>
        </dl>
        <p className="changed">{changed ? t.changed : ''}</p>
        <button type="button" className="key" disabled={!changed} onClick={() => setCrit(base.map((c) => ({ ...c })))}>{t.reset}</button>
      </aside>

      <section aria-labelledby="crit-h">
        <div className="criteria-head">
          <h2 id="crit-h">{t.criteria}</h2>
          <p>{t.criteriaHint}</p>
        </div>
        {crit.map((c, i) => <CriterionRow key={c.id} c={c} baseWeight={base[i].weight} onChange={(p) => set(i, p)} />)}
        <p className="note">{t.note}</p>
      </section>
    </div>
  )
}

function CriterionRow({ c, baseWeight, onChange }: { c: Criterion; baseWeight: number; onChange: (p: Partial<Criterion>) => void }) {
  const { study, t, byId } = useStudy()
  const n = { high: 0, medium: 0, low: 0 }
  c.fact_ids.forEach((id) => byId[id] && n[byId[id].confidence]++)
  const total = n.high + n.medium + n.low || 1
  const w = Math.round(c.weight * 100)

  return (
    <div className="crit">
      <div className="crit-top">
        <h3 className="crit-name">{c.name}{c.dealbreaker && <span className="crit-flag">{t.dealbreaker}</span>}</h3>
      </div>
      <div className="crit-controls">
        <ToggleGroup type="single" className="tray" aria-label={c.name} value={c.score == null ? 'na' : String(c.score)}
          onValueChange={(v) => v && onChange({ score: v === 'na' ? null : Number(v) })}>
          {SCORES.map((s) => <ToggleGroupItem key={s} value={s} aria-label={s === 'na' ? t.na : `${s} / 5`}>{s === 'na' ? t.na : s}</ToggleGroupItem>)}
        </ToggleGroup>
        <label className="weight">
          <span>{t.weight}</span>
          <Slider className="w-36" min={0} max={40} step={5} value={[w]} aria-label={`${t.weight}, ${c.name}`}
            onValueChange={([v]) => onChange({ weight: v / 100 })} />
          <output>{pct(study.lang, c.weight)}</output>
          {c.weight !== baseWeight && <span className="crit-weight">{t.inBrief} {pct(study.lang, baseWeight)}</span>}
        </label>
      </div>
      <div className="evidence">
        <span>{t.evidence}</span>
        <span className="evbar" aria-hidden>
          <i className="h" style={{ width: `${(n.high / total) * 100}%` }} />
          <i className="m" style={{ width: `${(n.medium / total) * 100}%` }} />
          <i className="l" style={{ width: `${(n.low / total) * 100}%` }} />
        </span>
        <span>{n.high} {t.high}, {n.medium} {t.medium}, {n.low} {t.low}</span>
      </div>
      <Collapsible>
        <CollapsibleTrigger className="disclose"><ChevronRight aria-hidden className="size-4" />{t.showRationale}</CollapsibleTrigger>
        <CollapsibleContent className="crit-body">
          <p>{c.rationale}</p>
          {c.condition && <p><b>{t.condition}.</b> {c.condition}</p>}
          <div className="fids">{c.fact_ids.map((id) => <FactId key={id} id={id} />)}</div>
        </CollapsibleContent>
      </Collapsible>
    </div>
  )
}
