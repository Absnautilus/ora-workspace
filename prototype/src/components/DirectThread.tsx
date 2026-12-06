import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { canSeeProfile, profileFieldVisible } from '../auth/engine';
import { directory as dir } from '../data/fixtures';
import {
  canMessage, conversationsOf, dmKey, DM_MAX, messagesBetween, REPORT_EXCERPT_MAX, REPORT_REASON, reportExcerpt, type Conversation, type MessageCheck, type ReportReason,
} from '../data/directMessages';
import { person, relative } from '../data/selectors';
import { useApp } from '../state/app';
import { href } from '../state/router';
import { CONTACT } from '../views/Profilo';
import { Icon } from './Icon';
import { Avatar, EmptyState, Modal, PageHeader, PersonName } from './ui';

type App = ReturnType<typeof useApp>;

/** Stessa regola ovunque: profilo, Trova chi può aiutare, conversazione. */
export function messageCheck(app: App, toId: string): MessageCheck {
  return canMessage(dir, (id) => app.profiles[id]?.messagesFrom ?? 'spazi', app.blocks, app.dms, app.persona, toId);
}

/** Conversazioni nell'Inbox: «da gestire» se l'ultimo messaggio è dell'altra persona e non l'hai segnata come fatta. */
export function dmInbox(app: App) {
  const all = conversationsOf(app.persona, app.dms, app.blocks);
  const pending = (c: Conversation) => c.incoming && !app.done.has(dmKey(c.otherId));
  return { all, pending, pendingCount: all.filter(pending).length };
}

const firstName = (id: string) => person(id).name.split(' ')[0];

/** Perché non si può scrivere, detto senza rivelare blocchi o impostazioni altrui oltre il necessario. */
export function reasonText(c: Exclude<MessageCheck, { ok: true }>, otherId: string): string {
  const n = firstName(otherId);
  switch (c.reason) {
    case 'hai_bloccato': return `Hai bloccato ${n}. Per scrivere di nuovo, sblocca dalla conversazione o dal tuo profilo.`;
    case 'non_accetta': return `${n} riceve messaggi diretti solo da chi coordina i suoi spazi. Puoi usare la discussione di uno spazio in comune.`;
    case 'non_visibile': return 'Puoi scrivere solo a chi condivide uno spazio con te.';
    case 'se_stesso': return 'Non puoi scrivere a te stessa o te stesso.';
    default: return `Al momento non puoi scrivere a ${n}.`;
  }
}

/** Pulsante «Scrivi» per profili e risultati di ricerca: apre la conversazione esistente o una nuova, sempre con una persona sola. */
export function WriteButton({ to, className = 'btn btn-secondary btn-small' }: { to: string; className?: string }) {
  const app = useApp();
  const c = messageCheck(app, to);
  const existing = messagesBetween(app.persona, to, app.dms).length > 0;
  if (!c.ok && !existing) return null;
  return (
    <a className={className} href={href({ section: 'inbox', id: 'dm', tab: to })}>
      <Icon name="send" size={16} /> {existing ? 'Apri la conversazione' : 'Scrivi'}<span className="sr-only"> con {person(to).name}</span>
    </a>
  );
}

export function DirectThread({ otherId }: { otherId: string }) {
  const app = useApp();
  const uid = useId();
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [reporting, setReporting] = useState(false);
  const blockedNote = useRef<HTMLDivElement>(null);
  const focusBlocked = useRef(false);
  const back = { href: href({ section: 'inbox' }), label: 'Inbox' };
  const exists = dir.people.some((p) => p.id === otherId) && otherId !== app.persona;
  const msgs = exists ? messagesBetween(app.persona, otherId, app.dms) : [];
  const check = exists ? messageCheck(app, otherId) : null;
  const iBlocked = check && !check.ok && check.reason === 'hai_bloccato';

  useEffect(() => {
    if (iBlocked && focusBlocked.current) { focusBlocked.current = false; blockedNote.current?.focus(); }
  }, [iBlocked]);

  // Stessa risposta per «non esiste» e «non puoi»: nessuna fuga di informazioni.
  if (!exists || (msgs.length === 0 && !check?.ok && !iBlocked)) {
    return (
      <>
        <PageHeader title="Conversazione non disponibile" back={back} />
        <EmptyState title="Non puoi scrivere a questa persona">
          <p>{check && !check.ok ? reasonText(check, otherId) : 'Puoi scrivere solo a chi condivide uno spazio con te.'}</p>
        </EmptyState>
      </>
    );
  }

  const name = person(otherId).name;
  const prof = app.profiles[otherId];
  const pref = prof?.contactPref ?? 'ora';
  const phone = prof?.phone && profileFieldVisible(dir, app.persona, otherId, prof.visibility.phone) ? prof.phone : undefined;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const t = text.trim();
    if (!t) { setError('Scrivi un messaggio prima di inviarlo.'); document.getElementById(`${uid}-c`)?.focus(); return; }
    if (t.length > DM_MAX) { setError(`Il messaggio supera di ${t.length - DM_MAX} caratteri il massimo di ${DM_MAX}.`); document.getElementById(`${uid}-c`)?.focus(); return; }
    app.sendDm(otherId, t);
    setText(''); setError('');
    app.notify(`Messaggio inviato a ${name}.`);
  };
  const block = () => {
    focusBlocked.current = true;
    app.blockPerson(otherId);
    app.notify(`Hai bloccato ${name}.`, () => app.unblockPerson(otherId));
  };

  return (
    <article className="detail dm-detail">
      <PageHeader
        title={name}
        back={back}
        subtitle={<>Conversazione diretta · la leggete solo voi due{canSeeProfile(dir, app.persona, otherId) && <> · <a href={href({ section: 'profilo', id: otherId })}>Profilo<span className="sr-only"> di {name}</span></a></>}</>}
      />

      {iBlocked ? (
        <div className="notice" tabIndex={-1} ref={blockedNote} aria-labelledby={`${uid}-bh`}>
          <Icon name="block" />
          <div>
            <p className="notice-title" id={`${uid}-bh`}>Hai bloccato {name}</p>
            <p>Non può scriverti e la conversazione non compare nell’Inbox. {firstName(otherId)} non riceve alcun avviso.</p>
            <button type="button" className="btn btn-secondary btn-small" onClick={() => { app.unblockPerson(otherId); app.notify(`Hai sbloccato ${name}.`, () => app.blockPerson(otherId)); }}>Sblocca<span className="sr-only"> {name}</span></button>
          </div>
        </div>
      ) : (
        <section className="discussion" aria-labelledby={`${uid}-h`}>
          <h2 id={`${uid}-h`} className="sr-only">Messaggi</h2>
          {pref !== 'ora' && (
            <p className="notice notice-compact">
              <Icon name="info" size={18} />
              <span>{firstName(otherId)} preferisce: <strong>{CONTACT[pref]}</strong>.{' '}
                {pref === 'telefono' && phone ? <a href={`tel:${phone.replace(/\s/g, '')}`}><Icon name="phone" size={14} /> {phone}</a> : 'Se è urgente, scrivi qui: riceverà il messaggio nell’Inbox.'}
              </span>
            </p>
          )}
          {msgs.length === 0 ? (
            <p className="muted">Ancora nessun messaggio. Il primo arriva nell’Inbox di {firstName(otherId)}, una sola volta.</p>
          ) : (
            <ol className="messages">
              {msgs.map((m) => {
                const mine = m.fromId === app.persona;
                return (
                  <li key={m.id} className={`message ${mine ? 'mine' : ''}`}>
                    {!mine && <Avatar id={m.fromId} size="sm" />}
                    <div className="message-bubble">
                      <p className="message-meta"><strong>{mine ? 'Tu' : <PersonName id={m.fromId} />}</strong> · <time dateTime={m.at}>{relative(m.at)}</time></p>
                      <p>{m.text}</p>
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
          {check?.ok ? (
            <form onSubmit={submit} className="composer" noValidate>
              <label htmlFor={`${uid}-c`} className="label">Scrivi a {firstName(otherId)}</label>
              <textarea id={`${uid}-c`} rows={1} value={text}
                onChange={(e) => { setText(e.target.value); if (error) setError(''); }}
                aria-invalid={!!error} aria-describedby={error ? `${uid}-err` : undefined} />
              {error && <p id={`${uid}-err`} className="field-error"><Icon name="alert" size={16} /> {error}</p>}
              <button className="btn btn-primary send-btn" type="submit" aria-label="Invia messaggio"><Icon name="send" size={18} /></button>
            </form>
          ) : check && (
            <p className="muted"><Icon name="lock" size={16} /> {reasonText(check, otherId)}</p>
          )}
          {/* Sempre raggiungibili, ma lontani dal flusso normale della conversazione. */}
          <div className="dm-safety">
            <span className="hint">Qualcosa non va?</span>
            <button type="button" className="btn btn-ghost btn-small" onClick={block}><Icon name="block" size={16} /> Blocca<span className="sr-only"> {name}</span></button>
            <button type="button" className="btn btn-ghost btn-small" onClick={() => setReporting(true)}><Icon name="flag" size={16} /> Segnala<span className="sr-only"> {name}</span></button>
          </div>
        </section>
      )}
      <ReportDialog otherId={otherId} open={reporting} onClose={() => setReporting(false)} onBlock={() => { focusBlocked.current = true; app.blockPerson(otherId); }} />
    </article>
  );
}

function ReportDialog({ otherId, open, onClose, onBlock }: { otherId: string; open: boolean; onClose: () => void; onBlock: () => void }) {
  const app = useApp();
  const uid = useId();
  const [reason, setReason] = useState<ReportReason | ''>('');
  const [attach, setAttach] = useState(true);
  const [note, setNote] = useState('');
  const [alsoBlock, setAlsoBlock] = useState(true);
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);
  const doneRef = useRef<HTMLButtonElement>(null);
  const name = person(otherId).name;
  const count = Math.min(REPORT_EXCERPT_MAX, messagesBetween(app.persona, otherId, app.dms).length);

  useEffect(() => { if (sent) doneRef.current?.focus(); }, [sent]);
  const close = () => {
    onClose();
    // Il blocco scelto nella segnalazione si applica alla chiusura, così il messaggio di conferma resta leggibile.
    if (sent && alsoBlock) onBlock();
    setReason(''); setAttach(true); setNote(''); setAlsoBlock(true); setError(''); setSent(false);
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!reason) { setError('Scegli un motivo.'); document.getElementById(`${uid}-r0`)?.focus(); return; }
    app.reportPerson({ reportedId: otherId, reason, note: note.trim() || undefined, excerpt: attach ? reportExcerpt(app.persona, otherId, app.dms, count) : [] });
    setSent(true);
  };

  return (
    <Modal open={open} onClose={close} title={`Segnala ${name}`}
      footer={sent
        ? <button ref={doneRef} type="button" className="btn btn-primary" onClick={close}>Chiudi</button>
        : <>
            <button type="button" className="btn btn-secondary" onClick={close}>Annulla</button>
            <button type="submit" form={`${uid}-f`} className="btn btn-primary">Invia la segnalazione</button>
          </>}
    >
      {sent ? (
        <div role="status" className="report-sent">
          <p className="notice-title"><Icon name="check" size={18} /> Segnalazione inviata</p>
          <p>La legge il gruppo di garanzia, che può sospendere l’account se serve. Non avvisiamo {firstName(otherId)}.</p>
          {alsoBlock && <p>Alla chiusura blocchiamo {firstName(otherId)}: non potrà più scriverti.</p>}
        </div>
      ) : (
        <form id={`${uid}-f`} onSubmit={submit} noValidate className="report-form">
          <fieldset className="radio-list" aria-describedby={error ? `${uid}-err` : undefined}>
            <legend>Perché segnali questa persona?</legend>
            {(Object.keys(REPORT_REASON) as ReportReason[]).map((r, i) => (
              <label key={r} className="radio">
                <input id={i === 0 ? `${uid}-r0` : undefined} type="radio" name={`${uid}-r`} checked={reason === r} onChange={() => { setReason(r); setError(''); }} aria-invalid={!!error} />
                <span>{REPORT_REASON[r]}</span>
              </label>
            ))}
          </fieldset>
          {error && <p id={`${uid}-err`} className="field-error"><Icon name="alert" size={16} /> {error}</p>}
          {count > 0 && (
            <label className="check confirm-field">
              <input type="checkbox" checked={attach} onChange={(e) => setAttach(e.target.checked)} />
              <span>Allega {count === 1 ? 'l’ultimo messaggio' : `gli ultimi ${count} messaggi`} della conversazione<span className="hint block">Li legge solo il gruppo di garanzia, per decidere.</span></span>
            </label>
          )}
          <div className="field">
            <label htmlFor={`${uid}-n`}>Cosa è successo <span className="optional">facoltativo</span></label>
            <textarea id={`${uid}-n`} rows={3} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} aria-describedby={`${uid}-nh`} />
            <p id={`${uid}-nh`} className="hint">Massimo 500 caratteri.</p>
          </div>
          <label className="check confirm-field">
            <input type="checkbox" checked={alsoBlock} onChange={(e) => setAlsoBlock(e.target.checked)} />
            <span>Blocca anche {firstName(otherId)}</span>
          </label>
        </form>
      )}
    </Modal>
  );
}
