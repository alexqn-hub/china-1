import { useEffect } from 'react'
import { Command, CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command'
import { useStudy } from './study'

export function Palette({ open, setOpen, views, onView, onCriterion }: {
  open: boolean
  setOpen: (o: boolean) => void
  views: { id: string; label: string }[]
  onView: (id: string) => void
  onCriterion: (id: string) => void
}) {
  const { study, t, open: openFact } = useStudy()

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === 'k' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); setOpen(!open) }
    }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [open, setOpen])

  const run = (fn: () => void) => { setOpen(false); fn() }

  return (
    <CommandDialog className="sm:max-w-xl" open={open} onOpenChange={setOpen} title={t.searchBtn} description={t.cmdPlaceholder}>
      <Command>
      <CommandInput placeholder={t.cmdPlaceholder} />
      <CommandList>
        <CommandEmpty>{t.cmdEmpty}</CommandEmpty>
        <CommandGroup heading={t.cmdViews}>
          {views.map((v) => <CommandItem key={v.id} value={`view ${v.label}`} onSelect={() => run(() => onView(v.id))}>{v.label}</CommandItem>)}
        </CommandGroup>
        <CommandGroup heading={t.cmdCriteria}>
          {study.decision.criteria.map((c) => (
            <CommandItem key={c.id} value={`criterion ${c.name}`} onSelect={() => run(() => onCriterion(c.id))}>
              <span className="cmd-text">{c.name}</span>
            </CommandItem>
          ))}
        </CommandGroup>
        <CommandGroup heading={t.cmdFacts}>
          {study.facts.map((f) => (
            <CommandItem key={f.id} value={`${f.id} ${f.claim} ${f.publisher}`} onSelect={() => run(() => openFact(f.id))}>
              <span className="cmd-id">{f.id}</span><span className="cmd-text">{f.claim}</span>
            </CommandItem>
          ))}
        </CommandGroup>
      </CommandList>
      </Command>
    </CommandDialog>
  )
}
