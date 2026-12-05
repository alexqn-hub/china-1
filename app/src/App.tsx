import { useCallback, useEffect, useMemo, useState } from 'react'
import { Moon, Presentation, Search, Sun } from 'lucide-react'
import type { Criterion, Study } from './data'
import { Brief } from './Brief'
import { CriterionSheet } from './CriterionSheet'
import { Decision } from './Decision'
import { Deck } from './Deck'
import { Facts, type Filters } from './Facts'
import { Gaps } from './Gaps'
import { strings } from './i18n'
import { Palette } from './Palette'
import { ScenarioBar } from './ScenarioBar'
import { FactSheet, StudyContext } from './study'

const VIEWS = ['decision', 'facts', 'gaps', 'brief'] as const
type View = (typeof VIEWS)[number]

/**
 * The view, the fact filters and any scenario live in the URL hash, so a link reopens the same screen,
 * e.g. #facts?conf=low or #decision?s=supplier_ecosystem:2:20.
 */
function readHash(base: Criterion[]) {
  const [v, query] = location.hash.slice(1).split('?')
  const p = new URLSearchParams(query)
  const edits = Object.fromEntries((p.get('s') ?? '').split(',').filter(Boolean).map((e) => {
    const [id, s, w] = e.split(':')
    return [id, { score: s === 'na' ? null : Number(s), weight: Number(w) / 100 }]
  }))
  const valid = (e?: { score: number | null; weight: number }) =>
    e && (e.score == null || [1, 2, 3, 4, 5].includes(e.score)) && e.weight >= 0 && e.weight <= 0.4
  return {
    view: (VIEWS as readonly string[]).includes(v) ? (v as View) : 'decision',
    filters: { q: p.get('q') ?? '', conf: p.get('conf') ?? 'all', sec: p.get('sec') ?? 'all', ver: p.get('ver') ?? 'all' },
    crit: base.map((c) => (valid(edits[c.id]) ? { ...c, ...edits[c.id] } : { ...c })),
  }
}

function writeHash(view: View, filters: Filters, crit: Criterion[], base: Criterion[]) {
  const p = new URLSearchParams(view === 'facts' ? Object.entries(filters).filter(([, v]) => v && v !== 'all') : [])
  const s = crit.filter((c, i) => c.score !== base[i].score || c.weight !== base[i].weight)
    .map((c) => `${c.id}:${c.score ?? 'na'}:${Math.round(c.weight * 100)}`).join(',')
  if (s) p.set('s', s)
  const hash = p.size ? `#${view}?${p.toString().replaceAll('%3A', ':').replaceAll('%2C', ',')}` : `#${view}`
  if (location.hash !== hash) history.replaceState(null, '', hash)
}

export default function App({ study }: { study: Study | null }) {
  if (!study) return <main className="container view"><p>{strings(document.documentElement.lang).broken}</p></main>
  return <StudyApp study={study} />
}

function StudyApp({ study }: { study: Study }) {
  const t = strings(study.lang)
  const base = study.decision.criteria
  const [state, setState] = useState(() => readHash(base))
  const [factId, setFactId] = useState<string | null>(null)
  const [critId, setCritId] = useState<string | null>(null)
  const [palette, setPalette] = useState(false)
  const [deck, setDeck] = useState(false)
  const [theme, setTheme] = useState(() => document.documentElement.dataset.theme ?? 'light')
  const byId = useMemo(() => Object.fromEntries(study.facts.map((f) => [f.id, f])), [study])
  const open = useCallback((id: string) => setFactId(id), [])
  const openCrit = useCallback((id: string) => setCritId(id), [])
  const setScore = useCallback((id: string, patch: Partial<Criterion>) =>
    setState((s) => ({ ...s, crit: s.crit.map((c) => (c.id === id ? { ...c, ...patch } : c)) })), [])

  useEffect(() => writeHash(state.view, state.filters, state.crit, base), [state, base])
  useEffect(() => {
    const onHash = () => setState(readHash(base))
    addEventListener('hashchange', onHash)
    return () => removeEventListener('hashchange', onHash)
  }, [base])
  useEffect(() => {
    if (theme === 'dark') document.documentElement.dataset.theme = 'dark'
    else delete document.documentElement.dataset.theme
    try { localStorage.setItem('mebrief-theme', theme) } catch { /* storage refused */ }
  }, [theme])

  const show = (view: View) => {
    setState((s) => ({ ...s, view }))
    scrollTo({ top: 0 })
  }
  const r = study.request
  const title = `${t.intent[r.intent] ?? r.intent} ${t.inCountry(r.country)}`
  const ctx = { study, t, byId, open, crit: state.crit, setScore, openCrit }

  return (
    <StudyContext.Provider value={ctx}>
      <header className="bar">
        <div className="container">
          <span className="wordmark">mebrief</span>
          <nav className="tabs-row" role="tablist" aria-label={title}>
            {VIEWS.map((v) => (
              <a key={v} href={`#${v}`} role="tab" id={`tab-${v}`} aria-controls={`view-${v}`} aria-selected={state.view === v}
                className="tab" onClick={(e) => { e.preventDefault(); show(v) }}>{t.views[v]}</a>
            ))}
          </nav>
          <div className="bar-actions">
            <button type="button" className="icon-btn" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
              aria-label={theme === 'dark' ? t.themeLight : t.themeDark}>
              {theme === 'dark' ? <Sun aria-hidden className="size-4" /> : <Moon aria-hidden className="size-4" />}
            </button>
            <button type="button" className="search-btn" onClick={() => setPalette(true)} aria-label={t.searchBtn}>
              <Search aria-hidden className="size-4" /><span>{t.searchBtn}</span><kbd>⌘K</kbd>
            </button>
            <button type="button" className="present-btn" onClick={() => setDeck(true)} aria-label={t.present}>
              <Presentation aria-hidden className="size-4" /><span>{t.present}</span>
            </button>
          </div>
        </div>
      </header>
      <main className="container view">
        <div className="page-head" data-compact={state.view !== 'decision' || undefined}>
          <h1>{title}</h1>
          {state.view === 'decision' && (
            <dl className="study-meta">
              <div><dt>{t.company}</dt><dd>{r.company_profile}</dd></div>
              {r.question && <div><dt>{t.question}</dt><dd>{r.question}</dd></div>}
            </dl>
          )}
        </div>
        <div id="view-decision" role="tabpanel" aria-labelledby="tab-decision" hidden={state.view !== 'decision'}><Decision theme={theme} /></div>
        <div id="view-facts" role="tabpanel" aria-labelledby="tab-facts" hidden={state.view !== 'facts'}>
          <Facts filters={state.filters} setFilters={(filters) => setState((s) => ({ ...s, filters }))} />
        </div>
        <div id="view-gaps" role="tabpanel" aria-labelledby="tab-gaps" hidden={state.view !== 'gaps'}><Gaps /></div>
        <div id="view-brief" role="tabpanel" aria-labelledby="tab-brief" hidden={state.view !== 'brief'}><Brief /></div>
      </main>
      {state.view === 'decision' && <ScenarioBar onReset={() => setState((s) => ({ ...s, crit: base.map((c) => ({ ...c })) }))} />}
      <CriterionSheet id={critId} onClose={() => setCritId(null)} />
      <FactSheet id={factId} onClose={() => setFactId(null)} />
      <Palette open={palette} setOpen={setPalette} views={[...VIEWS.map((v) => ({ id: v, label: t.views[v] })), { id: 'present', label: t.present }]}
        onView={(v) => (v === 'present' ? setDeck(true) : show(v as View))} onCriterion={openCrit} />
      <Deck open={deck} setOpen={setDeck} />
    </StudyContext.Provider>
  )
}
