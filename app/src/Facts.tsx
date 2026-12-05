import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { EvidenceFlow } from './EvidenceFlow'
import { Pips, useStudy } from './study'

export type Filters = { q: string; conf: string; sec: string; ver: string }
const ALL = 'all'

export function Facts({ filters, setFilters }: { filters: Filters; setFilters: (f: Filters) => void }) {
  const { study, t, open } = useStudy()
  const sections = [...new Set(study.facts.map((f) => f.section))]
  const q = filters.q.toLowerCase()
  const rows = study.facts.filter((f) =>
    (filters.conf === ALL || f.confidence === filters.conf) &&
    (filters.sec === ALL || f.section === filters.sec) &&
    (filters.ver === ALL || f.verification.quote === filters.ver) &&
    (!q || `${f.id} ${f.claim} ${f.publisher} ${f.source_title}`.toLowerCase().includes(q)))
  const up = (patch: Partial<Filters>) => setFilters({ ...filters, ...patch })

  const select = (id: string, value: string, key: keyof Filters, label: string, options: [string, string][]) => (
    <Select value={value} onValueChange={(v) => up({ [key]: v })}>
      <SelectTrigger id={id} className="h-10 w-full bg-background" aria-label={label}><SelectValue /></SelectTrigger>
      <SelectContent>
        <SelectItem value={ALL}>{label}</SelectItem>
        {options.map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}
      </SelectContent>
    </Select>
  )

  return (
    <section aria-label={t.views.facts}>
      <p className="view-intro">{t.evIntro(study.facts.length, new Set(study.facts.map((f) => f.publisher)).size)}</p>
      <EvidenceFlow />
      <h2 className="block-title facts-h">{t.cmdFacts}</h2>
      <div className="filters">
        <Input id="q" type="search" name="q" autoComplete="off" className="h-10 bg-background text-base" placeholder={t.search}
          aria-label={t.search} value={filters.q} onChange={(e) => up({ q: e.target.value })} />
        {select('fc', filters.conf, 'conf', t.allconf, (['high', 'medium', 'low'] as const).map((c) => [c, t[c]]))}
        {select('fs', filters.sec, 'sec', t.allsec, sections.map((s) => [s, `${s}, ${study.sections[s] ?? ''}`]))}
        {select('fv', filters.ver, 'ver', t.allver, Object.entries(t.vq))}
      </div>
      <p className="count" aria-live="polite">{t.shown(rows.length)}</p>
      {rows.length === 0 ? (
        <div className="empty">
          <p>{t.noMatch}</p>
          <button type="button" className="btn" onClick={() => setFilters({ q: '', conf: ALL, sec: ALL, ver: ALL })}>{t.clear}</button>
        </div>
      ) : (
        <Table className="ftable">
          <TableHeader>
            <TableRow>
              <TableHead>{t.colId}</TableHead><TableHead>{t.colClaim}</TableHead><TableHead>{t.colSource}</TableHead>
              <TableHead>{t.colConf}</TableHead><TableHead>{t.colCheck}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((f) => (
              <TableRow key={f.id}>
                <TableCell><span className="fact-id">{f.id}</span></TableCell>
                <TableCell className="whitespace-normal"><button type="button" className="claim" onClick={() => open(f.id)}>{f.claim}</button></TableCell>
                <TableCell className="src whitespace-normal">{f.publisher}<span>{f.source_date ?? t.nd}</span></TableCell>
                <TableCell><span className="conf-dd"><Pips c={f.confidence} />{t[f.confidence]}</span></TableCell>
                <TableCell className="whitespace-normal text-muted-foreground">{t.vq[f.verification.quote]}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </section>
  )
}

