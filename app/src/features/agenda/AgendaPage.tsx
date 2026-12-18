import { useId, useState } from 'react'
import { useAct, useWs } from '../../data/queries'
import { events } from '../../data/selectors'
import { PageTitle } from '../../layout/Shell'
import { mySpaces } from '../../data/auth'
import { Button } from '../../ui/Button'
import { ItemRow, spaceName } from '../../ui/ItemRow'
import { EmptyState } from '../../ui/States'
import { useToast } from '../../ui/Toast'
import { dayKey, longDate, time } from '../../ui/format'

// Agenda federata come ELENCO per giorno, non come griglia mensile:
// su telefono la griglia tronca i titoli (osservato nel prototipo
// precedente). I filtri parlano di "me", non dei livelli territoriali.
export function AgendaPage() {
  const ws = useWs()
  const act = useAct()
  const toast = useToast()
  const [only, setOnly] = useState<'tutti' | 'miei'>('tutti')
  const [space, setSpace] = useState('')
  const selId = useId()
  const all = events(ws)
  const list = all.filter((e) => {
    if (only === 'miei' && !['si', 'forse'].includes(e.event!.rsvp[ws.me] ?? '')) return false
    if (space && e.homeSpaceId !== space && !e.grants.some((g) => g.target.id === space)) return false
    return true
  })
  const groups = new Map<string, typeof list>()
  for (const e of list) groups.set(dayKey(e.event!.start), [...(groups.get(dayKey(e.event!.start)) ?? []), e])
  const spaces = mySpaces(ws, ws.me)

  return (
    <>
      <PageTitle
        actions={
          <Button variant="quiet" onClick={() => toast({ tone: 'ok', text: 'Link di abbonamento copiato (simulazione). Funziona con Google, Apple e Outlook.' })}>
            Aggiungi al tuo calendario
          </Button>
        }
      >
        Agenda
      </PageTitle>

      <div className="mb-6 flex flex-wrap items-end gap-4">
        <fieldset className="flex rounded-[10px] bg-surface p-1 ring-1 ring-line">
          <legend className="sr-only">Quali eventi</legend>
          {(
            [
              ['tutti', 'Tutti i miei spazi'],
              ['miei', 'Solo dove partecipo'],
            ] as const
          ).map(([v, l]) => (
            <label key={v} className="flex min-h-11 cursor-pointer items-center rounded-[8px] px-4 text-sm font-semibold has-[:checked]:bg-ink has-[:checked]:text-white has-[:focus-visible]:outline has-[:focus-visible]:outline-3">
              <input type="radio" name="agenda-scope" className="sr-only" checked={only === v} onChange={() => setOnly(v)} />
              {l}
            </label>
          ))}
        </fieldset>
        <div>
          <label htmlFor={selId} className="block text-sm font-semibold">
            Spazio
          </label>
          <select id={selId} value={space} onChange={(e) => setSpace(e.target.value)} className="min-h-11 max-w-full rounded-[10px] border border-field bg-surface px-3">
            <option value="">Tutti</option>
            {spaces.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </div>
        <p className="w-full text-sm text-ink-2" aria-live="polite">
          {list.length} {list.length === 1 ? 'evento' : 'eventi'} in programma
        </p>
      </div>

      {list.length === 0 ? (
        <EmptyState icon="agenda" title="Nessun evento con questi filtri" action={<Button onClick={() => { setOnly('tutti'); setSpace('') }}>Mostra tutti</Button>} />
      ) : (
        <div className="space-y-6">
          {[...groups].map(([day, evs]) => (
            <section key={day} aria-labelledby={`d-${day}`}>
              <h2 id={`d-${day}`} className="mb-1 text-base font-bold first-letter:uppercase">
                {longDate(evs[0].event!.start)}
              </h2>
              <ul className="rounded-[16px] bg-surface px-4">
                {evs.map((e) => {
                  const r = e.event!.rsvp[ws.me]
                  return (
                    <ItemRow
                      key={e.id}
                      item={e}
                      tag={`${time(e.event!.start)} – ${time(e.event!.end)}`}
                      meta={`${spaceName(ws.spaces, e.homeSpaceId)} · ${r === 'si' ? 'Partecipi' : r === 'forse' ? 'Forse' : r === 'no' ? 'Non partecipi' : 'Non hai risposto'}`}
                      actions={
                        !r && (
                          <Button
                            aria-label={`Partecipo: ${e.title}`}
                            onClick={() =>
                              act.mutate({ type: 'rsvp', itemId: e.id, value: 'si' }, { onSuccess: () => toast({ tone: 'ok', text: `Partecipazione confermata: ${e.title}.` }) })
                            }
                          >
                            Partecipo
                          </Button>
                        )
                      }
                    />
                  )
                })}
              </ul>
            </section>
          ))}
        </div>
      )}
    </>
  )
}
