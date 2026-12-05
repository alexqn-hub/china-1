import { createContext, useContext } from 'react'
import { ExternalLink } from 'lucide-react'
import type { Fact, Study } from './data'
import type { Strings } from './i18n'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'

export const StudyContext = createContext<{ study: Study; t: Strings; byId: Record<string, Fact>; open: (id: string) => void }>(null!)
export const useStudy = () => useContext(StudyContext)

export const fmt = (lang: string, x: number, digits = 2) =>
  x.toLocaleString(lang === 'fr' ? 'fr-FR' : 'en-GB', { maximumFractionDigits: digits })
export const pct = (lang: string, x: number) => `${fmt(lang, Math.round(x * 100), 0)}${lang === 'fr' ? ' %' : '%'}`

export function FactId({ id }: { id: string }) {
  const { byId, t, open } = useStudy()
  const c = byId[id]?.confidence ?? 'low'
  return (
    <button type="button" className="fid" data-c={c} aria-label={`${id}, ${t.conf.toLowerCase()} ${t[c]}`} onClick={() => open(id)}>
      {id}
    </button>
  )
}

export function FactSheet({ id, onClose }: { id: string | null; onClose: () => void }) {
  const { study, t, byId } = useStudy()
  const f = id ? byId[id] : null
  const value = f?.value == null ? null
    : `${fmt(study.lang, f.value)}${f.value_max != null ? `–${fmt(study.lang, f.value_max)}` : ''} ${f.unit ?? ''}`
  return (
    <Sheet open={!!f} onOpenChange={(o) => !o && onClose()}>
      <SheetContent side="right" className="w-full gap-0 overflow-y-auto sm:max-w-lg">
        {f && (
          <>
            <SheetHeader className="gap-3 p-6 pr-12">
              <div><FactId id={f.id} /></div>
              <SheetTitle className="font-heading text-lg leading-snug font-medium tracking-tight">{f.claim}</SheetTitle>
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
                <dt>{t.type}</dt><dd>{f.source_type}</dd>
                <dt>{t.conf}</dt><dd><span className="conf" data-c={f.confidence}>{t[f.confidence]}</span></dd>
                {f.confidence_reasons.length > 0 && (<><dt>{t.why}</dt><dd>{f.confidence_reasons.join('; ')}</dd></>)}
                <dt>{t.check}</dt><dd>{t.vq[f.verification.quote]}</dd>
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
