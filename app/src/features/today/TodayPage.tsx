import { Link } from 'react-router'
import { PageTitle } from '../../layout/Shell'
import { useAct, useWs } from '../../data/queries'
import { myAgenda, news, todos, waiting, type Todo } from '../../data/selectors'
import { DEMO_NOW } from '../../data/seed'
import { Button } from '../../ui/Button'
import { ItemRow, spaceName } from '../../ui/ItemRow'
import { EmptyState } from '../../ui/States'
import { useToast } from '../../ui/Toast'
import { daysFromNow, dueLabel, plural, relDay, time } from '../../ui/format'

const REASON: Record<Todo['reason'], string> = {
  assegnata: 'Attività per te',
  approvare: 'Da approvare',
  prendere: 'Richiesta al tuo gruppo',
  invito: 'Invito',
}

// "Oggi" sostituisce Home + Inbox del prototipo precedente: una sola lista,
// ordinata per scadenza, di ciò che chiede un'azione alla persona.
export function TodayPage() {
  const ws = useWs()
  const list = todos(ws)
  const wait = waiting(ws)
  const agenda = myAgenda(ws)
  const fresh = news(ws)
  const urgent = list.filter((t) => daysFromNow(t.when) <= 0).length

  const summary =
    list.length === 0
      ? 'Non hai niente in sospeso.'
      : `${plural(list.length, 'cosa richiede', 'cose richiedono')} una tua risposta${urgent ? `, ${plural(urgent, 'entro oggi', 'entro oggi')}` : ''}.`

  return (
    <>
      <PageTitle eyebrow={DEMO_NOW.toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' })}>Oggi</PageTitle>
      <p className="-mt-3 mb-6 text-lg">{summary}</p>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-10">
        <section aria-labelledby="h-todo">
          <h2 id="h-todo" className="mb-1 text-lg font-bold">
            Da fare
          </h2>
          {list.length === 0 ? (
            <EmptyState title="Tutto in ordine">Quando qualcuno ti assegna un'attività, ti invita o ti chiede un'approvazione, lo trovi qui.</EmptyState>
          ) : (
            <ul className="rounded-[16px] bg-surface px-4">
              {list.map((t) => (
                <TodoRow key={`${t.item.id}-${t.reason}`} t={t} />
              ))}
            </ul>
          )}

          {wait.length > 0 && (
            <details className="mt-6 rounded-[16px] bg-surface px-4 py-1 [&_summary::-webkit-details-marker]:hidden">
              <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2 font-bold">
                <span aria-hidden="true" className="transition-transform [details[open]_&]:rotate-90">
                  ›
                </span>
                In attesa di altri ({wait.length})
              </summary>
              <ul>
                {wait.map((it) => (
                  <ItemRow key={it.id} item={it} tag="In attesa" meta={`${spaceName(ws.spaces, it.homeSpaceId)}`} />
                ))}
              </ul>
            </details>
          )}
        </section>

        <div className="space-y-8">
          <section aria-labelledby="h-agenda">
            <div className="mb-1 flex items-baseline justify-between">
              <h2 id="h-agenda" className="text-lg font-bold">
                I tuoi prossimi appuntamenti
              </h2>
              <Link to="/agenda" className="inline-flex min-h-11 items-center rounded px-1 text-sm font-semibold underline underline-offset-2">
                Agenda
              </Link>
            </div>
            {agenda.length === 0 ? (
              <p className="text-sm text-ink-2">Quando confermi la partecipazione a un evento, compare qui.</p>
            ) : (
              <ul>
                {agenda.map((e) => (
                  <ItemRow key={e.id} item={e} tag={`${relDay(e.event!.start)}, ${time(e.event!.start)}`} meta={e.event!.place} />
                ))}
              </ul>
            )}
          </section>
          <section aria-labelledby="h-news">
            <h2 id="h-news" className="mb-1 text-lg font-bold">
              Novità nei tuoi spazi
            </h2>
            {fresh.length === 0 ? (
              <p className="text-sm text-ink-2">Nessuna novità da leggere.</p>
            ) : (
              <ul>
                {fresh.map((it) => (
                  <ItemRow key={it.id} item={it} unread meta={`${spaceName(ws.spaces, it.homeSpaceId)} · ${relDay(it.createdAt)}`} />
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </>
  )
}

function TodoRow({ t }: { t: Todo }) {
  const ws = useWs()
  const act = useAct()
  const toast = useToast()
  const it = t.item
  const where = spaceName(ws.spaces, it.request?.toSpaceId && t.reason === 'prendere' ? it.homeSpaceId : it.homeSpaceId)
  const when = t.reason === 'invito' ? `${relDay(it.event!.start)} alle ${time(it.event!.start)}` : dueLabel(t.when)
  const late = daysFromNow(t.when) < 0

  let actions = null
  if (t.reason === 'invito')
    actions = (
      <Button
        busy={act.isPending}
        onClick={() =>
          act.mutate(
            { type: 'rsvp', itemId: it.id, value: 'si' },
            {
              onSuccess: () =>
                toast({
                  tone: 'ok',
                  text: `Partecipazione confermata: ${it.title}.`,
                  action: { label: 'Annulla', run: () => act.mutate({ type: 'rsvp', itemId: it.id, value: null }) },
                }),
              onError: (e) => toast({ tone: 'error', text: e.message }),
            },
          )
        }
      >
        Partecipo
      </Button>
    )
  if (t.reason === 'assegnata' && it.task?.status !== 'in_revisione')
    actions = (
      <Button
        icon="spunta"
        busy={act.isPending}
        aria-label={`Segna come fatta: ${it.title}`}
        onClick={() =>
          act.mutate(
            { type: 'taskStatus', itemId: it.id, status: 'fatto' },
            {
              onSuccess: () =>
                toast({
                  tone: 'ok',
                  text: `Attività completata: ${it.title}.`,
                  action: { label: 'Annulla', run: () => act.mutate({ type: 'taskStatus', itemId: it.id, status: it.task!.status }) },
                }),
              onError: (e) => toast({ tone: 'error', text: e.message }),
            },
          )
        }
      >
        Fatta
      </Button>
    )

  return (
    <ItemRow
      item={it}
      tag={REASON[t.reason]}
      meta={
        <>
          {where} · <span className={late ? 'font-bold text-danger' : daysFromNow(t.when) === 0 ? 'font-bold text-ink' : ''}>{late ? `⚠ ${when}` : when}</span>
        </>
      }
      actions={actions}
    />
  )
}
