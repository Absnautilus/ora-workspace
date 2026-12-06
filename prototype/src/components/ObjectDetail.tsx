import { useId, useState, type FormEvent } from 'react';
import { RIGHTS } from '../auth/types';
import { events, inbox, tasks, type TaskStatus } from '../data/fixtures';
import { SpaceChip } from './Space';
import { contextIdsOf, dayLabel, descriptionOf, dueLabel, KIND_LABEL, messagesFor, relative, rightOf, scopeName, timeLabel } from '../data/selectors';
import { useApp, type Rsvp } from '../state/app';
import { href, type Section } from '../state/router';
import { Icon } from './Icon';
import { ShareDialog } from './ShareDialog';
import { AuditList, GrantList, PersonProbe } from './Access';
import { audience, coordinatesAny, explainablePeople } from '../auth/engine';
import { directory } from '../data/fixtures';
import { Avatar, EmptyState, PageHeader, PersonName, STATUS_ORDER, statusLabel, StatusBadge } from './ui';

const RSVP: { v: Rsvp; label: string }[] = [
  { v: 'si', label: 'Partecipo' },
  { v: 'forse', label: 'Forse' },
  { v: 'no', label: 'Non partecipo' },
];

export function ObjectDetail({ id, from }: { id: string; from: Section }) {
  const app = useApp();
  const { persona, objects } = app;
  const obj = objects.get(id);
  const decision = obj ? rightOf(persona, obj) : null;
  const [shareOpen, setShareOpen] = useState(false);
  const back = { href: href({ section: from }), label: from === 'agenda' ? 'Agenda' : from === 'inbox' ? 'Inbox' : 'Lavoro' };

  // Stessa risposta per "non esiste" e "non autorizzato": nessuna fuga di informazioni.
  if (!obj || !decision?.right) {
    return (
      <>
        <PageHeader title="Contenuto non disponibile" back={back} />
        <EmptyState title="Non puoi aprire questo contenuto">
          <p>Potrebbe essere stato rimosso, oppure non è condiviso con te o con i tuoi spazi.
            Se pensi sia un errore, chiedi a chi lo ha creato di condividerlo.</p>
        </EmptyState>
      </>
    );
  }

  const right = decision.right;
  const ev = events.find((e) => e.objectId === id);
  const task = tasks.find((t) => t.objectId === id);
  const pendingApproval = inbox.some((i) => i.objectId === id && i.recipientId === persona && i.kind === 'richiesta') && !app.done.has(id);
  const contexts = contextIdsOf(obj);
  const isFav = app.favorites.includes(id);

  return (
    <article className="detail">
      <PageHeader
        title={obj.title}
        back={back}
        subtitle={<><span className="kind">{KIND_LABEL[obj.kind]}</span> · <SpaceChip id={obj.homeScope.id} /></>}
        actions={
          <>
            <button
              className="btn btn-secondary"
              aria-pressed={isFav}
              onClick={() => { app.toggleFavorite(id); app.notify(isFav ? 'Rimosso dai preferiti.' : 'Aggiunto ai preferiti.'); }}
            >
              <Icon name="star" filled={isFav} /> {isFav ? 'Nei preferiti' : 'Preferito'}
            </button>
            {right === 'gestione' && (
              <button className="btn btn-secondary" onClick={() => setShareOpen(true)}>
                <Icon name="share" /> Condividi
              </button>
            )}
          </>
        }
      />

      {pendingApproval && (
        <section className="callout" aria-labelledby="appr-h">
          <h2 id="appr-h" className="h-small"><Icon name="info" size={18} /> Serve la tua decisione</h2>
          <p>{descriptionOf(id)}</p>
          <div className="row-actions">
            <button className="btn btn-primary" onClick={() => { app.toggleDone(id); app.notify('Richiesta approvata. Luca Moretti riceverà una notifica.', () => app.toggleDone(id)); }}>
              <Icon name="check" /> Approva
            </button>
            <button className="btn btn-secondary" onClick={() => document.getElementById('composer')?.focus()}>Chiedi modifiche</button>
          </div>
        </section>
      )}

      <dl className="facts">
        {ev && (
          <>
            <div><dt><Icon name="clock" size={18} /> Quando</dt><dd>{dayLabel(ev.start)}, {timeLabel(ev.start)}–{timeLabel(ev.end)}</dd></div>
            <div><dt><Icon name="place" size={18} /> Dove</dt><dd>{ev.place}</dd></div>
          </>
        )}
        {task && (
          <>
            <div><dt><Icon name="clock" size={18} /> Scadenza</dt><dd>{dueLabel(task.due)}</dd></div>
            <div><dt><Icon name="users" size={18} /> Assegnata a</dt><dd><PersonName id={task.assigneeId} /></dd></div>
            <div><dt><Icon name="info" size={18} /> Stato</dt><dd><StatusBadge status={app.taskStatus(id)} /></dd></div>
          </>
        )}
        <div>
          <dt><Icon name="spazi" size={18} /> Appare in</dt>
          <dd><span className="schip-list">{contexts.map((c) => <span key={c.id}><SpaceChip id={c.id} />{c.withDescendants && <span className="schip-type"> e sotto-livelli</span>}</span>)}</span><span className="hint block">Un unico contenuto: le modifiche si vedono ovunque.</span></dd>
        </div>
        <div>
          <dt><Icon name="lock" size={18} /> Il tuo accesso</dt>
          <dd>
            {right.charAt(0).toUpperCase() + right.slice(1)}
            {decision.owner ? ' (hai creato tu questo contenuto)' : decision.via.length > 0 && ` · tramite ${decision.via.map((g) => g.subject.type === 'person' ? 'invito personale' : scopeName(g.subject as { type: 'org' | 'group'; id: string })).join(', ')}`}
          </dd>
        </div>
      </dl>

      {!pendingApproval && descriptionOf(id) && <p className="detail-lead">{descriptionOf(id)}</p>}

      {ev && (
        <fieldset className="segmented">
          <legend>La tua risposta</legend>
          {RSVP.map((r) => (
            <label key={r.v} className="segment">
              <input
                type="radio"
                name={`rsvp-${id}`}
                checked={app.rsvp[id] === r.v}
                onChange={() => { app.setRsvp(id, r.v); app.notify(`Risposta salvata: ${r.label.toLowerCase()}.`); if (r.v === 'si') app.completeStep('evento'); }}
              />
              <span>{app.rsvp[id] === r.v && <Icon name="check" size={16} />}{r.label}</span>
            </label>
          ))}
        </fieldset>
      )}

      {task && task.assigneeId === persona && RIGHTS.indexOf(right) >= RIGHTS.indexOf('modifica') && (
        <TaskStatusControl id={id} />
      )}

      {(right === 'gestione' || coordinatesAny(directory, persona, [obj.homeScope.id])) && (
        <details className="disclosure access-panel">
          <summary><Icon name="lock" size={18} /> Chi ha accesso e perché</summary>
          <GrantList obj={obj} highlight={obj.homeScope.id} />
          <h2 className="h-small">Controlla una persona</h2>
          <PersonProbe scopeId={obj.homeScope.id} objects={[obj]}
            people={[...new Set([...explainablePeople(directory, obj.homeScope.id, [obj]), ...audience(directory, obj.grants, obj.ownerId).keys()])]} />
          <h2 className="h-small">Modifiche ai permessi</h2>
          {coordinatesAny(directory, persona, [obj.homeScope.id, ...obj.grants.map((g) => g.subject.id)])
            ? <AuditList objectId={id} pageSize={5} />
            : <p className="hint">Il registro lo consulta chi coordina {scopeName(obj.homeScope)}.</p>}
        </details>
      )}

      <Discussion objectId={id} canWrite={RIGHTS.indexOf(right) >= RIGHTS.indexOf('commento')} />

      {shareOpen && <ShareDialog obj={obj} open={shareOpen} onClose={() => setShareOpen(false)} />}
    </article>
  );
}

function TaskStatusControl({ id }: { id: string }) {
  const app = useApp();
  const sid = useId();
  const cur = app.taskStatus(id);
  return (
    <div className="field">
      <label htmlFor={sid} className="label">Aggiorna lo stato</label>
      <select
        id={sid}
        value={cur}
        onChange={(e) => {
          const prev = cur;
          app.setTaskStatus(id, e.target.value as TaskStatus);
          app.notify(`Stato aggiornato: ${statusLabel(e.target.value as TaskStatus)}.`, () => app.setTaskStatus(id, prev));
        }}
      >
        {STATUS_ORDER.map((s) => <option key={s} value={s}>{statusLabel(s)}</option>)}
      </select>
    </div>
  );
}

function Discussion({ objectId, canWrite }: { objectId: string; canWrite: boolean }) {
  const app = useApp();
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const msgs = messagesFor(objectId, app.extraMessages);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!text.trim()) { setError('Scrivi un messaggio prima di inviarlo.'); document.getElementById('composer')?.focus(); return; }
    app.addMessage(objectId, text.trim());
    setText(''); setError('');
    app.notify('Messaggio inviato.');
  };
  return (
    <section className="discussion" aria-labelledby="disc-h">
      <h2 id="disc-h" className="h-section">Discussione</h2>
      <p className="hint">Legata a questo contenuto: la vede solo chi può vederlo.</p>
      {msgs.length === 0 ? (
        <p className="muted">Ancora nessun messaggio.</p>
      ) : (
        <ol className="messages">
          {msgs.map((m, i) => {
            const mine = m.authorId === app.persona;
            return (
              <li key={i} className={`message ${mine ? 'mine' : ''}`}>
                {!mine && <Avatar id={m.authorId} size="sm" />}
                <div className="message-bubble">
                  <p className="message-meta"><strong>{mine ? 'Tu' : <PersonName id={m.authorId} />}</strong> · <time dateTime={m.at}>{relative(m.at)}</time></p>
                  <p>{m.text}</p>
                </div>
              </li>
            );
          })}
        </ol>
      )}
      {canWrite ? (
        <form onSubmit={submit} className="composer" noValidate>
          <label htmlFor="composer" className="label">Scrivi un messaggio</label>
          <textarea
            id="composer"
            rows={1}
            value={text}
            onChange={(e) => { setText(e.target.value); if (error) setError(''); }}
            aria-invalid={!!error}
            aria-describedby={error ? 'composer-err' : undefined}
          />
          {error && <p id="composer-err" className="field-error"><Icon name="alert" size={16} /> {error}</p>}
          <button className="btn btn-primary send-btn" type="submit" aria-label="Invia messaggio"><Icon name="send" size={18} /></button>
        </form>
      ) : (
        <p className="muted"><Icon name="lock" size={16} /> Puoi leggere ma non commentare questo contenuto.</p>
      )}
    </section>
  );
}
