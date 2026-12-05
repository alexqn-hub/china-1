import type { Criterion } from './data'
import { decide, recKey } from './decide'
import { flipGrid, shortestPath, type Step } from './sensitivity'
import { useStudy } from './study'

export function Flip({ crit, onScore }: { crit: Criterion[]; onScore: (i: number, s: number) => void }) {
  const { study, t } = useStudy()
  const th = study.decision.thresholds
  const now = decide(crit, th).rec
  const grid = flipGrid(crit, th)
  const toGo = shortestPath(crit, th, 'GO')
  const toNo = shortestPath(crit, th, 'NO-GO')

  return (
    <section className="card flip" aria-labelledby="flip-h">
      <h2 id="flip-h" className="card-title">{t.flipTitle}</h2>
      <div className="flip-grid">
        <div className="paths">
          <Path title={t.toGo} rec="GO" steps={toGo} current={now === 'GO'} />
          <Path title={t.toNoGo} rec="NO-GO" steps={toNo} current={now === 'NO-GO'} />
        </div>
        <div>
          <table className="fmap">
            <caption className="sr-only">{t.flipLegend}</caption>
            <thead><tr><th scope="col"><span className="sr-only">{t.criteria}</span></th>
              {[1, 2, 3, 4, 5].map((s) => <th key={s} scope="col">{s}</th>)}</tr></thead>
            <tbody>
              {crit.map((c, i) => (
                <tr key={c.id}>
                  <th scope="row">{c.name}</th>
                  {grid[i].map((rec, j) => (
                    <td key={j}>
                      <button type="button" data-r={recKey(rec)} aria-current={c.score === j + 1 || undefined}
                        aria-label={`${c.name}, ${j + 1} / 5${t.colon}${t.recs[rec]}`} onClick={() => onScore(i, j + 1)} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          <p className="legend fmap-key">
            {(['GO', 'GO UNDER CONDITIONS', 'NO-GO'] as const).map((r) => <span key={r}><i data-r={recKey(r)} />{t.recs[r]}</span>)}
          </p>
          <p className="legend">{t.flipLegend}</p>
        </div>
      </div>
    </section>
  )
}

function Path({ title, rec, steps, current }: { title: string; rec: 'GO' | 'NO-GO'; steps: Step[] | null; current: boolean }) {
  const { t } = useStudy()
  const points = steps?.reduce((a, s) => a + Math.abs(s.to - s.from), 0) ?? 0
  return (
    <div className="path" data-r={recKey(rec)}>
      <h3>{title}</h3>
      {current ? <p>{t.pathHere}</p>
        : !steps ? <p>{t.pathNone}</p>
        : (
          <>
            <p className="path-sum">{t.pathSum(points, steps.length)}</p>
            <ol>
              {steps.map((s) => (
                <li key={s.id}><span>{s.name}</span><b>{s.from} <span aria-hidden>→</span><span className="sr-only">{t.to}</span> {s.to}</b></li>
              ))}
            </ol>
          </>
        )}
    </div>
  )
}
