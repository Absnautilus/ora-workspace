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

type Filter = 'da_gestire' | 'tutto' | 'fatto';
const FILTERS: { v: Filter; label: string }[] = [
  { v: 'da_gestire', label: 'Da gestire' },
  { v: 'tutto', label: 'Tutto' },
  { v: 'fatto', label: 'Fatto' },
];

export function Inbox({ id }: { id?: string }) {
  const app = useApp();
  const [filter, setFilter] = useState<Filter>('da_gestire');
  const threads = inboxThreads(app.persona, app.objects);
  // Gli inviti non sono contenuti: restano finché si risponde, poi spariscono (niente «Fatto»).
  const invites = openInvites(directory, app.persona);
  const counts = {
    da_gestire: threads.filter((t) => !app.done.has(t.objectId)).length + invites.length,
    tutto: threads.length + invites.length,
    fatto: threads.filter((t) => app.done.has(t.objectId)).length,
  };
  const dueToday = new Set(myTasks(app.persona, app.objects).filter((t) => t.due <= '2026-12-04' && app.taskStatus(t.objectId) !== 'fatto').map((t) => t.objectId));
  const prio = (t: Thread) => threadPriority(t, (oid) => dueToday.has(oid));
  const list = threads.filter((t) => (filter === 'tutto' ? true : filter === 'fatto' ? app.done.has(t.objectId) : !app.done.has(t.objectId)));

  return (
    <div className={`split ${id ? 'split-has-detail' : ''}`}>
      <div className="split-list">
        <PageHeader title="Inbox" subtitle="Messaggi, menzioni, richieste e aggiornamenti. Una riga per contenuto." />
        <div className="filter-bar" role="group" aria-label="Filtra Inbox">
          {FILTERS.map((f) => (
            <button key={f.v} className="filter" aria-pressed={filter === f.v} onClick={() => setFilter(f.v)}>
              {f.label} <span className="count">{counts[f.v]}</span>
            </button>
          ))}
        </div>
        <StateView
          label="l’Inbox"
          isEmpty={list.length === 0 && (filter === 'fatto' || invites.length === 0)}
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
            <ThreadList list={list} current={id} />
          ) : (
            PRIORITY_ORDER.map((p) => {
              const items = list.filter((t) => prio(t) === p);
              const inv = p === 'da_fare' ? invites : [];
              if (items.length === 0 && inv.length === 0) return null;
              return (
                <section key={p} className={`prio-group prio-group-${p}`} aria-labelledby={`pg-${p}`}>
                  <h2 id={`pg-${p}`} className="prio-group-h">
                    <PriorityBadge p={p} />
                    <span className="count">{items.length + inv.length}</span>
                    <span className="hint">{PRIORITY_HELP[p]}</span>
                  </h2>
                  {inv.length > 0 && <ul className="thread-list">{inv.map((m) => <InviteRow key={m.scope.id} m={m} />)}</ul>}
                  {items.length > 0 && <ThreadList list={items} current={id} />}
                </section>
              );
            })
          )}
        </StateView>
      </div>
      {id && (
        <div className="split-detail">
          <ObjectDetail id={id} from="inbox" />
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
