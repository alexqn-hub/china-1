import { useState } from 'react'
import { Link2, RotateCcw } from 'lucide-react'
import { decide, recKey } from './decide'
import { useStudy } from './study'

/** Shown while the scores or weights differ from the brief: what changed, the verdict it gives, and a link to share it. */
export function ScenarioBar({ onReset }: { onReset: () => void }) {
  const { study, t, crit, openCrit } = useStudy()
  const [copied, setCopied] = useState(false)
  const base = study.decision.criteria
  const changed = crit.filter((c, i) => c.score !== base[i].score || c.weight !== base[i].weight)
  if (!changed.length) return null
  const th = study.decision.thresholds
  const was = decide(base, th).rec
  const now = decide(crit, th).rec

  const copy = async () => {
    try { await navigator.clipboard.writeText(location.href); setCopied(true); setTimeout(() => setCopied(false), 2000) } catch { /* clipboard refused */ }
  }

  return (
    <aside className="scenario" aria-label={t.scenario}>
      <div className="container">
        <span className="sc-title">{t.scenario}, {t.changes(changed.length)}</span>
        <ul className="sc-changes">
          {changed.map((c) => {
            const b = base.find((x) => x.id === c.id)!
            return (
              <li key={c.id}><button type="button" onClick={() => openCrit(c.id)}>{c.name}
                <b>{b.score ?? t.na} → {c.score ?? t.na}{c.weight !== b.weight ? `, ${t.weightShort} ${Math.round(b.weight * 100)} → ${Math.round(c.weight * 100)}` : ''}</b>
              </button></li>
            )
          })}
        </ul>
        <span className="sc-verdict"><span>{t.vsBrief} <b data-r={recKey(was)}>{t.recs[was]}</b></span><span>{t.scenario} <b data-r={recKey(now)}>{t.recs[now]}</b></span></span>
        <span className="sc-actions">
          <button type="button" className="btn" onClick={copy}><Link2 aria-hidden className="size-4" /><span aria-live="polite">{copied ? t.copied : t.copyLink}</span></button>
          <button type="button" className="btn" onClick={onReset}><RotateCcw aria-hidden className="size-4" />{t.reset}</button>
        </span>
      </div>
    </aside>
  )
}
