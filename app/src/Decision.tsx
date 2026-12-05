import { useState } from 'react'
import { ChevronRight, RotateCcw } from 'lucide-react'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { Slider } from '@/components/ui/slider'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import type { Criterion } from './data'
import { decide, recKey } from './decide'
import { EvidenceFlow } from './EvidenceFlow'
import { Flip } from './Flip'
import { Globe } from './Globe'
import { FactId, fmt, pct, useStudy } from './study'

const SCORES = ['1', '2', '3', '4', '5', 'na']
const band = (s: number | null) => (s == null ? 'mid' : s >= 4 ? 'hi' : s <= 2 ? 'lo' : 'mid')

export function Decision({ goTo }: { goTo: (view: 'gaps') => void }) {
  const { study, t } = useStudy()
  const base = study.decision.criteria
  const [crit, setCrit] = useState<Criterion[]>(() => base.map((c) => ({ ...c })))
  const [openId, setOpenId] = useState<string | null>(null)
  const th = study.decision.thresholds
  const d = decide(crit, th)
  const changed = crit.some((c, i) => c.score !== base[i].score || c.weight !== base[i].weight)
  const set = (i: number, patch: Partial<Criterion>) => setCrit((cs) => cs.map((c, j) => (j === i ? { ...c, ...patch } : c)))
  const why = d.rule === 'breaker' ? `${t.breaker}${t.colon}${d.breakers.map((c) => c.name).join(', ')}.`
    : d.rule === 'go' ? t.ruleGo : d.rule === 'cond' ? t.ruleCond(fmt(study.lang, th.conditional)) : t.ruleNo(fmt(study.lang, th.conditional))
  const lit = Math.round(d.score * 10)
  const byCrit = Object.fromEntries(base.map((c) => [c.id, c]))
  const conditions = study.decision.drivers.map((id) => byCrit[id]).filter((c) => c?.condition).slice(0, 3)

  const focus = (id: string) => {
    setOpenId(id)
    const el = document.getElementById(`crit-${id}`)
    if (!el) return
    el.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' })
    el.removeAttribute('data-flash'); void el.offsetWidth; el.setAttribute('data-flash', '')
  }

  return (
    <>
      <div className="grid-hero">
        <section className="card" aria-live="polite" aria-label={t.recs[d.rec]}>
          <div className="context">
            <span className="tag">{study.request.sector}</span>
            <span className="tag">{t.intent[study.request.intent] ?? study.request.intent}</span>
          </div>
          <h2 className="verdict-rec" data-r={recKey(d.rec)}>{t.recs[d.rec]}</h2>
          <p className="score">{fmt(study.lang, Math.round(d.score * 100) / 100)}<small>{t.weighted}</small></p>
          <div className="meter" aria-hidden>
            <div className="cells">{Array.from({ length: 50 }, (_, i) =>
              <i key={i} style={{ '--i': i } as React.CSSProperties} data-on={i < lit ? '' : undefined} />)}</div>
            <span className="tick" style={{ left: `${(th.conditional / 5) * 100}%` }}><span>{t.thresholdCond} {fmt(study.lang, th.conditional)}</span></span>
            <span className="tick" data-edge="end" style={{ left: `${(th.go / 5) * 100}%` }}><span>{t.thresholdGo} {fmt(study.lang, th.go)}</span></span>
          </div>
          <p className="why">{why}</p>
          <div className="sim-line">
            {changed && <span>{t.changed}</span>}
            <button type="button" className="btn" disabled={!changed} onClick={() => setCrit(base.map((c) => ({ ...c })))}>
              <RotateCcw aria-hidden className="size-3.5" />{t.reset}
            </button>
          </div>
        </section>

        <section className="card" aria-labelledby="cond-h">
          <h2 id="cond-h" className="card-title">{t.conditions}</h2>
          <ol className="conds">
            {conditions.map((c) => (
              <li className="cond" key={c.id}>
                <button type="button" onClick={() => focus(c.id)}><b>{c.name}</b><span>{c.condition}</span></button>
              </li>
            ))}
          </ol>
        </section>
      </div>

      <Flip crit={crit} onScore={(i, score) => set(i, { score })} />

      <div className="grid-two">
        <section className="card" aria-labelledby="chart-h">
          <h2 id="chart-h" className="card-title">{t.chart}</h2>
          <div className="bars">
            {crit.map((c) => (
              <button type="button" key={c.id} data-id={c.id} className="bar-row" onClick={() => focus(c.id)}
                aria-label={`${c.name}, ${c.score ?? t.na} / 5`}>
                <span className="bar-name">{c.name}</span>
                <span className="bar-track"><span className="bar-fill" data-s={band(c.score)}
                  style={{ transform: `scaleX(${(c.score ?? 0) / 5})` }} /></span>
                <span className="bar-score">{c.score ?? t.na}</span>
              </button>
            ))}
          </div>
          <p className="legend">{t.chartLegend}</p>
        </section>

        <div className="stack">
        <section className="card" aria-labelledby="ev-h">
          <h2 id="ev-h" className="card-title">{t.evidenceTitle}</h2>
          <dl className="stats">
            <dt>{t.nfacts}</dt><dd>{study.facts.length}</dd>
            <dt>{t.verified}</dt><dd>{pct(study.lang, study.metrics.share_quotes_verified ?? 0)}</dd>
            <dt>{t.coverage}</dt><dd>{pct(study.lang, d.coverage)}</dd>
            <dt>{t.gapsCount}</dt><dd><button type="button" onClick={() => goTo('gaps')}>{study.gaps.length}</button></dd>
            <dt>{t.contraCount}</dt><dd><button type="button" onClick={() => goTo('gaps')}>{study.contradictions.length}</button></dd>
          </dl>
        </section>
        {study.geo && <Globe />}
        </div>
      </div>

      <EvidenceFlow />

      <section aria-labelledby="sim-h">
        <div className="sim-head">
          <h2 id="sim-h">{t.simulator}</h2>
          <p>{t.criteriaHint}</p>
        </div>
        {crit.map((c, i) => (
          <CriterionRow key={c.id} c={c} baseWeight={base[i].weight} open={openId === c.id}
            onOpenChange={(o) => setOpenId(o ? c.id : null)} onChange={(p) => set(i, p)} />
        ))}
        <p className="note">{t.note}</p>
      </section>
    </>
  )
}

function CriterionRow({ c, baseWeight, open, onOpenChange, onChange }: {
  c: Criterion; baseWeight: number; open: boolean; onOpenChange: (o: boolean) => void; onChange: (p: Partial<Criterion>) => void
}) {
  const { study, t, byId } = useStudy()
  const n = { high: 0, medium: 0, low: 0 }
  c.fact_ids.forEach((id) => byId[id] && n[byId[id].confidence]++)
  const total = n.high + n.medium + n.low || 1
  const w = Math.round(c.weight * 100)

  return (
    <div className="crit" id={`crit-${c.id}`}>
      <div className="crit-top">
        <h3 className="crit-name">{c.name}</h3>
        {c.dealbreaker && <span className="crit-flag">{t.dealbreaker}</span>}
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
          {c.weight !== baseWeight && <span className="was">{t.inBrief} {pct(study.lang, baseWeight)}</span>}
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
      <Collapsible open={open} onOpenChange={onOpenChange}>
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
