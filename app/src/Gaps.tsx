import type { Study } from './data'
import { FactId, useStudy } from './study'

export function Gaps() {
  const { study, t } = useStudy()
  const bySection: Record<string, Study['gaps']> = {}
  for (const g of study.gaps) (bySection[g.section] ??= []).push(g)
  return (
    <div className="gaps">
      <section aria-labelledby="gaps-h">
        <h2 id="gaps-h">{t.notfound}</h2>
        {Object.entries(bySection).map(([s, gaps]) => (
          <div key={s}>
            <h3>{s}, {study.sections[s] ?? ''}</h3>
            {gaps.map((g) => (
              <div className="gap" key={g.question_id}>
                <p>{g.question}</p>
                <p>{g.note}</p>
                {g.searched.length > 0 && (
                  <p className="searched">{t.searched} {g.searched.slice(0, 3).map((s, i) => <span key={i}>{i > 0 && '; '}<q>{s}</q></span>)}</p>
                )}
              </div>
            ))}
          </div>
        ))}
      </section>
      <section aria-labelledby="contra-h">
        <h2 id="contra-h">{t.contradictions}</h2>
        {study.contradictions.length === 0 ? <p className="gap">{t.noContradiction}</p> : study.contradictions.map((c, i) => (
          <div className="gap" key={i}>
            <p>{c.metric.replaceAll('_', ' ')}{c.period ? `, ${c.period}` : ''}</p>
            <p>{c.values.join('; ')}</p>
            <div className="fids">{c.fact_ids.map((id) => <FactId key={id} id={id} />)}</div>
          </div>
        ))}
      </section>
    </div>
  )
}
