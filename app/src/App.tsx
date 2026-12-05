import { useCallback, useEffect, useMemo, useState } from 'react'
import type { Study } from './data'
import { Decision } from './Decision'
import { Facts, type Filters } from './Facts'
import { FactSheet, StudyContext } from './study'
import { Gaps } from './Gaps'
import { strings } from './i18n'
import { Palette } from './Palette'
import { Presentation, Search } from 'lucide-react'
import { Deck } from './Deck'

const VIEWS = ['decision', 'facts', 'gaps', 'brief'] as const
type View = (typeof VIEWS)[number]

/** The view and the fact filters live in the URL hash, e.g. #facts?conf=low&sec=REG. */
function readHash(): { view: View; filters: Filters } {
  const [v, query] = location.hash.slice(1).split('?')
  const p = new URLSearchParams(query)
  return {
    view: (VIEWS as readonly string[]).includes(v) ? (v as View) : 'decision',
    filters: { q: p.get('q') ?? '', conf: p.get('conf') ?? 'all', sec: p.get('sec') ?? 'all', ver: p.get('ver') ?? 'all' },
  }
}

function writeHash(view: View, filters: Filters) {
  const p = new URLSearchParams(Object.entries(filters).filter(([, v]) => v && v !== 'all'))
  const hash = view === 'facts' && p.size ? `#facts?${p}` : `#${view}`
  if (location.hash !== hash) history.replaceState(null, '', hash)
}

export default function App({ study }: { study: Study | null }) {
  if (!study) return <main className="container view"><p>{strings(document.documentElement.lang).broken}</p></main>
  return <StudyApp study={study} />
}

function StudyApp({ study }: { study: Study }) {
  const t = strings(study.lang)
  const [state, setState] = useState(readHash)
  const [factId, setFactId] = useState<string | null>(null)
  const byId = useMemo(() => Object.fromEntries(study.facts.map((f) => [f.id, f])), [study])
  const open = useCallback((id: string) => setFactId(id), [])

  useEffect(() => writeHash(state.view, state.filters), [state])
  useEffect(() => {
    const onHash = () => setState(readHash())
    addEventListener('hashchange', onHash)
    return () => removeEventListener('hashchange', onHash)
  }, [])

  const show = (view: View) => {
    setState((s) => ({ ...s, view }))
    scrollTo({ top: 0 })
  }
  const [palette, setPalette] = useState(false)
  const [deck, setDeck] = useState(false)
  const r = study.request
  const title = `${t.intent[r.intent] ?? r.intent} ${t.inCountry(r.country)}`
  const focusCriterion = (id: string) => {
    show('decision')
    requestAnimationFrame(() => document.querySelector<HTMLElement>(`.bar-row[data-id="${id}"]`)?.click())
  }

  return (
    <StudyContext.Provider value={{ study, t, byId, open }}>
      <header className="bar">
        <div className="container">
          <span className="wordmark"><i aria-hidden />mebrief</span>
          <span className="crumb">{t.study}, {title}</span>
          <nav className="tabs-row" role="tablist" aria-label={title}>
            {VIEWS.map((v) => (
              <a key={v} href={`#${v}`} role="tab" id={`tab-${v}`} aria-controls={`view-${v}`} aria-selected={state.view === v}
                className="tab" onClick={(e) => { e.preventDefault(); show(v) }}>{t.views[v]}</a>
            ))}
          </nav>
          <button type="button" className="search-btn present-btn" onClick={() => setDeck(true)}>
            <Presentation aria-hidden className="size-4" /><span>{t.present}</span>
          </button>
          <button type="button" className="search-btn" onClick={() => setPalette(true)}>
            <Search aria-hidden className="size-4" />{t.searchBtn}<kbd>⌘K</kbd>
          </button>
        </div>
      </header>
      <main className="container view">
        <div className="page-head">
          <h1>{title}</h1>
          <dl className="study-meta">
            <dt>{t.company}</dt><dd>{r.company_profile}</dd>
            {r.question && (<><dt>{t.question}</dt><dd>{r.question}</dd></>)}
          </dl>
        </div>
        <div id="view-decision" role="tabpanel" aria-labelledby="tab-decision" hidden={state.view !== 'decision'}><Decision goTo={show} /></div>
        <div id="view-facts" role="tabpanel" aria-labelledby="tab-facts" hidden={state.view !== 'facts'}>
          <Facts filters={state.filters} setFilters={(filters) => setState((s) => ({ ...s, filters }))} />
        </div>
        <div id="view-gaps" role="tabpanel" aria-labelledby="tab-gaps" hidden={state.view !== 'gaps'}><Gaps /></div>
        <div id="view-brief" role="tabpanel" aria-labelledby="tab-brief" hidden={state.view !== 'brief'}>
          <article className="brief" dangerouslySetInnerHTML={{ __html: study.briefHtml }} onClick={(e) => {
            const a = (e.target as HTMLElement).closest('sup.cite a')
            if (a) { e.preventDefault(); open(a.textContent!.trim()) }
          }} />
        </div>
      </main>
      <FactSheet id={factId} onClose={() => setFactId(null)} />
      <Palette open={palette} setOpen={setPalette} views={[...VIEWS.map((v) => ({ id: v, label: t.views[v] })), { id: 'present', label: t.present }]}
        onView={(v) => (v === 'present' ? setDeck(true) : show(v as View))} onCriterion={focusCriterion} />
      <Deck open={deck} setOpen={setDeck} />
    </StudyContext.Provider>
  )
}
