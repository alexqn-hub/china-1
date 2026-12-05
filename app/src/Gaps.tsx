import type { Study } from './data'
import { FactId, useStudy } from './study'

export function Gaps() {
  const { study, t } = useStudy()
  const affects = (sec: string) => study.decision.criteria.filter((c) => c.sections?.includes(sec)).map((c) => c.name).join(', ')
  const bySection: Record<string, Study['gaps']> = {}
  for (const g of study.gaps) (bySection[g.section] ??= []).push(g)
  return (
    <div className="gaps">
      <p className="view-intro">{t.gapsIntro(study.gaps.length, study.contradictions.length)}</p>
      <section aria-labelledby="gaps-h">
        <h2 id="gaps-h" className="block-title">{t.notfound}</h2>
        {Object.entries(bySection).map(([s, gaps]) => (
          <div key={s}>
            <h3>{study.sections[s] ?? s}{affects(s) && <span className="gap-aff">{t.affects} {affects(s)}</span>}</h3>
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
        <h2 id="contra-h" className="block-title">{t.contradictions}</h2>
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
