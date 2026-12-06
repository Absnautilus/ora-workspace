import { useState } from 'react';
import { Icon } from '../components/Icon';
import { EmptyState, Modal, PageHeader, StateView } from '../components/ui';
import { directory, NOW, objectMap } from '../data/fixtures';
import { dmInbox } from '../components/DirectThread';
import { PriorityBadge, SpaceChip, SpaceMark } from '../components/Space';
import { dayLabel, dueLabel, inboxThreads, INBOX_LABEL, myMemberships, myTasks, objectSection, person, PRIORITY_ORDER, spaceName, taskPriority, threadPriority, timeLabel, visibleEvents, type Priority as Level } from '../data/selectors';
import { useApp } from '../state/app';
import { openInvites } from '../auth/engine';
import { href } from '../state/router';

const dateFmt = new Intl.DateTimeFormat('it-IT', { weekday: 'long', day: 'numeric', month: 'long' });

interface Priority { objectId: string; title: string; reason: string; section: 'agenda' | 'lavoro' | 'inbox' | 'spazi'; p: Level; tab?: string }

export function Oggi() {
  const app = useApp();
  const { persona, objects } = app;
  const me = person(persona);
  const open = inboxThreads(persona, objects).filter((t) => !app.done.has(t.objectId));
  const dm = dmInbox(app);
  const invitesOpen = openInvites(directory, persona).length + dm.pendingCount;
  const threads = open.filter((t) => t.needsAction);
  const tasks = myTasks(persona, objects).filter((t) => app.taskStatus(t.objectId) !== 'fatto');
  const events = visibleEvents(persona, objects).filter((e) => new Date(e.end) >= NOW);

  // Priorità: un oggetto compare una sola volta, con il motivo più urgente.
  const pri = new Map<string, Priority>();
  for (const t of tasks) {
    if (t.due <= '2026-12-05') pri.set(t.objectId, { objectId: t.objectId, title: t.obj.title, reason: dueLabel(t.due), section: 'lavoro', p: taskPriority(t.due) });
  }
  for (const th of threads) {
    if (!pri.has(th.objectId)) {
      const k = th.kinds.find((x) => x !== 'messaggio' && x !== 'aggiornamento') ?? th.latest.kind;
      pri.set(th.objectId, { objectId: th.objectId, title: th.obj.title, reason: `${INBOX_LABEL[k]} · ${person(th.latest.fromId).name}`, section: objectSection(th.obj), p: threadPriority(th) });
    }
  }
  // Inviti ai gruppi: una riga per invito, che porta alla pagina del gruppo dove si accetta o si rifiuta.
  for (const m of openInvites(directory, persona)) {
    pri.set(`inv:${m.scope.id}`, { objectId: m.scope.id, title: `Invito in ${spaceName(m.scope.id)}`, reason: `Invito · ${person(m.invite!.by).name}`, section: 'spazi', p: 'da_fare' });
  }
  // Messaggi diretti a cui rispondere: una riga per persona.
  for (const c of dm.all.filter(dm.pending)) {
    pri.set(`dm:${c.otherId}`, { objectId: 'dm', tab: c.otherId, title: `Messaggio da ${person(c.otherId).name}`, reason: 'Messaggio diretto', section: 'inbox', p: 'da_fare' });
  }
  const priorities = [...pri.values()].sort((a, b) => PRIORITY_ORDER.indexOf(a.p) - PRIORITY_ORDER.indexOf(b.p));
  const shown = priorities.slice(0, 3);
  const isNew = persona === 'p-giulia';
  const coordOf = directory.memberships.filter((m) => m.personId === persona && m.role === 'coordinatore' && m.status === 'attiva');
  const greeting = NOW.getHours() < 13 ? 'Buongiorno' : 'Buonasera';

  return (
    <>
      <PageHeader title={`${greeting}, ${me.name.split(' ')[0]}`} subtitle={dateFmt.format(NOW).replace(/^./, (c) => c.toUpperCase())} />
      <StateView
        label="la tua giornata"
        isEmpty={false}
        empty={
          <EmptyState title="Niente da fare per oggi">
            <p>Quando qualcuno ti menziona, ti assegna un’attività o ti invita a un evento lo trovi qui.</p>
          </EmptyState>
        }
      >
        <div className="home-grid">
          {isNew && <Onboarding />}

          {coordOf.length > 0 && <OperationsCard orgId={coordOf[0].scope.id} approvals={open.filter((t) => t.kinds.includes('richiesta')).length} />}

          <section className="card" aria-labelledby="pri-h">
            <h2 id="pri-h" className="h-section">Da fare ora</h2>
            {shown.length === 0 ? (
              <p className="muted">Sei in pari. Nessuna richiesta o scadenza urgente.</p>
            ) : (
              <ul className="prio-list">
                {shown.map((p) => (
                  <li key={p.tab ? `${p.objectId}:${p.tab}` : p.objectId}>
                    <a className="prio" href={href({ section: p.section, id: p.objectId, tab: p.tab })}>
                      <PriorityBadge p={p.p} />
                      <span className="prio-title">{p.title}</span>
                      <span className="prio-reason">{p.reason}</span>
                      <Icon name="chevron" size={18} />
                    </a>
                  </li>
                ))}
              </ul>
            )}
            {open.length + invitesOpen > 0 && (
              <a className="more-link" href={href({ section: 'inbox' })}>Apri l’Inbox ({open.length + invitesOpen} da gestire)</a>
            )}
          </section>

          <section className="card" aria-labelledby="next-h">
            <h2 id="next-h" className="h-section">Prossimi appuntamenti</h2>
            {events.length === 0 ? (
              <p className="muted">Nessun evento in programma nei tuoi spazi.</p>
            ) : (
              <ul className="event-mini event-mini-home">
                {events.slice(0, 3).map((e) => (
                  <li key={e.objectId}>
                    <a href={href({ section: 'agenda', id: e.objectId })}>
                      <DateTile iso={e.start} />
                      <span className="event-when">{dayLabel(e.start)} · {timeLabel(e.start)}</span>
                      <span className="event-title">{e.obj.title}</span>
                      <span className="event-rsvp">{app.rsvp[e.objectId] === 'si' ? <><Icon name="check" size={14} /> Partecipi</> : 'Non hai ancora risposto'}</span>
                    </a>
                  </li>
                ))}
              </ul>
            )}
            <a className="more-link" href={href({ section: 'agenda' })}>Tutta l’agenda</a>
          </section>

          <Favorites />
        </div>
      </StateView>
    </>
  );
}

const tileMonth = new Intl.DateTimeFormat('it-IT', { month: 'short' });
function DateTile({ iso }: { iso: string }) {
  const d = new Date(iso);
  return <span className="date-tile" aria-hidden="true"><small>{tileMonth.format(d)}</small><b>{d.getDate()}</b></span>;
}

function Favorites() {
  const app = useApp();
  const favs = app.favorites;
  return (
    <section className={`card ${favs.length === 0 ? 'hide-mobile' : ''}`} aria-labelledby="fav-h">
      <h2 id="fav-h" className="h-section">Preferiti</h2>
      {favs.length === 0 ? (
        <p className="muted">Aggiungi ai preferiti spazi e contenuti che usi spesso: li ritrovi qui e nella ricerca. Usa il pulsante <Icon name="star" size={14} /> «Preferito» nella loro pagina.</p>
      ) : (
        <ul className="chips chips-scroll">
          {favs.map((id) => {
            const o = objectMap.get(id);
            return (
              <li key={id}>
                <a className="chip" href={o ? href({ section: objectSection(o), id }) : href({ section: 'spazi', id })}>
                  {o ? <><Icon name="star" size={16} filled /> {o.title}</> : <><SpaceMark id={id} size="sm" /> {spaceName(id)}</>}
                </a>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function OperationsCard({ orgId, approvals }: { orgId: string; approvals: number }) {
  const pending = directory.memberships.filter((m) => m.scope.id === orgId && m.status === 'in_attesa').length;
  return (
    <section className="card card-accent ops" aria-labelledby="ops-h">
      <h2 id="ops-h" className="h-section ops-title">Centro operativo</h2>
      <p className="hint ops-org"><SpaceChip id={orgId} withType /></p>
      <ul className="stat-row">
        <li><span className="stat-num">{pending}</span> {pending === 1 ? 'iscrizione' : 'iscrizioni'} in attesa</li>
        <li><span className="stat-num">{approvals}</span> {approvals === 1 ? 'approvazione' : 'approvazioni'}</li>
      </ul>
      <div className="row-actions">
        <a className="btn btn-small btn-primary" href={href({ section: 'spazi', id: orgId, tab: 'gestione' })}>Apri la gestione</a>
        <a className="btn btn-small btn-secondary" href={href({ section: 'spazi', id: 'aiuto' })}><Icon name="users" size={16} /> Trova chi può aiutare</a>
      </div>
    </section>
  );
}

const STEPS = [
  { id: 'profilo', label: 'Presentati agli altri' },
  { id: 'guida', label: 'Leggi la guida per chi inizia' },
  { id: 'notifiche', label: 'Scegli quali notifiche ricevere' },
  { id: 'evento', label: 'Rispondi al tuo primo evento' },
];

function Onboarding() {
  const app = useApp();
  const [prefsOpen, setPrefsOpen] = useState(false);
  const doneCount = STEPS.filter((s) => app.onboarding[s.id]).length;
  if (doneCount === STEPS.length) {
    return (
      <section className="card card-accent" aria-labelledby="onb-h">
        <h2 id="onb-h" className="h-section">Primi passi completati</h2>
        <p>Ottimo inizio. Da qui in avanti trovi in questa pagina solo ciò che richiede la tua attenzione.</p>
      </section>
    );
  }
  const membership = myMemberships(app.persona)[0];
  const next = STEPS.find((s) => !app.onboarding[s.id])!;
  const action = (id: string) =>
    id === 'guida' ? <a className="btn btn-small btn-primary" href={href({ section: 'lavoro', id: 'doc-guida' })} onClick={() => app.completeStep('guida')}>Apri</a>
      : id === 'notifiche' ? <button className="btn btn-small btn-primary" onClick={() => setPrefsOpen(true)}>Scegli</button>
        : id === 'evento' ? <a className="btn btn-small btn-primary" href={href({ section: 'agenda', id: 'ev-formazione' })}>Vedi</a>
          : id === 'profilo' ? <a className="btn btn-small btn-primary" href={href({ section: 'profilo' })}>Apri</a>
          : null;
  return (
    <section className="card card-accent onboarding" aria-labelledby="onb-h">
      <div className="onb-head">
        <h2 id="onb-h" className="h-section">Benvenuta in {spaceName(membership.scope.id)}</h2>
        <p className="progress-text" id="onb-progress">{doneCount} di {STEPS.length}</p>
      </div>
      <progress max={STEPS.length} value={doneCount} aria-labelledby="onb-progress" />
      <div className="onb-next">
        <span><span className="hint block">Prossimo passo</span><strong>{next.label}</strong></span>
        {action(next.id)}
      </div>
      <details className="disclosure">
        <summary>Tutti i passi <Icon name="chevronDown" size={18} /></summary>
        <ol className="steps">
          {STEPS.map((s) => {
            const done = !!app.onboarding[s.id];
            return (
              <li key={s.id} className={done ? 'step-done' : ''}>
                <span className="step-mark" aria-hidden="true">{done ? <Icon name="check" size={16} /> : null}</span>
                <span className="step-label">{s.label}<span className="sr-only">{done ? ' — completato' : ' — da fare'}</span></span>
              </li>
            );
          })}
        </ol>
      </details>
      <NotificationPrefs open={prefsOpen} onClose={() => setPrefsOpen(false)} />
    </section>
  );
}

function NotificationPrefs({ open, onClose }: { open: boolean; onClose: () => void }) {
  const app = useApp();
  const [mode, setMode] = useState('importanti');
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Quali notifiche vuoi ricevere?"
      footer={<>
        <button className="btn btn-secondary" onClick={onClose}>Annulla</button>
        <button className="btn btn-primary" onClick={() => { app.completeStep('notifiche'); app.notify('Preferenze salvate. Puoi cambiarle quando vuoi.'); onClose(); }}>Salva</button>
      </>}
    >
      <fieldset className="radio-list">
        <legend>Ricevi una notifica per…</legend>
        {[
          ['importanti', 'Solo ciò che richiede una tua azione', 'Menzioni, richieste, attività assegnate, inviti. Consigliato.'],
          ['spazi', 'Anche le novità dei miei spazi', 'Nuovi eventi e documenti, raccolti in un riepilogo giornaliero.'],
          ['tutto', 'Tutto', 'Ogni messaggio e aggiornamento.'],
        ].map(([v, l, d]) => (
          <label key={v} className="radio">
            <input type="radio" name="notif" value={v} checked={mode === v} onChange={() => setMode(v)} />
            <span><strong>{l}</strong><span className="hint block">{d}</span></span>
          </label>
        ))}
      </fieldset>
      <p className="hint">Non riceverai mai la stessa notifica due volte, anche se un contenuto è condiviso in più spazi.</p>
    </Modal>
  );
}
