import { decide, recKey } from './decide'
import { flipGrid, shortestPath, type Step } from './sensitivity'
import { useStudy } from './study'

export function Paths() {
  const { study, t, crit } = useStudy()
  const th = study.decision.thresholds
  const now = decide(crit, th).rec
  return (
    <div className="paths">
      <Path title={t.toGo} rec="GO" steps={shortestPath(crit, th, 'GO')} current={now === 'GO'} />
      <Path title={t.toNoGo} rec="NO-GO" steps={shortestPath(crit, th, 'NO-GO')} current={now === 'NO-GO'} />
    </div>
  )
}

function Path({ title, rec, steps, current }: { title: string; rec: 'GO' | 'NO-GO'; steps: Step[] | null; current: boolean }) {
  const { t, openCrit } = useStudy()
  const points = steps?.reduce((a, s) => a + Math.abs(s.to - s.from), 0) ?? 0
  return (
    <div className="path" data-r={recKey(rec)}>
      <h3>{title}</h3>
      {current ? <p>{t.pathHere}</p>
        : !steps ? <p>{t.pathNone}</p>
        : (
          <>
            <p>{t.pathSum(points, steps.length)}</p>
            <ol>
              {steps.map((s) => (
                <li key={s.id}>
                  <button type="button" onClick={() => openCrit(s.id)}>
                    <span>{s.name}</span>
                    <b>{s.from} <span aria-hidden>→</span><span className="sr-only">{t.to}</span> {s.to}</b>
                  </button>
                </li>
              ))}
            </ol>
          </>
        )}
    </div>
  )
}

export function FlipMap() {
  const { study, t, crit, setScore } = useStudy()
  const grid = flipGrid(crit, study.decision.thresholds)
  return (
    <div className="fmap-wrap">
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
                    aria-label={`${c.name}, ${j + 1} / 5${t.colon}${t.recs[rec]}`} onClick={() => setScore(c.id, { score: j + 1 })} />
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
  )
}
