import { useEffect, useState } from 'react'
import { Dialog as D } from 'radix-ui'
import { ChevronLeft, ChevronRight, X } from 'lucide-react'
import type { Fact } from './data'
import { decide, recKey } from './decide'
import { shortestPath } from './sensitivity'
import { fmt, useStudy } from './study'

const rank = (f: Fact) => ({ high: 0, medium: 1, low: 2 })[f.confidence] * 4 + ({ exact: 0, close: 1, unverified: 2, absent: 3 })[f.verification.quote]

/** The study as a client deck: one idea per slide, arrows to move, Escape to leave. */
export function Deck({ open, setOpen }: { open: boolean; setOpen: (o: boolean) => void }) {
  const { study, t, byId } = useStudy()
  const [i, setI] = useState(0)
  const r = study.request
  const d = study.decision
  const crit = d.criteria
  const verdict = decide(crit, d.thresholds)
  const byCrit = Object.fromEntries(crit.map((c) => [c.id, c]))
  const conditions = d.drivers.map((id) => byCrit[id]).filter((c) => c?.condition).slice(0, 3)
  const toGo = shortestPath(crit, d.thresholds, 'GO')
  const toNo = shortestPath(crit, d.thresholds, 'NO-GO')
  const keyFacts = [...crit].sort((a, b) => b.weight - a.weight).flatMap((c) => {
    const best = c.fact_ids.map((id) => byId[id]).filter(Boolean).sort((a, b) => rank(a) - rank(b))[0]
    return best ? [{ c, f: best }] : []
  }).slice(0, 4)
  const next = crit.filter((c) => c.condition && (c.score ?? 0) <= 3)
  const title = `${t.intent[r.intent] ?? r.intent} ${t.inCountry(r.country)}`

  const slides = [
    <div className="sl sl-cover" key="cover">
      <div className="context"><span className="tag">{r.sector}</span><span className="tag">{r.country}</span></div>
      <h2 className="sl-big">{title}</h2>
      {r.question && <p className="sl-lead">{r.question}</p>}
      <p className="sl-small">{r.company_profile}</p>
    </div>,
    <div className="sl" key="verdict">
      <h2 className="sl-title">{t.sVerdict}</h2>
      <p className="verdict-rec sl-verdict" data-r={recKey(verdict.rec)}>{t.recs[verdict.rec]}</p>
      <p className="sl-lead">{t.sScore(fmt(study.lang, Math.round(verdict.score * 100) / 100), fmt(study.lang, d.thresholds.go))}</p>
    </div>,
    <div className="sl" key="cond">
      <h2 className="sl-title">{t.conditions}</h2>
      <ol className="sl-list">{conditions.map((c) => <li key={c.id}><b>{c.name}</b><span>{c.condition}</span></li>)}</ol>
    </div>,
    <div className="sl" key="crit">
      <h2 className="sl-title">{t.chart}</h2>
      <div className="bars sl-bars">
        {crit.map((c) => (
          <div key={c.id} className="bar-row" role="img" aria-label={`${c.name}, ${c.score ?? t.na} / 5`}>
            <span className="bar-name">{c.name}</span>
            <span className="bar-track"><span className="bar-fill" data-s={c.score == null ? 'mid' : c.score >= 4 ? 'hi' : c.score <= 2 ? 'lo' : 'mid'}
              style={{ transform: `scaleX(${(c.score ?? 0) / 5})` }} /></span>
            <span className="bar-score">{c.score ?? t.na}</span>
          </div>
        ))}
      </div>
    </div>,
    <div className="sl" key="flip">
      <h2 className="sl-title">{t.flipTitle}</h2>
      <div className="sl-two">
        {([[t.toGo, toGo, 'GO'], [t.toNoGo, toNo, 'NOGO']] as const).map(([h, steps, k]) => (
          <div key={k} className="path" data-r={k}>
            <h3>{h}</h3>
            {!steps ? <p>{t.pathNone}</p> : steps.length === 0 ? <p>{t.pathHere}</p> : (
              <ol>{steps.map((s) => <li key={s.id}><span>{s.name}</span><b>{s.from} <span aria-hidden>→</span><span className="sr-only">{t.to}</span> {s.to}</b></li>)}</ol>
            )}
          </div>
        ))}
      </div>
    </div>,
    <div className="sl" key="facts">
      <h2 className="sl-title">{t.sKey}</h2>
      <ul className="sl-facts">
        {keyFacts.map(({ c, f }) => (
          <li key={f.id}>
            <span className="sl-small">{c.name}</span>
            <q>{f.claim}</q>
            <span className="sl-src">{f.publisher}{f.source_date ? `, ${f.source_date}` : ''}<span className="conf" data-c={f.confidence}>{t[f.confidence]}</span></span>
          </li>
        ))}
      </ul>
    </div>,
    <div className="sl" key="gaps">
      <h2 className="sl-title">{t.sUnknown}</h2>
      <p className="sl-mid">{t.sGaps(study.gaps.length, study.contradictions.length)}</p>
      <ul className="sl-list sl-plain">{study.gaps.slice(0, 3).map((g) => <li key={g.question_id}><span>{g.question}</span></li>)}</ul>
    </div>,
    <div className="sl" key="next">
      <h2 className="sl-title">{t.sNext}</h2>
      <ol className="sl-list sl-dense">{next.map((c) => <li key={c.id}><b>{c.name}</b><span>{c.condition}</span></li>)}</ol>
    </div>,
  ]
  const n = slides.length
  const go = (k: number) => setI(Math.max(0, Math.min(n - 1, k)))

  useEffect(() => { if (open) setI(0) }, [open])
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (['ArrowRight', 'PageDown', ' '].includes(e.key)) { e.preventDefault(); setI((k) => Math.min(n - 1, k + 1)) }
      if (['ArrowLeft', 'PageUp'].includes(e.key)) { e.preventDefault(); setI((k) => Math.max(0, k - 1)) }
      if (e.key === 'Home') setI(0)
      if (e.key === 'End') setI(n - 1)
    }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [open, n])

  return (
    <D.Root open={open} onOpenChange={setOpen}>
      <D.Portal>
        <D.Content className="deck" aria-describedby="deck-hint">
          <D.Title className="sr-only">{t.deckLabel}, {title}</D.Title>
          <p id="deck-hint" className="sr-only">{t.deckHint}</p>
          <div className="deck-top">
            <span className="wordmark"><i aria-hidden />mebrief</span>
            <span className="deck-count" aria-live="polite">{i + 1} / {n}</span>
            <D.Close className="deck-btn" aria-label={t.close}><X aria-hidden className="size-4" /></D.Close>
          </div>
          <div className="deck-stage">
            {slides.map((s, k) => <section key={k} className="deck-slide" data-on={k === i ? '' : undefined} aria-hidden={k !== i} inert={k !== i}>{s}</section>)}
          </div>
          <div className="deck-nav">
            <button type="button" className="deck-btn" onClick={() => go(i - 1)} disabled={i === 0} aria-label={t.prev}><ChevronLeft aria-hidden className="size-4" /></button>
            <div className="deck-dots">{slides.map((_, k) => (
              <button type="button" key={k} aria-label={`${k + 1} / ${n}`} aria-current={k === i || undefined} onClick={() => go(k)} />
            ))}</div>
            <button type="button" className="deck-btn" onClick={() => go(i + 1)} disabled={i === n - 1} aria-label={t.next}><ChevronRight aria-hidden className="size-4" /></button>
          </div>
        </D.Content>
      </D.Portal>
    </D.Root>
  )
}
