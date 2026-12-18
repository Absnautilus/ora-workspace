import { useState } from 'react'
import { Link, NavLink, useParams } from 'react-router'
import { canManageMembers, canSeeAnalytics, descendants, K_ANONYMITY, lineage, membersOf, roleIn } from '../../data/auth'
import { useAct, useWs } from '../../data/queries'
import { itemsInSpace } from '../../data/selectors'
import type { Item, Role, Space, TaskStatus } from '../../data/types'
import { useCreate } from '../../layout/Shell'
import { Button } from '../../ui/Button'
import { Dialog } from '../../ui/Dialog'
import { Icon } from '../../ui/Icon'
import { ItemRow, spaceName } from '../../ui/ItemRow'
import { SpaceMark } from '../../ui/SpaceMark'
import { EmptyState } from '../../ui/States'
import { useToast } from '../../ui/Toast'
import { LEVEL, ROLE, SPACE_KIND, TASK_STATUS } from '../../ui/labels'
import { dueLabel, relDay, time } from '../../ui/format'
import { NotFound } from '../NotFound'

type Tab = { slug: string; label: string; show: boolean }

// Pagina di uno spazio (territorio, gruppo o progetto): stessa struttura
// per tutti i tipi, schede che compaiono solo se servono a chi guarda.
export function SpacePage() {
  const { spaceId, tab = 'bacheca' } = useParams()
  const ws = useWs()
  const create = useCreate()
  const space = ws.spaces.find((s) => s.id === spaceId)
  if (!space) return <NotFound title="Spazio non trovato" />

  const role = roleIn(ws, ws.me, space.id)
  const admin = canManageMembers(ws, ws.me, space.id)
  const tabs: Tab[] = [
    { slug: 'bacheca', label: 'Bacheca', show: true },
    { slug: 'agenda', label: 'Agenda', show: true },
    { slug: 'lavoro', label: 'Lavoro', show: !!role },
    { slug: 'documenti', label: 'Documenti', show: true },
    { slug: 'decisioni', label: 'Decisioni', show: true },
    { slug: 'persone', label: 'Persone', show: true },
    { slug: 'andamento', label: 'Andamento', show: canSeeAnalytics(ws, ws.me, space.id) },
    { slug: 'registro', label: 'Registro', show: admin },
  ].filter((t) => t.show)
  const current = tabs.find((t) => t.slug === tab) ?? tabs[0]
  const path = lineage(ws, space.id)
  const conv = ws.conversations.find((c) => c.spaceId === space.id)
  const items = itemsInSpace(ws, space.id)

  return (
    <>
      {/* Percorso come "rete": i nodi collegati mostrano dove si colloca lo spazio */}
      {path.length > 1 && (
        <nav aria-label="Percorso nell'organizzazione" className="mb-3 overflow-x-auto">
          <ol className="flex items-center gap-0 text-sm text-ink-2">
            {path.slice(0, -1).map((p) => (
              <li key={p.id} className="flex shrink-0 items-center">
                <Link to={`/spazi/${p.id}`} className="inline-flex min-h-11 items-center gap-1.5 rounded px-1 underline-offset-2 hover:underline">
                  <SpaceMark kind={p.kind} size={10} />
                  {p.name.replace('ORA! ', '')}
                </Link>
                <span aria-hidden="true" className="mx-1 h-px w-4 bg-field" />
              </li>
            ))}
          </ol>
        </nav>
      )}
      <header className="mb-5 flex flex-wrap items-end gap-4">
        <div className="min-w-0 flex-1">
          <h1 className="flex items-center gap-3 text-[1.75rem] font-extrabold leading-tight lg:text-[2.1rem]">
            <SpaceMark kind={space.kind} size={22} />
            {space.name}
          </h1>
          <p className="mt-1 text-ink-2">
            {space.level ? `${SPACE_KIND.territorio} ${LEVEL[space.level].toLowerCase()}` : SPACE_KIND[space.kind]} · {space.headcount} iscritti diretti
            {role ? ` · Tu: ${ROLE[role].toLowerCase()}` : ' · Non ne fai parte'}
          </p>
          {space.involves && (
            <p className="mt-1 text-sm">
              Coinvolge:{' '}
              {space.involves.map((id, i) => (
                <span key={id}>
                  {i > 0 && ', '}
                  <Link className="font-semibold underline underline-offset-2" to={`/spazi/${id}`}>
                    {spaceName(ws.spaces, id)}
                  </Link>
                </span>
              ))}
            </p>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          {conv && (
            <Link to={`/messaggi/${conv.id}`} className="inline-flex min-h-11 items-center gap-2 rounded-[10px] border border-field bg-surface px-4 text-sm font-semibold hover:bg-paper">
              <Icon name="messaggi" size={18} /> Discussione
            </Link>
          )}
          {role && (
            <Button variant="primary" icon="piu" onClick={() => create({ spaceId: space.id })}>
              Nuovo qui
            </Button>
          )}
        </div>
      </header>

      <nav aria-label={`Sezioni di ${space.name}`} className="-mx-4 mb-6 overflow-x-auto border-b border-line px-4 lg:mx-0 lg:px-0">
        <ul className="flex gap-1">
          {tabs.map((t) => (
            <li key={t.slug}>
              <NavLink
                to={`/spazi/${space.id}/${t.slug}`}
                aria-current={t.slug === current.slug ? 'page' : undefined}
                className={`inline-flex min-h-12 items-center whitespace-nowrap border-b-[3px] px-3 font-semibold ${t.slug === current.slug ? 'border-ink text-ink' : 'border-transparent text-ink-2 hover:text-ink'}`}
              >
                {t.label}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>

      <h2 className="sr-only">{current.label}</h2>
      {current.slug === 'bacheca' && <Board items={items} space={space} />}
      {current.slug === 'agenda' && <List items={items.filter((i) => i.event)} empty="Nessun evento in programma." event />}
      {current.slug === 'lavoro' && <Work items={items.filter((i) => i.task || i.request)} />}
      {current.slug === 'documenti' && <List items={items.filter((i) => i.kind === 'documento' || i.files?.length)} empty="Nessun documento condiviso con te in questo spazio." />}
      {current.slug === 'decisioni' && <List items={items.filter((i) => i.kind === 'decisione')} empty="Nessuna decisione registrata." />}
      {current.slug === 'persone' && <People space={space} />}
      {current.slug === 'andamento' && <Analytics space={space} />}
      {current.slug === 'registro' && <Audit space={space} />}
    </>
  )
}

function Board({ items, space }: { items: Item[]; space: Space }) {
  const ws = useWs()
  const visible = items.filter((i) => i.kind !== 'attivita').sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  return visible.length === 0 ? (
    <EmptyState icon="avviso" title="Ancora niente qui">
      {roleIn(ws, ws.me, space.id) ? 'Pubblica un avviso o un evento con «Nuovo qui».' : 'Non ci sono contenuti di questo spazio condivisi con te.'}
    </EmptyState>
  ) : (
    <ul className="rounded-[16px] bg-surface px-4">
      {visible.map((i) => (
        <ItemRow key={i.id} item={i} unread={!i.readBy.includes(ws.me)} meta={`${i.homeSpaceId === space.id ? '' : `da ${spaceName(ws.spaces, i.homeSpaceId)} · `}${relDay(i.createdAt)}`} />
      ))}
    </ul>
  )
}

function List({ items, empty, event }: { items: Item[]; empty: string; event?: boolean }) {
  const ws = useWs()
  if (!items.length) return <EmptyState title={empty} icon="info" />
  return (
    <ul className="rounded-[16px] bg-surface px-4">
      {items.map((i) => (
        <ItemRow
          key={i.id}
          item={i}
          tag={event ? `${relDay(i.event!.start)}, ${time(i.event!.start)}` : undefined}
          meta={event ? i.event!.place : `${spaceName(ws.spaces, i.homeSpaceId)} · ${relDay(i.createdAt)}`}
        />
      ))}
    </ul>
  )
}

// Lavoro: colonne per stato su desktop, sezioni impilate su mobile.
// Lo spostamento avviene con un menu, non con il trascinamento (WCAG 2.5.7).
function Work({ items }: { items: Item[] }) {
  const ws = useWs()
  const act = useAct()
  const toast = useToast()
  const tasks = items.filter((i) => i.task)
  const requests = items.filter((i) => i.request && i.request.status === 'in_attesa')
  const cols: TaskStatus[] = ['da_fare', 'in_corso', 'in_revisione', 'fatto']
  if (!items.length) return <EmptyState title="Nessuna attività o richiesta aperta." />
  return (
    <div className="space-y-8">
      {requests.length > 0 && (
        <section aria-labelledby="h-req">
          <h3 id="h-req" className="mb-1 font-bold">
            Richieste aperte
          </h3>
          <ul className="rounded-[16px] bg-surface px-4">
            {requests.map((r) => (
              <ItemRow key={r.id} item={r} meta={`Risposta ${dueLabel(r.request!.due)}`} />
            ))}
          </ul>
        </section>
      )}
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {cols.map((c) => {
          const list = tasks.filter((t) => t.task!.status === c)
          return (
            <section key={c} aria-labelledby={`col-${c}`} className="rounded-[16px] bg-surface p-3">
              <h3 id={`col-${c}`} className="px-1 pb-2 font-bold">
                {TASK_STATUS[c]} <span className="font-normal text-ink-2">({list.length})</span>
              </h3>
              {list.length === 0 ? (
                <p className="px-1 pb-2 text-sm text-ink-2">Nessuna attività.</p>
              ) : (
                <ul className="space-y-2">
                  {list.map((t) => {
                    const who = t.task!.assigneeIds.map((id) => (id === ws.me ? 'tu' : ws.people.find((p) => p.id === id)?.name.split(' ')[0] ?? '—')).join(', ')
                    return (
                      <li key={t.id} className="rounded-[10px] border border-line p-3">
                        <Link to={`/c/${t.id}`} className="font-bold underline-offset-2 hover:underline">
                          {t.title}
                        </Link>
                        <p className="text-sm text-ink-2">
                          {who} · {c === 'fatto' ? 'completata' : dueLabel(t.task!.due)}
                        </p>
                        <label className="mt-2 block text-xs font-semibold">
                          Sposta in
                          <select
                            value={c}
                            onChange={(e) => {
                              const v = e.target.value as TaskStatus
                              act.mutate(
                                { type: 'taskStatus', itemId: t.id, status: v },
                                {
                                  onSuccess: () => toast({ tone: 'ok', text: `«${t.title}» spostata in ${TASK_STATUS[v]}.` }),
                                  onError: (er) => toast({ tone: 'error', text: er.message }),
                                },
                              )
                            }}
                            className="mt-1 block min-h-11 w-full rounded-[8px] border border-field bg-surface px-2 text-sm font-normal"
                          >
                            {cols.map((o) => (
                              <option key={o} value={o}>
                                {TASK_STATUS[o]}
                              </option>
                            ))}
                          </select>
                        </label>
                      </li>
                    )
                  })}
                </ul>
              )}
            </section>
          )
        })}
      </div>
    </div>
  )
}

function People({ space }: { space: Space }) {
  const ws = useWs()
  const act = useAct()
  const toast = useToast()
  const admin = canManageMembers(ws, ws.me, space.id)
  const isMember = !!roleIn(ws, ws.me, space.id)
  const [revoke, setRevoke] = useState<string | null>(null)
  const members = membersOf(ws, space.id).filter((m) => isMember || admin || m.role === 'coordinatore')
  const target = ws.people.find((p) => p.id === revoke)
  return (
    <>
      {!isMember && !admin && <p className="mb-3 text-sm text-ink-2">Non fai parte di questo spazio: vedi solo i referenti.</p>}
      <ul className="rounded-[16px] bg-surface px-4">
        {members.map((m) => {
          const p = ws.people.find((x) => x.id === m.personId)
          return (
            <li key={m.personId} className="flex flex-wrap items-center gap-3 border-b border-line py-3 last:border-b-0">
              <span className="grid size-9 place-items-center rounded-full bg-ink text-xs font-bold text-signal" aria-hidden="true">
                {p?.initials}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-bold">
                  {p?.name}
                  {m.personId === ws.me && ' (tu)'}
                </span>
                {!admin && <span className="block text-sm text-ink-2">{ROLE[m.role]}</span>}
              </span>
              {admin && m.personId !== ws.me && (
                <span className="flex flex-wrap items-center gap-2">
                  <label className="sr-only" htmlFor={`role-${m.personId}`}>
                    Ruolo di {p?.name}
                  </label>
                  <select
                    id={`role-${m.personId}`}
                    value={m.role}
                    onChange={(e) => {
                      const r = e.target.value as Role
                      act.mutate(
                        { type: 'setRole', spaceId: space.id, personId: m.personId, role: r },
                        { onSuccess: () => toast({ tone: 'ok', text: `${p?.name} ora è ${ROLE[r].toLowerCase()}. Operazione registrata.` }) },
                      )
                    }}
                    className="min-h-11 rounded-[10px] border border-field bg-surface px-3"
                  >
                    {Object.entries(ROLE).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                  <Button variant="quiet" className="text-danger" onClick={() => setRevoke(m.personId)}>
                    Revoca<span className="sr-only"> l'accesso di {p?.name}</span>
                  </Button>
                </span>
              )}
              {admin && m.personId === ws.me && <span className="text-sm text-ink-2">{ROLE[m.role]}</span>}
            </li>
          )
        })}
      </ul>
      <Dialog
        open={!!revoke}
        onClose={() => setRevoke(null)}
        title={`Revocare l'accesso di ${target?.name ?? ''}?`}
        footer={
          <>
            <Button onClick={() => setRevoke(null)}>Annulla</Button>
            <Button
              variant="danger"
              busy={act.isPending}
              onClick={() =>
                act.mutate(
                  { type: 'revoke', spaceId: space.id, personId: revoke! },
                  {
                    onSuccess: () => {
                      setRevoke(null)
                      toast({ tone: 'ok', text: `Accesso revocato a ${target?.name}. Operazione registrata.` })
                    },
                    onError: (e) => toast({ tone: 'error', text: e.message }),
                  },
                )
              }
            >
              Revoca l'accesso
            </Button>
          </>
        }
      >
        <ul className="list-disc space-y-1 pl-5">
          <li>Da subito non vedrà più i contenuti condivisi con «{space.name}», né le sue conversazioni.</li>
          <li>Ciò che ha pubblicato resta, con il suo nome.</li>
          <li>Mantiene l'accesso agli altri spazi di cui fa parte.</li>
          <li>L'operazione viene scritta nel registro dello spazio.</li>
        </ul>
      </Dialog>
    </>
  )
}

// Andamento: solo dati aggregati sullo spazio, mai classifiche o profili
// individuali. Sotto la soglia di K persone il dato non viene mostrato.
function Analytics({ space }: { space: Space }) {
  const ws = useWs()
  const sub = descendants(ws, space.id)
  const all = [space, ...sub]
  const ids = new Set(all.map((s) => s.id))
  const items = ws.items.filter((i) => ids.has(i.homeSpaceId))
  const tasks = items.filter((i) => i.task)
  const done = tasks.filter((t) => t.task!.status === 'fatto').length
  const late = tasks.filter((t) => t.task!.status !== 'fatto' && new Date(t.task!.due) < new Date('2026-12-18T09:30:00')).length
  const people = all.reduce((n, s) => n + s.headcount, 0)
  const rows: [string, string, string][] = [
    ['Iscritti nella struttura', `${people}`, `${space.name} e ${sub.length} strutture sottostanti`],
    ['Attività completate', tasks.length ? `${done} su ${tasks.length}` : '—', 'Ultimi 30 giorni'],
    ['Attività oltre la scadenza', `${late}`, 'Da riassegnare o ripianificare'],
    ['Eventi in programma', `${items.filter((i) => i.event).length}`, 'Prossime 4 settimane'],
  ]
  if (people < K_ANONYMITY) return <EmptyState icon="lucchetto" title="Dati non disponibili">Per tutelare la riservatezza, i dati si mostrano solo per gruppi di almeno {K_ANONYMITY} persone.</EmptyState>
  return (
    <>
      <dl className="grid gap-px overflow-hidden rounded-[16px] bg-line sm:grid-cols-2">
        {rows.map(([k, v, h]) => (
          <div key={k} className="bg-surface p-5">
            <dt className="text-sm font-semibold text-ink-2">{k}</dt>
            <dd className="mt-1 text-3xl font-extrabold">{v}</dd>
            <dd className="text-sm text-ink-2">{h}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-4 flex max-w-prose gap-2 text-sm text-ink-2">
        <Icon name="lucchetto" size={18} />
        Dati aggregati sulla struttura. Non esistono statistiche su singole persone, sulle loro opinioni o sulla loro partecipazione.
      </p>
    </>
  )
}

function Audit({ space }: { space: Space }) {
  const ws = useWs()
  const rows = ws.audit.filter((a) => a.spaceId === space.id)
  if (!rows.length) return <EmptyState icon="info" title="Nessuna operazione registrata." />
  return (
    <ol className="rounded-[16px] bg-surface px-4">
      {rows.map((a) => (
        <li key={a.id} className="border-b border-line py-3 last:border-b-0">
          <p>
            <strong>{ws.people.find((p) => p.id === a.actorId)?.name}</strong> {a.action.charAt(0).toLowerCase() + a.action.slice(1)}
          </p>
          <p className="text-sm text-ink-2">
            {relDay(a.at)}, {time(a.at)}
          </p>
        </li>
      ))}
    </ol>
  )
}
