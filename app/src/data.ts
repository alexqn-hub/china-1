export type Confidence = 'high' | 'medium' | 'low'
export type QuoteCheck = 'exact' | 'close' | 'absent' | 'unverified'
export type Recommendation = 'GO' | 'GO UNDER CONDITIONS' | 'NO-GO'

export interface Fact {
  id: string
  section: string
  claim: string
  value: number | null
  value_max: number | null
  unit: string | null
  period: string | null
  source_url: string
  source_title: string
  publisher: string
  source_date: string | null
  source_type: string
  confidence: Confidence
  confidence_reasons: string[]
  quote: string
  notes: string | null
  verification: { quote: QuoteCheck }
}

export interface Criterion {
  id: string
  name: string
  weight: number
  dealbreaker: boolean
  score: number | null
  rationale: string
  fact_ids: string[]
  condition: string | null
  sections?: string[]
}

export interface Study {
  lang: 'fr' | 'en'
  request: { sector: string; company_profile: string; question: string | null; intent: string; country: string }
  decision: {
    recommendation: Recommendation
    rule: string
    weighted_score: number
    coverage: number
    thresholds: { go: number; conditional: number; min_coverage: number }
    criteria: Criterion[]
    drivers: string[]
  }
  facts: Fact[]
  gaps: { question_id: string; section: string; question: string; note: string; searched: string[] }[]
  contradictions: { metric: string; period: string | null; kind: string; fact_ids: string[]; values: string[] }[]
  metrics: { share_quotes_verified?: number }
  sections: Record<string, string>
  geo: { center: [number, number]; hubs: { region: string; cities: { name: string; lat: number; lon: number }[] }[] } | null
  answer: string | null
  briefHtml: string
}

export function loadStudy(): Study | null {
  try {
    const raw = document.getElementById('data')?.textContent ?? ''
    const study = JSON.parse(raw) as Study
    study.briefHtml = document.getElementById('brief-src')?.innerHTML ?? ''
    return study
  } catch {
    return null
  }
}
