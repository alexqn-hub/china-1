import { useState } from 'react'
import type { Confidence } from './data'
import { FactId, useStudy } from './study'

const TYPES = ['official', 'intl_org', 'industry_body', 'company', 'consultancy', 'press', 'other']
const CONF: Confidence[] = ['high', 'medium', 'low']
const W = 900, PAD = 6, GAP = 10, X0 = 210, X1 = W - 310, NODE = 10

type Sel = { side: 'type' | 'crit'; id: string } | null

/** Where each criterion's evidence comes from: source types on the left, criteria on the right, ribbons per fact. */
export function EvidenceFlow() {
  const { study, t, byId } = useStudy()
  const [hover, setHover] = useState<Sel>(null)
  const [pick, setPick] = useState<Sel>(null)
  const sel = hover ?? pick

  const crits = study.decision.criteria
  const links = crits.flatMap((c) => c.fact_ids.filter((id) => byId[id]).map((id) => ({ crit: c.id, id, type: byId[id].source_type, conf: byId[id].confidence })))
  const types = TYPES.filter((ty) => links.some((l) => l.type === ty))
  const n = links.length
  const H = Math.max(320, crits.length * 40)
  const unit = (H - PAD * 2 - GAP * (Math.max(types.length, crits.length) - 1)) / n

  const stack = (keys: string[], count: (k: string) => number) => {
    const total = keys.reduce((a, k) => a + count(k) * unit, 0) + GAP * (keys.length - 1)
    let y = (H - total) / 2
    return Object.fromEntries(keys.map((k) => { const h = count(k) * unit; const r = { y, h }; y += h + GAP; return [k, r] }))
  }
  const left = stack(types, (k) => links.filter((l) => l.type === k).length)
  const right = stack(crits.map((c) => c.id), (k) => links.filter((l) => l.crit === k).length)

  const order = (a: (typeof links)[0], b: (typeof links)[0]) => CONF.indexOf(a.conf) - CONF.indexOf(b.conf)
  const lo = Object.fromEntries(types.map((k) => [k, left[k].y]))
  const ro = Object.fromEntries(crits.map((c) => [c.id, right[c.id].y]))
  const ribbons = [...links]
    .sort((a, b) => types.indexOf(a.type) - types.indexOf(b.type) || crits.findIndex((c) => c.id === a.crit) - crits.findIndex((c) => c.id === b.crit) || order(a, b))
    .map((l) => { const y0 = lo[l.type]; lo[l.type] += unit; return { ...l, y0 } })
    .sort((a, b) => crits.findIndex((c) => c.id === a.crit) - crits.findIndex((c) => c.id === b.crit) || types.indexOf(a.type) - types.indexOf(b.type) || order(a, b))
    .map((l) => { const y1 = ro[l.crit]; ro[l.crit] += unit; return { ...l, y1 } })

  const on = (l: { type: string; crit: string }) => !sel || (sel.side === 'type' ? l.type === sel.id : l.crit === sel.id)
  const mx = (X0 + NODE + X1) / 2
  const ribbon = (y0: number, y1: number) =>
    `M${X0 + NODE},${y0}C${mx},${y0} ${mx},${y1} ${X1},${y1}V${y1 + unit}C${mx},${y1 + unit} ${mx},${y0 + unit} ${X0 + NODE},${y0 + unit}Z`

  const node = (side: 'type' | 'crit', id: string) => ({
    tabIndex: 0, role: 'button', 'aria-pressed': pick?.side === side && pick.id === id,
    onPointerEnter: () => setHover({ side, id }), onPointerLeave: () => setHover(null),
    onFocus: () => setHover({ side, id }), onBlur: () => setHover(null),
    onClick: () => setPick(pick?.side === side && pick.id === id ? null : { side, id }),
    onKeyDown: (e: React.KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setPick(pick?.side === side && pick.id === id ? null : { side, id }) } },
  })

  const listed = pick ? [...new Set(links.filter(on).map((l) => l.id))] : []
  const pickName = pick ? (pick.side === 'type' ? t.stype[pick.id] : crits.find((c) => c.id === pick.id)?.name) : ''

  return (
    <section className="sect flow-block" aria-labelledby="flow-h">
      <h2 id="flow-h" className="block-title">{t.flowTitle}</h2>
      <div className="flow-wrap">
        <svg className="flow" viewBox={`0 0 ${W} ${H}`} role="group" aria-label={t.flowLabel(n)}>
          <g aria-hidden>
            {ribbons.map((r, i) => <path key={i} d={ribbon(r.y0, r.y1)} data-c={r.conf} data-dim={on(r) ? undefined : ''} />)}
          </g>
          {types.map((k) => (
            <g key={k} className="fnode" {...node('type', k)} aria-label={`${t.stype[k]}, ${links.filter((l) => l.type === k).length}`}>
              <rect x={X0} y={left[k].y} width={NODE} height={left[k].h} rx={2} />
              <text x={X0 - 10} y={left[k].y + left[k].h / 2} textAnchor="end" dominantBaseline="middle">
                {t.stype[k]} <tspan className="fcount">{links.filter((l) => l.type === k).length}</tspan>
              </text>
            </g>
          ))}
          {crits.map((c) => (
            <g key={c.id} className="fnode" {...node('crit', c.id)} aria-label={`${c.name}, ${links.filter((l) => l.crit === c.id).length}`}>
              <rect x={X1} y={right[c.id].y} width={NODE} height={right[c.id].h} rx={2} />
              <text x={X1 + NODE + 10} y={right[c.id].y + right[c.id].h / 2} dominantBaseline="middle">
                {c.name.length > 42 ? `${c.name.slice(0, 41)}…` : c.name} <tspan className="fcount">{links.filter((l) => l.crit === c.id).length}</tspan>
              </text>
            </g>
          ))}
        </svg>
      </div>
      <p className="legend fmap-key">
        {CONF.map((c) => <span key={c}><i data-c={c} />{t.conf} {t[c]}</span>)}
      </p>
      <p className="legend">{pick ? `${pickName}${t.colon}${t.shown(listed.length)}` : t.flowHint}</p>
      {pick && <div className="fids flow-facts">{listed.map((id) => <FactId key={id} id={id} />)}</div>}
    </section>
  )
}
