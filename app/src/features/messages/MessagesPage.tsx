import { useEffect } from 'react'
import { Link, useParams } from 'react-router'
import { useAct, useWs } from '../../data/queries'
import { threads, type ThreadRef } from '../../data/selectors'
import { PageTitle } from '../../layout/Shell'
import { Icon } from '../../ui/Icon'
import { SpaceMark } from '../../ui/SpaceMark'
import { EmptyState } from '../../ui/States'
import { KIND } from '../../ui/labels'
import { relDay, time } from '../../ui/format'
import { Thread } from './Thread'
import { NotFound } from '../NotFound'

// Messaggi: tutte le conversazioni in un elenco, comprese quelle che vivono
// dentro un contenuto (attività, evento...). Le conversazioni dei contenuti
// aprono il contenuto stesso: la discussione non si separa dal suo oggetto.
// Desktop: elenco + conversazione affiancati. Mobile: due schermate.
export function MessagesPage() {
  const { threadId } = useParams()
  const ws = useWs()
  const list = threads(ws)
  const current = threadId ? list.find((t) => t.id === threadId && t.kind === 'conversazione') : undefined

  if (threadId && !current) return <NotFound title="Conversazione non trovata" />

  return (
    <>
      <div className={current ? 'hidden lg:block' : ''}>
        <PageTitle>Messaggi</PageTitle>
      </div>
      <div className="lg:grid lg:grid-cols-[22rem_minmax(0,1fr)] lg:gap-8">
        <section aria-label="Elenco delle conversazioni" className={current ? 'hidden lg:block' : ''}>
          {list.length === 0 ? (
            <EmptyState icon="messaggi" title="Nessuna conversazione">
              Le conversazioni nascono dentro eventi, attività e spazi: le troverai qui.
            </EmptyState>
          ) : (
            <ul className="rounded-[16px] bg-surface p-2">
              {list.map((t) => (
                <ThreadLink key={t.id} t={t} active={t.id === threadId} />
              ))}
            </ul>
          )}
        </section>
        <section aria-label="Conversazione" className={current ? '' : 'hidden lg:block'}>
          {current ? (
            <ConversationView t={current} />
          ) : (
            <p className="hidden rounded-[16px] border border-dashed border-field/60 p-6 text-ink-2 lg:block">Scegli una conversazione dall'elenco.</p>
          )}
        </section>
      </div>
    </>
  )
}

function ThreadLink({ t, active }: { t: ThreadRef; active: boolean }) {
  const ws = useWs()
  const space = t.spaceId ? ws.spaces.find((s) => s.id === t.spaceId) : undefined
  const who = t.last ? (t.last.authorId === ws.me ? 'Tu' : ws.people.find((p) => p.id === t.last!.authorId)?.name.split(' ')[0]) : ''
  const to = t.kind === 'conversazione' ? `/messaggi/${t.id}` : `/c/${t.id}`
  const context =
    t.kind === 'contenuto' ? `${KIND[t.item!.kind].label} · ${space?.name ?? ''}` : t.conversation!.kind === 'diretta' ? 'Messaggio diretto' : 'Discussione dello spazio'
  return (
    <li>
      <Link
        to={to}
        aria-current={active ? 'page' : undefined}
        className={`flex min-h-16 items-start gap-3 rounded-[10px] p-3 hover:bg-paper ${active ? 'bg-signal-soft' : ''}`}
      >
        <span className="mt-1 grid size-8 shrink-0 place-items-center">
          {t.kind === 'contenuto' ? (
            <Icon name={KIND[t.item!.kind].icon} />
          ) : space ? (
            <SpaceMark kind={space.kind} size={16} />
          ) : (
            <Icon name="persona" />
          )}
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-baseline gap-2">
            <span className={`min-w-0 flex-1 truncate ${t.unread ? 'font-extrabold' : 'font-semibold'}`}>{t.title}</span>
            {t.last && <span className="shrink-0 text-xs text-ink-2">{relDay(t.last.at)}</span>}
          </span>
          <span className="block text-xs text-ink-2">{context}</span>
          {t.last && (
            <span className="mt-0.5 block truncate text-sm text-ink-2">
              {who}: {t.last.text}
            </span>
          )}
        </span>
        {t.unread > 0 && (
          <span className="mt-1 rounded-full bg-ink px-2 text-xs font-bold leading-5 text-white">
            {t.unread}
            <span className="sr-only"> non letti</span>
          </span>
        )}
      </Link>
    </li>
  )
}

function ConversationView({ t }: { t: ThreadRef }) {
  const act = useAct()
  const c = t.conversation!
  useEffect(() => {
    if (t.unread) act.mutate({ type: 'readConversation', conversationId: c.id })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [c.id])
  return (
    <div>
      <Link to="/messaggi" className="-ml-2 mb-2 inline-flex min-h-11 items-center gap-1 rounded-[10px] px-2 text-sm font-semibold hover:bg-ink/[0.06] lg:hidden">
        <Icon name="indietro" size={18} /> Tutti i messaggi
      </Link>
      <h1 className="mb-1 text-2xl font-extrabold lg:text-xl">{t.title}</h1>
      <p className="mb-3 text-sm text-ink-2">
        {c.kind === 'diretta' ? 'Conversazione privata tra voi due.' : 'Visibile a tutte le persone dello spazio.'}
        {c.messages.at(-1) ? ` Ultimo messaggio ${relDay(c.messages.at(-1)!.at)} alle ${time(c.messages.at(-1)!.at)}.` : ''}
      </p>
      <Thread
        messages={c.messages}
        canWrite
        onSend={(text, done) => act.mutate({ type: 'message', conversationId: c.id, text }, { onSuccess: done })}
        sending={act.isPending}
        label={`Scrivi a ${t.title}`}
      />
    </div>
  )
}
