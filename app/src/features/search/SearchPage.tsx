import { useId, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { useWs } from '../../data/queries'
import type { ItemKind } from '../../data/types'
import { PageTitle } from '../../layout/Shell'
import { ItemRow, spaceName } from '../../ui/ItemRow'
import { SpaceMark } from '../../ui/SpaceMark'
import { EmptyState } from '../../ui/States'
import { Icon } from '../../ui/Icon'
import { KIND } from '../../ui/labels'
import { relDay } from '../../ui/format'

// Ricerca globale: lavora SOLO sull'istantanea autorizzata. Nel prodotto
// reale la query gira nel database sotto RLS, quindi un contenuto non
// autorizzato non può comparire nemmeno come titolo o conteggio.
export function SearchPage() {
  const ws = useWs()
  const [params, setParams] = useSearchParams()
  const q = params.get('q') ?? ''
  const [kind, setKind] = useState<ItemKind | ''>('')
  const id = useId()
  const term = q.trim().toLowerCase()

  const { items, spaces } = useMemo(() => {
    if (!term) return { items: [], spaces: [] }
    const hit = (s: string) => s.toLowerCase().includes(term)
    return {
      items: ws.items.filter((i) => (hit(i.title) || hit(i.body) || i.files?.some((f) => hit(f.name)) || i.thread.some((m) => hit(m.text))) && (!kind || i.kind === kind)),
      spaces: kind ? [] : ws.spaces.filter((s) => hit(s.name)),
    }
  }, [ws, term, kind])

  return (
    <>
      <PageTitle>Cerca</PageTitle>
      <form role="search" onSubmit={(e) => e.preventDefault()} className="mb-4">
        <label htmlFor={`${id}-q`} className="sr-only">
          Cerca in contenuti, spazi, allegati e conversazioni
        </label>
        <div className="flex items-center gap-2 rounded-[10px] border border-field bg-surface px-3 focus-within:outline focus-within:outline-3 focus-within:outline-offset-2">
          <Icon name="cerca" />
          <input
            id={`${id}-q`}
            type="search"
            autoFocus
            value={q}
            placeholder="Cerca in contenuti, spazi, allegati e conversazioni"
            onChange={(e) => setParams(e.target.value ? { q: e.target.value } : {}, { replace: true })}
            className="min-h-12 w-full bg-transparent outline-none focus-visible:shadow-none focus-visible:outline-none"
          />
        </div>
        <p className="mt-2 flex items-center gap-1.5 text-sm text-ink-2">
          <Icon name="lucchetto" size={16} /> Trovi solo ciò che hai il permesso di vedere.
        </p>
      </form>

      <div className="mb-5 flex flex-wrap gap-2" role="group" aria-label="Filtra per tipo">
        {(['', ...Object.keys(KIND)] as (ItemKind | '')[]).map((k) => (
          <button
            key={k || 'tutti'}
            aria-pressed={kind === k}
            onClick={() => setKind(k)}
            className="min-h-11 rounded-full border border-field px-4 text-sm font-semibold aria-pressed:border-ink aria-pressed:bg-ink aria-pressed:text-white"
          >
            {k ? KIND[k].label : 'Tutto'}
          </button>
        ))}
      </div>

      <div aria-live="polite" className="sr-only">
        {term ? `${items.length + spaces.length} risultati` : ''}
      </div>

      {!term ? (
        <p className="text-ink-2">Esempi: «locandina», «convegno», «rimborsi».</p>
      ) : items.length + spaces.length === 0 ? (
        <EmptyState icon="cerca" title={`Nessun risultato per «${q}»`}>
          Prova con meno parole. Se cerchi un contenuto di un'altra struttura, potrebbe non essere condiviso con te: chiedi a chi lo ha pubblicato.
        </EmptyState>
      ) : (
        <div className="space-y-6">
          {spaces.length > 0 && (
            <section aria-labelledby="h-rs">
              <h2 id="h-rs" className="mb-1 font-bold">
                Spazi
              </h2>
              <ul className="rounded-[16px] bg-surface p-2">
                {spaces.map((s) => (
                  <li key={s.id}>
                    <Link to={`/spazi/${s.id}`} className="flex min-h-11 items-center gap-3 rounded-[10px] px-2 font-semibold hover:bg-paper">
                      <SpaceMark kind={s.kind} /> {s.name}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {items.length > 0 && (
            <section aria-labelledby="h-ri">
              <h2 id="h-ri" className="mb-1 font-bold">
                Contenuti ({items.length})
              </h2>
              <ul className="rounded-[16px] bg-surface px-4">
                {items.map((i) => (
                  <ItemRow key={i.id} item={i} meta={`${spaceName(ws.spaces, i.homeSpaceId)} · ${relDay(i.createdAt)}`} />
                ))}
              </ul>
            </section>
          )}
        </div>
      )}
    </>
  )
}
