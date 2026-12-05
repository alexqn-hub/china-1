import type { Criterion, Recommendation, Study } from './data'

/** Same rule as mebrief/decision.py. */
export function decide(criteria: Criterion[], th: Study['decision']['thresholds']) {
  const total = criteria.reduce((a, c) => a + c.weight, 0)
  const scored = criteria.filter((c) => c.score != null)
  const scoredWeight = scored.reduce((a, c) => a + c.weight, 0)
  const coverage = total ? scoredWeight / total : 0
  const score = scoredWeight ? scored.reduce((a, c) => a + c.weight * c.score!, 0) / scoredWeight : 0
  const minScore = scored.length ? Math.min(...scored.map((c) => c.score!)) : 0
  const breakers = scored.filter((c) => c.dealbreaker && c.score! <= 2)
  const unscoredBreaker = criteria.some((c) => c.dealbreaker && c.score == null)

  let rec: Recommendation
  let rule: 'breaker' | 'go' | 'cond' | 'no'
  if (breakers.length) [rec, rule] = ['NO-GO', 'breaker']
  else if (score >= th.go && minScore >= 3 && coverage >= th.min_coverage && !unscoredBreaker) [rec, rule] = ['GO', 'go']
  else if (score >= th.conditional) [rec, rule] = ['GO UNDER CONDITIONS', 'cond']
  else [rec, rule] = ['NO-GO', 'no']
  return { rec, rule, score, coverage, breakers }
}

export const recKey = (r: Recommendation) => (r === 'GO' ? 'GO' : r === 'NO-GO' ? 'NOGO' : 'COND')
