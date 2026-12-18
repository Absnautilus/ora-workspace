import { useEffect, useId, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { accessTo, atLeast, canClaim, contextsOf, membersOf } from '../../data/auth'
import { useAct, useWs } from '../../data/queries'
import type { Item, Rsvp } from '../../data/types'
import { PageTitle } from '../../layout/Shell'
import { Button } from '../../ui/Button'
import { Dialog } from '../../ui/Dialog'
import { Icon } from '../../ui/Icon'
import { SpaceMark } from '../../ui/SpaceMark'
import { useToast } from '../../ui/Toast'
import { ACCESS, KIND, TASK_STATUS } from '../../ui/labels'
import { dueLabel, longDate, relDay, time } from '../../ui/format'
import { NotFound } from '../NotFound'
import { Thread } from '../messages/Thread'

// Pagina unica per ogni contenuto: qualunque sia il contesto da cui ci si
// arriva (Oggi, Agenda, uno spazio, la ricerca) si apre sempre lo stesso
// oggetto, con la sua conversazione e i suoi allegati. Niente copie.
export function ItemPage() {
  const { itemId } = useParams()
  const ws = useWs()
  const act = useAct()
  const send = useAct()
  const toast = useToast()
  const it = ws.items.find((i) => i.id === itemId)

  useEffect(() => {
    if (it && !it.readBy.includes(ws.me)) act.mutate({ type: 'read', itemId: it.id })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [it?.id])

  if (!it) return <NotFound title="Contenuto non trovato" />
  const access = accessTo(ws, ws.me, it)!
  const home = ws.spaces.find((s) => s.id === it.homeSpaceId)
  const author = ws.people.find((p) => p.id === it.authorId)

  return (
    <article>
      <BackLink />
      <PageTitle
        eyebrow={
          <span className="inline-flex flex-wrap items-center gap-x-2">
            <span className="inline-flex items-center gap-1.5 font-semibold text-ink">
              <Icon name={KIND[it.kind].icon} size={18} /> {KIND[it.kind].label}
            </span>
            <span aria-hidden="true">·</span>
            {home && (
              <Link to={`/spazi/${home.id}`} className="inline-flex min-h-11 items-center gap-1.5 rounded underline underline-offset-2">
                <SpaceMark kind={home.kind} size={12} />
                {home.name}
              </Link>
            )}
          </span>
        }
      >
        {it.title}
      </PageTitle>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_19rem] lg:gap-10">
        <div className="min-w-0 space-y-6">
          {it.event && <EventPanel it={it} />}
          {it.task && <TaskPanel it={it} canEdit={atLeast(access, 'modifica')} />}
          {it.request && <RequestPanel it={it} />}
          {it.decision && <DecisionPanel it={it} />}

          <div>
            <p className="max-w-prose whitespace-pre-line text-lg">{it.body}</p>
            <p className="mt-2 text-sm text-ink-2">
              Pubblicato da {author?.name ?? 'una persona'} {relDay(it.createdAt)}
            </p>
          </div>

          {!!it.files?.length && (
            <section aria-labelledby="h-files">
              <h2 id="h-files" className="mb-2 text-lg font-bold">
                Allegati
              </h2>
              <ul className="divide-y divide-line rounded-[16px] bg-surface px-4">
                {it.files.map((f, i) => (
                  <li key={f.name + i} className="flex min-h-14 items-center gap-3 py-2">
                    <Icon name="file" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold">{f.name}</span>
                      <span className="block text-sm text-ink-2">
                        Versione {f.version} · {f.size}
                        {i === it.files!.length - 1 && it.files!.length > 1 ? ' · la più recente' : ''}
                      </span>
                    </span>
                    <Button variant="quiet" aria-label={`Scarica ${f.name}`} onClick={() => toast({ tone: 'ok', text: `Download simulato: ${f.name}.` })}>
                      Scarica
                    </Button>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section aria-labelledby="h-thread">
            <h2 id="h-thread" className="mb-2 text-lg font-bold">
              Conversazione
            </h2>
            <Thread
              messages={it.thread}
              canWrite={atLeast(access, 'commenta')}
              readOnlyNote="Puoi leggere questo contenuto ma non commentarlo."
              onSend={(text, done) => send.mutate({ type: 'comment', itemId: it.id, text }, { onSuccess: done, onError: (e) => toast({ tone: 'error', text: e.message }) })}
              sending={send.isPending}
              label={`Scrivi un commento su «${it.title}»`}
            />
          </section>
        </div>

        <aside className="space-y-6" aria-label="Visibilità e notifiche">
          <AudiencePanel it={it} />
        </aside>
      </div>
    </article>
  )
}

function BackLink() {
  const nav = useNavigate()
  return (
    <button onClick={() => (history.length > 1 ? nav(-1) : nav('/'))} className="-ml-2 mb-3 inline-flex min-h-11 items-center gap-1 rounded-[10px] px-2 text-sm font-semibold hover:bg-ink/[0.06]">
      <Icon name="indietro" size={18} /> Indietro
    </button>
  )
}

function Fact({ icon, children }: { icon: Parameters<typeof Icon>[0]['name']; children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-3">
      <Icon name={icon} className="mt-0.5" />
      <div>{children}</div>
    </div>
  )
}

function EventPanel({ it }: { it: Item }) {
  const ws = useWs()
  const act = useAct()
  const toast = useToast()
  const e = it.event!
  const mine = e.rsvp[ws.me]
  const yes = Object.values(e.rsvp).filter((v) => v === 'si').length
  const opts: [Rsvp, string][] = [
    ['si', 'Partecipo'],
    ['forse', 'Forse'],
    ['no', 'Non partecipo'],
  ]
  return (
    <section aria-label="Dettagli dell'evento" className="space-y-3 rounded-[16px] bg-surface p-5">
      <Fact icon="orologio">
        <span className="font-bold first-letter:uppercase">{longDate(e.start)}</span>
        <br />
        dalle {time(e.start)} alle {time(e.end)}
      </Fact>
      <Fact icon="luogo">{e.place || 'Luogo da definire'}</Fact>
      <fieldset className="border-t border-line pt-4">
        <legend className="mb-2 font-bold">Partecipi?</legend>
        <div className="flex flex-wrap gap-2">
          {opts.map(([v, l]) => (
            <label
              key={v}
              className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-[10px] border border-field px-4 font-semibold has-[:checked]:border-ink has-[:checked]:bg-ink has-[:checked]:text-white has-[:focus-visible]:outline has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2"
            >
              <input
                type="radio"
                name={`rsvp-${it.id}`}
                className="sr-only"
                checked={mine === v}
                onChange={() =>
                  act.mutate(
                    { type: 'rsvp', itemId: it.id, value: v },
                    { onSuccess: () => toast({ tone: 'ok', text: `Risposta salvata: ${l.toLowerCase()}.` }), onError: (er) => toast({ tone: 'error', text: er.message }) },
                  )
                }
              />
              {mine === v && <Icon name="spunta" size={18} />}
              {l}
            </label>
          ))}
        </div>
        <p className="mt-2 text-sm text-ink-2">{yes === 0 ? 'Nessuna conferma finora.' : `${yes} ${yes === 1 ? 'persona ha confermato' : 'persone hanno confermato'}.`}</p>
      </fieldset>
    </section>
  )
}

function TaskPanel({ it, canEdit }: { it: Item; canEdit: boolean }) {
  const ws = useWs()
  const act = useAct()
  const toast = useToast()
  const nav = useNavigate()
  const [review, setReview] = useState(false)
  const t = it.task!
  const isMine = t.assigneeIds.includes(ws.me)
  const names = t.assigneeIds.map((id) => ws.people.find((p) => p.id === id)?.name ?? 'Persona').join(', ')
  const statusId = useId()
  const approvers = membersOf(ws, it.homeSpaceId)
    .filter((m) => m.role === 'coordinatore' && m.personId !== ws.me)
    .map((m) => ws.people.find((p) => p.id === m.personId)!)
    .filter(Boolean)
  const [approver, setApprover] = useState(approvers[0]?.id ?? '')
  const [note, setNote] = useState('')

  return (
    <section aria-label="Dettagli dell'attività" className="space-y-3 rounded-[16px] bg-surface p-5">
      <Fact icon="persona">
        Assegnata a <strong>{isMine ? 'te' : names}</strong>
      </Fact>
      <Fact icon="orologio">
        Scadenza: <strong>{dueLabel(t.due)}</strong>
      </Fact>
      <div className="flex flex-wrap items-center gap-3 border-t border-line pt-4">
        <label htmlFor={statusId} className="font-bold">
          Stato
        </label>
        {isMine || canEdit ? (
          <select
            id={statusId}
            value={t.status}
            onChange={(e) => {
              const v = e.target.value as typeof t.status
              act.mutate({ type: 'taskStatus', itemId: it.id, status: v }, { onSuccess: () => toast({ tone: 'ok', text: `Stato aggiornato: ${TASK_STATUS[v]}.` }) })
            }}
            className="min-h-11 rounded-[10px] border border-field bg-surface px-3"
          >
            {Object.entries(TASK_STATUS).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        ) : (
          <span id={statusId}>{TASK_STATUS[t.status]}</span>
        )}
      </div>
      {isMine && t.status !== 'fatto' && t.status !== 'in_revisione' && (
        <div className="flex flex-wrap gap-2">
          <Button
            icon="carica"
            busy={act.isPending}
            onClick={() =>
              act.mutate({ type: 'uploadVersion', itemId: it.id }, { onSuccess: () => toast({ tone: 'ok', text: 'Nuova versione caricata (simulazione).' }) })
            }
          >
            Carica nuova versione
          </Button>
          {approvers.length > 0 && (
            <Button variant="primary" icon="invia" onClick={() => setReview(true)}>
              Invia in revisione
            </Button>
          )}
        </div>
      )}
      {t.status === 'in_revisione' && <p className="rounded-[10px] bg-signal-soft p-3 text-sm">In revisione: riceverai l'esito qui e in Oggi.</p>}

      <Dialog
        open={review}
        onClose={() => setReview(false)}
        title="Invia in revisione"
        description="Chi approva riceve una richiesta con l'ultima versione allegata. Il pubblico resta lo stesso dell'attività."
        footer={
          <>
            <Button onClick={() => setReview(false)}>Annulla</Button>
            <Button
              variant="primary"
              busy={act.isPending}
              onClick={() =>
                act.mutate(
                  { type: 'submitForReview', itemId: it.id, approverId: approver, note },
                  {
                    onSuccess: (r) => {
                      setReview(false)
                      toast({ tone: 'ok', text: 'Richiesta di revisione inviata.', action: r.id ? { label: 'Apri', run: () => nav(`/c/${r.id}`) } : undefined })
                    },
                    onError: (e) => toast({ tone: 'error', text: e.message }),
                  },
                )
              }
            >
              Invia
            </Button>
          </>
        }
      >
        <fieldset>
          <legend className="mb-2 font-bold">Chi approva</legend>
          {approvers.map((p) => (
            <label key={p.id} className="flex min-h-11 items-center gap-3">
              <input type="radio" name="approver" className="size-5 accent-ink" checked={approver === p.id} onChange={() => setApprover(p.id)} />
              {p.name} <span className="text-sm text-ink-2">— coordina questo spazio</span>
            </label>
          ))}
        </fieldset>
        <label className="mt-4 block font-bold" htmlFor="review-note">
          Nota (facoltativa)
        </label>
        <textarea id="review-note" rows={3} value={note} onChange={(e) => setNote(e.target.value)} className="mt-1 w-full rounded-[10px] border border-field p-3" />
      </Dialog>
    </section>
  )
}

function RequestPanel({ it }: { it: Item }) {
  const ws = useWs()
  const act = useAct()
  const toast = useToast()
  const r = it.request!
  const [open, setOpen] = useState<null | boolean>(null)
  const [note, setNote] = useState('')
  const [log, setLog] = useState(true)
  const [err, setErr] = useState('')
  const isApprover = r.approverIds.includes(ws.me) && r.status === 'in_attesa'
  const toSpace = r.toSpaceId ? ws.spaces.find((s) => s.id === r.toSpaceId) : undefined
  const claimed = r.claimedBy ? ws.people.find((p) => p.id === r.claimedBy) : undefined
  const related = r.relatedItemId ? ws.items.find((i) => i.id === r.relatedItemId) : undefined
  const statusText = { in_attesa: 'In attesa', approvata: 'Approvata', respinta: 'Respinta' }[r.status]

  return (
    <section aria-label="Dettagli della richiesta" className="space-y-3 rounded-[16px] bg-surface p-5">
      <Fact icon="richiesta">
        Stato: <strong>{statusText}</strong>
        {r.outcomeNote ? ` — «${r.outcomeNote}»` : ''}
      </Fact>
      {toSpace ? (
        <Fact icon="spazi">
          Indirizzata al gruppo <Link className="font-bold underline" to={`/spazi/${toSpace.id}`}>{toSpace.name}</Link>
          {claimed ? ` · presa in carico da ${claimed.id === ws.me ? 'te' : claimed.name}` : ' · nessuno l\'ha ancora presa in carico'}
        </Fact>
      ) : (
        <Fact icon="persona">
          Approva: <strong>{r.approverIds.map((id) => (id === ws.me ? 'tu' : ws.people.find((p) => p.id === id)?.name)).join(', ')}</strong>
        </Fact>
      )}
      <Fact icon="orologio">Risposta {dueLabel(r.due)}</Fact>
      {related && (
        <Fact icon="attivita">
          Riguarda l'attività <Link className="font-bold underline" to={`/c/${related.id}`}>{related.title}</Link>
        </Fact>
      )}
      {isApprover && (
        <div className="flex flex-wrap gap-2 border-t border-line pt-4">
          <Button variant="primary" icon="spunta" onClick={() => setOpen(true)}>
            Approva
          </Button>
          <Button onClick={() => setOpen(false)}>Respingi</Button>
        </div>
      )}
      {canClaim(ws, ws.me, it) && (
        <div className="border-t border-line pt-4">
          <Button
            variant="primary"
            busy={act.isPending}
            onClick={() =>
              act.mutate(
                { type: 'claim', itemId: it.id },
                { onSuccess: () => toast({ tone: 'ok', text: `Hai preso in carico la richiesta. ${ws.people.find((p) => p.id === it.authorId)?.name ?? 'Chi l\'ha inviata'} riceverà un avviso.` }) },
              )
            }
          >
            Prendi in carico
          </Button>
          <p className="mt-2 text-sm text-ink-2">Il resto del gruppo vedrà che te ne occupi tu, così non si lavora due volte.</p>
        </div>
      )}

      <Dialog
        open={open !== null}
        onClose={() => {
          setOpen(null)
          setErr('')
        }}
        title={open ? 'Approva la richiesta' : 'Respingi la richiesta'}
        description={it.title}
        footer={
          <>
            <Button onClick={() => setOpen(null)}>Annulla</Button>
            <Button
              variant={open ? 'primary' : 'danger'}
              busy={act.isPending}
              onClick={() => {
                if (!open && !note.trim()) {
                  setErr('Scrivi il motivo: chi ha inviato la richiesta deve sapere cosa cambiare.')
                  document.getElementById('decide-note')?.focus()
                  return
                }
                act.mutate(
                  { type: 'decide', itemId: it.id, approve: !!open, note: note.trim(), logDecision: !!open && log },
                  {
                    onSuccess: () => {
                      setOpen(null)
                      toast({ tone: 'ok', text: open ? `Approvata${log ? ' e registrata tra le decisioni' : ''}.` : 'Richiesta respinta. Chi l\'ha inviata riceverà la motivazione.' })
                    },
                    onError: (e) => setErr(e.message),
                  },
                )
              }}
            >
              {open ? 'Approva' : 'Respingi'}
            </Button>
          </>
        }
      >
        <label htmlFor="decide-note" className="block font-bold">
          {open ? 'Nota (facoltativa)' : 'Motivo (obbligatorio)'}
        </label>
        <textarea
          id="decide-note"
          rows={3}
          value={note}
          aria-invalid={!!err || undefined}
          aria-describedby={err ? 'decide-err' : undefined}
          onChange={(e) => {
            setNote(e.target.value)
            setErr('')
          }}
          className="mt-1 w-full rounded-[10px] border border-field p-3 aria-[invalid]:border-danger aria-[invalid]:border-2"
        />
        {err && (
          <p id="decide-err" className="mt-1 flex items-center gap-1 text-sm font-semibold text-danger">
            <Icon name="allerta" size={16} /> {err}
          </p>
        )}
        {open && (
          <label className="mt-4 flex items-start gap-3">
            <input type="checkbox" className="mt-1 size-5 accent-ink" checked={log} onChange={(e) => setLog(e.target.checked)} />
            <span>
              <span className="block font-semibold">Registra nel registro delle decisioni</span>
              <span className="block text-sm text-ink-2">Sarà visibile alle stesse persone che vedono la richiesta, con il collegamento a questa pagina.</span>
            </span>
          </label>
        )}
      </Dialog>
    </section>
  )
}

function DecisionPanel({ it }: { it: Item }) {
  const ws = useWs()
  const d = it.decision!
  const by = ws.spaces.find((s) => s.id === d.bySpaceId)
  const src = d.sourceItemId ? ws.items.find((i) => i.id === d.sourceItemId) : undefined
  return (
    <section aria-label="Dettagli della decisione" className="space-y-3 rounded-[16px] border-l-4 border-ink bg-surface p-5">
      <Fact icon="decisione">
        Decisa il <strong>{new Date(d.date).toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' })}</strong>
        {by ? ` da ${by.name}` : ''}
      </Fact>
      {src && (
        <Fact icon="info">
          Origine: <Link className="font-bold underline" to={`/c/${src.id}`}>{src.title}</Link>
        </Fact>
      )}
    </section>
  )
}

function AudiencePanel({ it }: { it: Item }) {
  const ws = useWs()
  const act = useAct()
  const toast = useToast()
  const access = accessTo(ws, ws.me, it)!
  const contexts = contextsOf(ws, it)
  const following = it.followers.includes(ws.me)
  return (
    <>
      <section aria-labelledby="h-where">
        <h2 id="h-where" className="mb-2 font-bold">
          Compare in
        </h2>
        <ul className="space-y-1">
          {contexts.map((s) => (
            <li key={s.id}>
              <Link to={`/spazi/${s.id}`} className="flex min-h-11 items-center gap-2 rounded-[10px] px-2 hover:bg-ink/[0.06]">
                <SpaceMark kind={s.kind} />
                <span className="underline-offset-2 hover:underline">{s.name}</span>
              </Link>
            </li>
          ))}
        </ul>
        {contexts.length > 1 && <p className="mt-1 text-sm text-ink-2">È lo stesso contenuto in tutti gli spazi: commenti e allegati sono condivisi.</p>}
      </section>
      <section aria-labelledby="h-who">
        <h2 id="h-who" className="mb-2 flex items-center gap-2 font-bold">
          <Icon name="lucchetto" size={18} /> Chi può accedere
        </h2>
        <ul className="space-y-2 text-sm">
          {it.grants.map((g, i) => {
            const name =
              g.target.type === 'space'
                ? ws.spaces.find((s) => s.id === g.target.id)?.name
                : g.target.id === ws.me
                  ? 'Tu'
                  : ws.people.find((p) => p.id === g.target.id)?.name ?? 'Una persona'
            return (
              <li key={i}>
                <strong>{name}</strong>
                {g.includeDescendants ? ' e strutture sottostanti' : ''} — {ACCESS[g.access].label.toLowerCase()}
              </li>
            )
          })}
        </ul>
        <p className="mt-3 rounded-[10px] bg-paper p-3 text-sm ring-1 ring-line">
          <strong>{{ vede: 'Puoi vedere', commenta: 'Puoi commentare', modifica: 'Puoi modificare', gestisce: 'Gestisci' }[access]}</strong>: {ACCESS[access].hint.toLowerCase()}.
        </p>
      </section>
      <section aria-labelledby="h-notif">
        <h2 id="h-notif" className="mb-2 font-bold">
          Notifiche
        </h2>
        <label className="flex min-h-11 items-start gap-3">
          <input
            type="checkbox"
            className="mt-1 size-5 accent-ink"
            checked={following}
            onChange={(e) => {
              const on = e.target.checked
              act.mutate(
                { type: 'follow', itemId: it.id, on },
                { onSuccess: () => toast({ tone: 'ok', text: on ? 'Riceverai gli aggiornamenti.' : 'Non riceverai più aggiornamenti su questo contenuto.' }) },
              )
            }}
          />
          <span>
            Segui questo contenuto
            <span className="block text-sm text-ink-2">Avvisi per nuovi commenti e cambi di stato.</span>
          </span>
        </label>
      </section>
    </>
  )
}
