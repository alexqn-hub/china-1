import type { Criterion, Recommendation, Study } from './data'
import { decide } from './decide'

type Th = Study['decision']['thresholds']
export type Step = { id: string; name: string; from: number; to: number }

/** Verdict for each score 1 to 5 of one criterion, the others held where they are. */
export function flipGrid(crit: Criterion[], th: Th): Recommendation[][] {
  return crit.map((_, i) => [1, 2, 3, 4, 5].map((s) => decide(crit.map((c, j) => (j === i ? { ...c, score: s } : c)), th).rec))
}

/**
 * Smallest set of score changes that reaches the target verdict, moving scores only up (GO) or only down (NO-GO).
 * Minimises the points moved, then the criteria touched. Null when no combination of scores gets there.
 */
export function shortestPath(crit: Criterion[], th: Th, target: Recommendation): Step[] | null {
  if (decide(crit, th).rec === target) return []
  const up = target === 'GO'
  const scored = crit.map((c, i) => [c, i] as const).filter(([c]) => c.score != null)
  let best: { cost: number; touched: number; scores: number[] } | null = null
  const scores = crit.map((c) => c.score ?? 0)

  const walk = (k: number, cost: number, touched: number) => {
    if (best && (cost > best.cost || (cost === best.cost && touched >= best.touched))) return
    if (k === scored.length) {
      const trial = crit.map((c, i) => (c.score == null ? c : { ...c, score: scores[i] }))
      if (decide(trial, th).rec === target) best = { cost, touched, scores: [...scores] }
      return
    }
    const [c, i] = scored[k]
    const s0 = c.score!
    for (let s = s0; up ? s <= 5 : s >= 1; s += up ? 1 : -1) {
      scores[i] = s
      walk(k + 1, cost + Math.abs(s - s0), touched + (s === s0 ? 0 : 1))
    }
    scores[i] = s0
  }
  walk(0, 0, 0)
  const found = best as { scores: number[] } | null
  if (!found) return null
  return crit.flatMap((c, i) => (c.score != null && found.scores[i] !== c.score ? [{ id: c.id, name: c.name, from: c.score, to: found.scores[i] }] : []))
}
