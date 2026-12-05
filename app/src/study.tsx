import { createContext, useContext } from 'react'
import { ExternalLink } from 'lucide-react'
import type { Confidence, Criterion, Fact, Study } from './data'
import type { Strings } from './i18n'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'

export type Ctx = {
  study: Study; t: Strings; byId: Record<string, Fact>; open: (id: string) => void
  crit: Criterion[]; setScore: (id: string, patch: Partial<Criterion>) => void; openCrit: (id: string) => void
}
export const StudyContext = createContext<Ctx>(null!)
export const useStudy = () => useContext(StudyContext)

export const fmt = (lang: string, x: number, digits = 2) =>
  x.toLocaleString(lang === 'fr' ? 'fr-FR' : 'en-GB', { maximumFractionDigits: digits })
export const pct = (lang: string, x: number) => `${fmt(lang, Math.round(x * 100), 0)}${lang === 'fr' ? ' %' : '%'}`

const LEVEL: Record<Confidence, number> = { high: 3, medium: 2, low: 1 }

/** Confidence as three dots, filled from the left: shape, not colour, so it never competes with the verdict. */
export function Pips({ c }: { c: Confidence }) {
  const { t } = useStudy()
  return (
    <span className="pips" role="img" aria-label={`${t.conf} ${t[c]}`}>
      {[1, 2, 3].map((k) => <i key={k} data-on={k <= LEVEL[c] ? '' : undefined} />)}
    </span>
  )
}

export function FactId({ id }: { id: string }) {
  const { byId, t, open } = useStudy()
  const c = byId[id]?.confidence ?? 'low'
  return (
    <button type="button" className="fid" aria-label={`${id}, ${t.conf.toLowerCase()} ${t[c]}`} onClick={() => open(id)}>
      {id}<Pips c={c} />
    </button>
  )
}

/** One reading of the evidence behind the criteria: confidence weighted 1, 0.6 and 0.2. */
export function strength(study: Study, byId: Record<string, Fact>) {
  const ids = [...new Set(study.decision.criteria.flatMap((c) => c.fact_ids))].filter((id) => byId[id])
  const n = { high: 0, medium: 0, low: 0 }
  ids.forEach((id) => n[byId[id].confidence]++)
  const s = ids.length ? (n.high + n.medium * 0.6 + n.low * 0.2) / ids.length : 0
  return { ...n, level: s >= 0.7 ? 'strong' : s >= 0.45 ? 'fair' : 'weak' }
}

export function FactSheet({ id, onClose }: { id: string | null; onClose: () => void }) {
  const { study, t, byId, openCrit } = useStudy()
  const f = id ? byId[id] : null
  const usedIn = f ? study.decision.criteria.filter((c) => c.fact_ids.includes(f.id)) : []
  const value = f?.value == null ? null
    : `${fmt(study.lang, f.value)}${f.value_max != null ? `–${fmt(study.lang, f.value_max)}` : ''} ${f.unit ?? ''}`
  return (
    <Sheet open={!!f} onOpenChange={(o) => !o && onClose()}>
      <SheetContent side="right" className="w-full gap-0 overflow-y-auto sm:max-w-lg">
        {f && (
          <>
            <SheetHeader className="gap-3 p-6 pr-12">
              <div><FactId id={f.id} /></div>
              <SheetTitle className="sheet-title">{f.claim}</SheetTitle>
              <SheetDescription className="sr-only">{f.publisher}</SheetDescription>
            </SheetHeader>
            <div className="grid gap-5 px-6 pb-8">
              <blockquote className="sheet-quote" lang="">“{f.quote}”</blockquote>
              <dl className="sheet-dl">
                {value && (<><dt>{t.value}</dt><dd>{value}</dd></>)}
                {f.period && (<><dt>{t.period}</dt><dd>{f.period}</dd></>)}
                <dt>{t.publisher}</dt><dd>{f.publisher}</dd>
                <dt>{t.source}</dt><dd>{f.source_title}</dd>
                <dt>{t.date}</dt><dd>{f.source_date ?? t.nd}</dd>
                <dt>{t.type}</dt><dd>{t.stype[f.source_type] ?? f.source_type}</dd>
                <dt>{t.conf}</dt><dd className="conf-dd"><Pips c={f.confidence} />{t[f.confidence]}</dd>
                {f.confidence_reasons.length > 0 && (<><dt>{t.why}</dt><dd>{f.confidence_reasons.join('; ')}</dd></>)}
                <dt>{t.check}</dt><dd>{t.vq[f.verification.quote]}</dd>
                {usedIn.length > 0 && (<><dt>{t.affects}</dt><dd className="used-in">{usedIn.map((c) => (
                  <button type="button" key={c.id} onClick={() => { onClose(); openCrit(c.id) }}>{c.name}</button>))}</dd></>)}
              </dl>
              {f.notes && <p className="text-sm text-muted-foreground">{f.notes}</p>}
              <p>
                <a className="sheet-link inline-flex items-center gap-1.5" href={f.source_url} target="_blank" rel="noopener noreferrer">
                  {t.open} <ExternalLink aria-hidden className="size-4" />
                </a>
              </p>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  )
}
