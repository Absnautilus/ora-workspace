import { useState } from 'react';
import { Icon } from '../components/Icon';
import { ObjectDetail } from '../components/ObjectDetail';
import { Avatar, EmptyState, PageHeader, StateView } from '../components/ui';
import { PriorityBadge, SpaceChip } from '../components/Space';
import { inboxThreads, INBOX_LABEL, KIND_LABEL, myTasks, person, PRIORITY_HELP, PRIORITY_ORDER, relative, threadPriority, type Thread } from '../data/selectors';
import { useApp } from '../state/app';
import { openInvites } from '../auth/engine';
import { directory } from '../data/fixtures';
import { InviteRow } from '../components/Invites';
import { href } from '../state/router';
import { DirectThread, dmInbox } from '../components/DirectThread';
import { dmKey, type Conversation } from '../data/directMessages';

type Filter = 'da_gestire' | 'tutto' | 'fatto';
const FILTERS: { v: Filter; label: string }[] = [
  { v: 'da_gestire', label: 'Da gestire' },
  { v: 'tutto', label: 'Tutto' },
  { v: 'fatto', label: 'Fatto' },
];

export function Inbox({ id, tab }: { id?: string; tab?: string }) {
  const app = useApp();
  const [filter, setFilter] = useState<Filter>('da_gestire');
  const threads = inboxThreads(app.persona, app.objects);
  // Gli inviti non sono contenuti: restano finché si risponde, poi spariscono (niente «Fatto»).
  const invites = openInvites(directory, app.persona);
  // Conversazioni dirette: una riga per persona, nello stesso elenco (Inbox unificata).
  const dm = dmInbox(app);
  const dmDone = (c: Conversation) => app.done.has(dmKey(c.otherId));
  const counts = {
    da_gestire: threads.filter((t) => !app.done.has(t.objectId)).length + invites.length + dm.pendingCount,
    tutto: threads.length + invites.length + dm.all.length,
    fatto: threads.filter((t) => app.done.has(t.objectId)).length + dm.all.filter(dmDone).length,
  };
  const dmFor = (p: string) => filter === 'tutto'
    ? dm.all.filter((c) => (p === 'da_fare' ? dm.pending(c) : p === 'da_leggere' && !dm.pending(c)))
    : filter === 'da_gestire' && p === 'da_fare' ? dm.all.filter(dm.pending) : [];
  const dmCurrent = id === 'dm' ? tab : undefined;
  const dueToday = new Set(myTasks(app.persona, app.objects).filter((t) => t.due <= '2026-12-04' && app.taskStatus(t.objectId) !== 'fatto').map((t) => t.objectId));
  const prio = (t: Thread) => threadPriority(t, (oid) => dueToday.has(oid));
  const list = threads.filter((t) => (filter === 'tutto' ? true : filter === 'fatto' ? app.done.has(t.objectId) : !app.done.has(t.objectId)));

  return (
    <div className={`split ${id ? 'split-has-detail' : ''}`}>
      <div className="split-list">
        <PageHeader title="Inbox" subtitle="Messaggi, menzioni, richieste e aggiornamenti. Una riga per contenuto o persona." />
        <div className="filter-bar" role="group" aria-label="Filtra Inbox">
          {FILTERS.map((f) => (
            <button key={f.v} className="filter" aria-pressed={filter === f.v} onClick={() => setFilter(f.v)}>
              {f.label} <span className="count">{counts[f.v]}</span>
            </button>
          ))}
        </div>
        <StateView
          label="l’Inbox"
          isEmpty={filter === 'fatto' ? counts.fatto === 0 : counts[filter] === 0}
          empty={
            filter === 'fatto' ? (
              <EmptyState title="Nessun elemento segnato come fatto" />
            ) : (
              <EmptyState title="Sei in pari">
                <p>Nessun messaggio o richiesta da gestire. Le novità dei tuoi spazi arrivano qui, una sola volta per contenuto.</p>
              </EmptyState>
            )
          }
        >
          {filter === 'fatto' ? (
            <>
              {dm.all.some(dmDone) && <ul className="thread-list">{dm.all.filter(dmDone).map((c) => <DmRow key={c.otherId} c={c} current={dmCurrent} />)}</ul>}
              <ThreadList list={list} current={id} />
            </>
          ) : (
            PRIORITY_ORDER.map((p) => {
              const items = list.filter((t) => prio(t) === p);
              const inv = p === 'da_fare' ? invites : [];
              const dms = dmFor(p);
              if (items.length === 0 && inv.length === 0 && dms.length === 0) return null;
              return (
                <section key={p} className={`prio-group prio-group-${p}`} aria-labelledby={`pg-${p}`}>
                  <h2 id={`pg-${p}`} className="prio-group-h">
                    <PriorityBadge p={p} />
                    <span className="count">{items.length + inv.length + dms.length}</span>
                    <span className="hint">{PRIORITY_HELP[p]}</span>
                  </h2>
                  {inv.length > 0 && <ul className="thread-list">{inv.map((m) => <InviteRow key={m.scope.id} m={m} />)}</ul>}
                  {dms.length > 0 && <ul className="thread-list">{dms.map((c) => <DmRow key={c.otherId} c={c} current={dmCurrent} />)}</ul>}
                  {items.length > 0 && <ThreadList list={items} current={id} />}
                </section>
              );
            })
          )}
        </StateView>
      </div>
      {id && (
        <div className="split-detail">
          {id === 'dm' ? <DirectThread key={tab} otherId={tab ?? ''} /> : <ObjectDetail id={id} from="inbox" />}
        </div>
      )}
    </div>
  );
}

function ThreadList({ list, current }: { list: Thread[]; current?: string }) {
  const app = useApp();
  return (
    <ul className="thread-list">
      {list.map((t) => {
        const isDone = app.done.has(t.objectId);
        const extra = t.entries.length - 1;
        return (
          <li key={t.objectId} className={`thread ${t.objectId === current ? 'thread-current' : ''}`}>
            <a className="thread-link" href={href({ section: 'inbox', id: t.objectId })} aria-current={t.objectId === current ? 'true' : undefined}>
              <Avatar id={t.latest.fromId} />
              <span className="thread-main">
                <span className="thread-top">
                  <span className="thread-title">{t.obj.title}</span>
                  <time className="thread-time" dateTime={t.latest.at}>{relative(t.latest.at)}</time>
                </span>
                <span className="thread-kind">
                  <SpaceChip id={t.obj.homeScope.id} />
                  <span>{t.kinds.map((k) => INBOX_LABEL[k]).join(' · ')} · {KIND_LABEL[t.obj.kind]}</span>
                </span>
                <span className="thread-text">
                  <strong>{person(t.latest.fromId).name}:</strong> {t.latest.text}
                  {extra > 0 && <span className="thread-extra"> (+{extra} {extra === 1 ? 'altro' : 'altri'})</span>}
                </span>
              </span>
            </a>
            <button
              className="btn btn-ghost btn-small thread-done"
              onClick={() => {
                app.toggleDone(t.objectId);
                app.notify(isDone ? 'Riportato tra gli elementi da gestire.' : 'Segnato come fatto.', () => app.toggleDone(t.objectId));
              }}
            >
              <Icon name={isDone ? 'back' : 'check'} size={16} />
              {isDone ? 'Riapri' : 'Fatto'}<span className="sr-only">: {t.obj.title}</span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

/** Una conversazione diretta nell'Inbox: stessa forma delle altre righe, con «Fatto». */
function DmRow({ c, current }: { c: Conversation; current?: string }) {
  const app = useApp();
  const key = dmKey(c.otherId);
  const isDone = app.done.has(key);
  const name = person(c.otherId).name;
  const isCurrent = c.otherId === current;
  return (
    <li className={`thread ${isCurrent ? 'thread-current' : ''}`}>
      <a className="thread-link" href={href({ section: 'inbox', id: 'dm', tab: c.otherId })} aria-current={isCurrent ? 'true' : undefined}>
        <Avatar id={c.otherId} />
        <span className="thread-main">
          <span className="thread-top">
            <span className="thread-title">{name}</span>
            <time className="thread-time" dateTime={c.latest.at}>{relative(c.latest.at)}</time>
          </span>
          <span className="thread-kind"><span className="tag tag-dm"><Icon name="send" size={12} /> Messaggio diretto</span></span>
          <span className="thread-text"><strong>{c.incoming ? `${person(c.otherId).name.split(' ')[0]}:` : 'Tu:'}</strong> {c.latest.text}</span>
        </span>
      </a>
      <button className="btn btn-ghost btn-small thread-done" onClick={() => {
        app.toggleDone(key);
        app.notify(isDone ? 'Riportato tra gli elementi da gestire.' : 'Segnato come fatto.', () => app.toggleDone(key));
      }}>
        <Icon name={isDone ? 'back' : 'check'} size={16} />
        {isDone ? 'Riapri' : 'Fatto'}<span className="sr-only">: conversazione con {name}</span>
      </button>
    </li>
  );
}
