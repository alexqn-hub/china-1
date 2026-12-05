import { useState } from 'react'
import { ChevronRight } from 'lucide-react'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import type { Confidence } from './data'
import { decide, recKey } from './decide'
import { FlipMap, Paths } from './Flip'
import { Globe } from './Globe'
import { Pips, fmt, strength, useStudy } from './study'

export const pos = (x: number) => `${((x - 1) / 4) * 100}%`

export function Decision({ theme }: { theme: string }) {
  const { study, t, byId, crit, openCrit } = useStudy()
  const base = study.decision.criteria
  const th = study.decision.thresholds
  const d = decide(crit, th)
  const ev = strength(study, byId)
  const byCrit = Object.fromEntries(crit.map((c) => [c.id, c]))
  const conditions = study.decision.drivers.map((id) => byCrit[id]).filter((c) => c?.condition).slice(0, 3)
  const [grid, setGrid] = useState(false)

  return (
    <>
      <section className="answer" aria-live="polite" aria-label={t.recs[d.rec]}>
        <div>
          <h2 className="verdict" data-r={recKey(d.rec)}>{t.recs[d.rec]}</h2>
          {study.answer && <p className="answer-text">{study.answer}</p>}
        </div>
        <dl className="answer-side">
          <div>
            <dt>{t.scoreLabel}</dt>
            <dd>
              <span className="big-num">{fmt(study.lang, Math.round(d.score * 100) / 100)}</span> <span className="unit">{t.outOf}</span>
              <span className="scale" aria-hidden>
                <span className="scale-band" data-r="NOGO" style={{ left: 0, width: pos(th.conditional) }} />
                <span className="scale-band" data-r="COND" style={{ left: pos(th.conditional), width: `calc(${pos(th.go)} - ${pos(th.conditional)})` }} />
                <span className="scale-band" data-r="GO" style={{ left: pos(th.go), right: 0 }} />
                <span className="scale-dot" style={{ left: pos(Math.max(1, d.score)) }} />
              </span>
              <span className="scale-legend" aria-hidden>
                <span style={{ left: pos(th.conditional) }}>{fmt(study.lang, th.conditional)}</span>
                <span style={{ left: pos(th.go) }}>{fmt(study.lang, th.go)}</span>
              </span>
            </dd>
          </div>
          <div>
            <dt>{t.strength}</dt>
            <dd><span className="level" data-l={ev.level}>{t.levels[ev.level]}</span><span className="small">{t.strengthText(ev.high, ev.medium, ev.low)}</span></dd>
          </div>
        </dl>
      </section>

      <section className="sect" aria-labelledby="cond-h">
        <h2 id="cond-h" className="block-title">{t.condTitle}</h2>
        <ol className="conds">
          {conditions.map((c) => (
            <li key={c.id}>
              <button type="button" onClick={() => openCrit(c.id)}><b>{c.name}</b><span>{c.condition}</span></button>
            </li>
          ))}
        </ol>
      </section>

      <section className="sect" aria-labelledby="flip-h">
        <h2 id="flip-h" className="block-title">{t.flipTitle}</h2>
        <Paths />
        <Collapsible open={grid} onOpenChange={setGrid}>
          <CollapsibleTrigger className="disclose"><ChevronRight aria-hidden className="size-4" />{t.flipShow}</CollapsibleTrigger>
          <CollapsibleContent><FlipMap /></CollapsibleContent>
        </Collapsible>
      </section>

      <section className="sect" aria-labelledby="crit-h">
        <h2 id="crit-h" className="block-title">{t.critTitle(crit.length)}</h2>
        <p className="block-hint">{t.critHint}</p>
        <ul className="dots">
          <li className="dots-head" aria-hidden>
            <span /><span className="dots-axis">{[1, 2, 3, 4, 5].map((s) => <i key={s} style={{ left: pos(s) }}>{s}</i>)}</span>
            <span>{t.weightShort}</span><span>{t.evidence}</span>
          </li>
          {crit.map((c, i) => {
            const was = base[i].score
            return (
              <li key={c.id}>
                <button type="button" className="dot-row" data-id={c.id} onClick={() => openCrit(c.id)}
                  aria-label={`${c.name}, ${c.score ?? t.na} / 5${c.dealbreaker ? `, ${t.dealbreaker}` : ''}`}>
                  <span className="dot-name">{c.name}{c.dealbreaker && <small>{t.dealbreaker}</small>}</span>
                  <span className="dot-track">
                    {was != null && was !== c.score && <i className="dot ghost" style={{ left: pos(was) }} />}
                    {c.score != null && <i className="dot" data-s={c.score >= 4 ? 'hi' : c.score <= 2 ? 'lo' : 'mid'} style={{ left: pos(c.score) }} />}
                  </span>
                  <span className="dot-w">{Math.round(c.weight * 100)}{study.lang === 'fr' ? ' %' : '%'}</span>
                  <span className="dot-ev"><Pips c={evidenceOf(c.fact_ids.map((id) => byId[id]?.confidence).filter(Boolean))} /></span>
                </button>
              </li>
            )
          })}
        </ul>
      </section>

      {study.geo && (
        <section className="sect" aria-labelledby="hubs-h">
          <h2 id="hubs-h" className="block-title">{t.hubsTitle}</h2>
          <Globe key={theme} />
        </section>
      )}
    </>
  )
}

/** A criterion's evidence at a glance: the confidence most of its facts reach. */
export function evidenceOf(cs: Confidence[]): Confidence {
  const n = { high: 0, medium: 0, low: 0 }
  cs.forEach((c) => n[c]++)
  return n.high >= cs.length / 2 ? 'high' : n.high + n.medium >= cs.length / 2 ? 'medium' : 'low'
}
