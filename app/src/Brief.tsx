import { useRef, useState } from 'react'
import { Pips, useStudy } from './study'

/**
 * The study's own text. A citation previews its fact on hover or focus, next to the sentence it backs;
 * a click opens the full fact with its quote.
 */
export function Brief() {
  const { study, t, byId, open } = useStudy()
  const [peek, setPeek] = useState<{ id: string; x: number; y: number } | null>(null)
  const wrap = useRef<HTMLDivElement>(null)

  const show = (target: EventTarget) => {
    const a = (target as HTMLElement).closest?.('sup.cite a')
    const id = a?.textContent?.trim()
    if (!a || !id || !byId[id]) return
    const r = a.getBoundingClientRect(), w = wrap.current!.getBoundingClientRect()
    setPeek({ id, x: Math.min(r.left - w.left, w.width - 320), y: r.bottom - w.top + 8 })
  }
  const f = peek ? byId[peek.id] : null

  return (
    <div className="brief-wrap" ref={wrap} onPointerLeave={() => setPeek(null)}>
      <article className="brief" dangerouslySetInnerHTML={{ __html: study.briefHtml }}
        onPointerOver={(e) => (e.target as HTMLElement).closest('sup.cite a') ? show(e.target) : setPeek(null)}
        onFocus={(e) => show(e.target)} onBlur={() => setPeek(null)}
        onClick={(e) => {
          const a = (e.target as HTMLElement).closest('sup.cite a')
          if (a) { e.preventDefault(); setPeek(null); open(a.textContent!.trim()) }
        }} />
      {f && peek && (
        <div className="peek" role="tooltip" style={{ left: Math.max(0, peek.x), top: peek.y }}>
          <p className="peek-claim">{f.claim}</p>
          <p className="peek-meta"><Pips c={f.confidence} />{f.publisher}{f.source_date ? `, ${f.source_date}` : ''}</p>
          <p className="peek-hint">{t.seeFact}, {f.id}</p>
        </div>
      )}
    </div>
  )
}
