import { useId, useMemo, useRef, useState } from 'react'
import { descendants, lineage, mySpaces } from '../../data/auth'
import { useWs } from '../../data/queries'
import type { Access, Grant } from '../../data/types'
import { Icon } from '../../ui/Icon'
import { SpaceMark } from '../../ui/SpaceMark'
import { ACCESS, LEVEL, SPACE_KIND } from '../../ui/labels'

interface Option {
  key: string
  type: 'space' | 'person'
  id: string
  name: string
  detail: string
  kind?: 'territorio' | 'gruppo' | 'progetto'
}

// Un unico campo per scegliere insieme organizzazioni, gruppi e persone
// (combobox ARIA 1.2). Ogni destinatario ha il proprio livello di accesso.
// Sostituisce l'elenco di tutte le organizzazioni con caselle e menu
// del prototipo precedente, che non scala oltre poche voci.
export function RecipientPicker({ value, onChange, defaultAccess }: { value: Grant[]; onChange: (g: Grant[]) => void; defaultAccess: Access }) {
  const ws = useWs()
  const [q, setQ] = useState('')
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const input = useRef<HTMLInputElement>(null)
  const id = useId()
  const listId = `${id}-list`

  const options: Option[] = useMemo(() => {
    const sp: Option[] = ws.spaces.map((s) => ({
      key: `space:${s.id}`,
      type: 'space',
      id: s.id,
      kind: s.kind,
      name: s.name,
      detail: [s.level ? LEVEL[s.level] : SPACE_KIND[s.kind], ...lineage(ws, s.id).slice(-3, -1).map((x) => x.name.replace('ORA! ', ''))].join(' · '),
    }))
    const pp: Option[] = ws.people.filter((p) => p.id !== ws.me).map((p) => ({ key: `person:${p.id}`, type: 'person', id: p.id, name: p.name, detail: 'Persona' }))
    return [...sp, ...pp]
  }, [ws])

  const chosen = new Set(value.map((g) => `${g.target.type}:${g.target.id}`))
  const mine = new Set(mySpaces(ws, ws.me).map((s) => s.id))
  const term = q.trim().toLowerCase()
  const results = (
    term
      ? options.filter((o) => o.name.toLowerCase().includes(term) || o.detail.toLowerCase().includes(term))
      : options.filter((o) => o.type === 'space' && mine.has(o.id)) // suggerimenti: i miei spazi
  )
    .filter((o) => !chosen.has(o.key))
    .slice(0, 8)

  const add = (o: Option) => {
    onChange([...value, { target: { type: o.type, id: o.id }, access: defaultAccess }])
    setQ('')
    setActive(0)
    input.current?.focus()
  }
  const update = (i: number, patch: Partial<Grant>) => onChange(value.map((g, j) => (j === i ? { ...g, ...patch } : g)))
  const remove = (i: number) => {
    onChange(value.filter((_, j) => j !== i))
    input.current?.focus()
  }

  return (
    <div>
      <ul aria-label="Destinatari scelti" className="space-y-2">
        {value.map((g, i) => {
          const s = g.target.type === 'space' ? ws.spaces.find((x) => x.id === g.target.id) : undefined
          const p = g.target.type === 'person' ? ws.people.find((x) => x.id === g.target.id) : undefined
          const name = s?.name ?? p?.name ?? '—'
          const subs = s?.kind === 'territorio' ? descendants(ws, s.id).length : 0
          return (
            <li key={`${g.target.type}:${g.target.id}`} className="rounded-[10px] border border-line bg-paper p-3">
              <div className="flex items-center gap-2">
                {s ? <SpaceMark kind={s.kind} /> : <Icon name="persona" size={16} />}
                <span className="min-w-0 flex-1 font-bold">{name}</span>
                <button type="button" onClick={() => remove(i)} className="-my-1 grid size-11 shrink-0 place-items-center rounded-[10px] hover:bg-ink/[0.06]" aria-label={`Rimuovi ${name}`}>
                  <Icon name="chiudi" size={18} />
                </button>
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 pl-6">
                <label className="sr-only" htmlFor={`${id}-acc-${i}`}>
                  Accesso per {name}
                </label>
                <select
                  id={`${id}-acc-${i}`}
                  value={g.access}
                  onChange={(e) => update(i, { access: e.target.value as Access })}
                  className="min-h-11 rounded-[10px] border border-field bg-surface px-2 text-sm"
                >
                  {(Object.keys(ACCESS) as Access[]).map((a) => (
                    <option key={a} value={a}>
                      {ACCESS[a].label}
                    </option>
                  ))}
                </select>
                {subs > 0 && (
                  <label className="flex min-h-11 items-center gap-3 text-sm">
                    <input type="checkbox" className="size-5 accent-ink" checked={!!g.includeDescendants} onChange={(e) => update(i, { includeDescendants: e.target.checked })} />
                    Includi anche le {subs} strutture sottostanti
                  </label>
                )}
              </div>
            </li>
          )
        })}
      </ul>

      <div className="relative mt-3">
        <label htmlFor={`${id}-input`} className="block font-semibold">
          Aggiungi destinatari
        </label>
        <p id={`${id}-hint`} className="text-sm text-ink-2">
          Scrivi il nome di un territorio, di un gruppo o di una persona.
        </p>
        <input
          ref={input}
          id={`${id}-input`}
          type="text"
          role="combobox"
          autoComplete="off"
          aria-autocomplete="list"
          aria-expanded={open && results.length > 0}
          aria-controls={listId}
          aria-describedby={`${id}-hint`}
          aria-activedescendant={open && results[active] ? `${id}-opt-${active}` : undefined}
          value={q}
          onChange={(e) => {
            setQ(e.target.value)
            setOpen(true)
            setActive(0)
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') {
              e.preventDefault()
              setOpen(true)
              setActive((a) => Math.min(a + 1, results.length - 1))
            } else if (e.key === 'ArrowUp') {
              e.preventDefault()
              setActive((a) => Math.max(a - 1, 0))
            } else if (e.key === 'Enter') {
              // Invio nel campo destinatari sceglie un'opzione, non pubblica mai.
              e.preventDefault()
              if (open && results[active]) add(results[active])
            } else if (e.key === 'Escape' && open) {
              e.preventDefault()
              e.stopPropagation()
              setOpen(false)
            }
          }}
          className="mt-1 min-h-11 w-full rounded-[10px] border border-field bg-surface px-3"
        />
        {open && results.length > 0 && (
          <div id={listId} role="listbox" aria-label={term ? 'Risultati' : 'Suggeriti: i tuoi spazi'} className="absolute inset-x-0 z-10 mt-1 max-h-72 overflow-y-auto rounded-[10px] border border-field bg-surface p-1 shadow-lg">
            {!term && (
              <div role="presentation" className="px-3 pb-1 pt-2 text-xs font-bold uppercase tracking-wide text-ink-2">
                I tuoi spazi
              </div>
            )}
            {results.map((o, i) => (
              // La tastiera agisce sul campo (aria-activedescendant), come prevede
              // il pattern combobox ARIA: l'opzione riceve solo il click.
              // eslint-disable-next-line jsx-a11y/click-events-have-key-events
              <div
                key={o.key}
                id={`${id}-opt-${i}`}
                role="option"
                tabIndex={-1}
                aria-selected={i === active}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => add(o)}
                onMouseEnter={() => setActive(i)}
                className={`flex min-h-11 cursor-pointer items-center gap-3 rounded-[8px] px-3 py-1.5 ${i === active ? 'bg-signal-soft outline outline-2 outline-ink' : ''}`}
              >
                {o.kind ? <SpaceMark kind={o.kind} /> : <Icon name="persona" size={16} />}
                <span className="min-w-0">
                  <span className="block font-semibold">{o.name}</span>
                  <span className="block text-xs text-ink-2">{o.detail}</span>
                </span>
              </div>
            ))}
          </div>
        )}
        {open && term && results.length === 0 && (
          <p className="mt-1 text-sm text-ink-2" role="status">
            Nessun risultato per «{q}».
          </p>
        )}
      </div>
    </div>
  )
}
