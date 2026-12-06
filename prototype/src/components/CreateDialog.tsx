import { useId, useState, type FormEvent } from 'react';
import {
  ancestorsOf, canCreateIn, CREATABLE, CREATE_MIN_ROLE, defaultCreateScope, descendantsOf, estimateReach, grantsForNew, membershipsOf, myActiveScopes,
  type CreatableKind, type CreateAudience,
} from '../auth/engine';
import { directory as dir, NOW } from '../data/fixtures';
import { group, KIND_LABEL, org, person, spaceName } from '../data/selectors';
import { useApp } from '../state/app';
import { href } from '../state/router';
import { Icon } from './Icon';
import { SpaceChip } from './Space';
import { Modal } from './ui';

const KIND_HINT: Record<CreatableKind, string> = {
  discussione: 'Una domanda o una proposta',
  evento: 'Finisce nelle agende',
  attivita: 'Qualcosa da fare, con una scadenza',
  documento: 'Un testo da consultare',
};
const TITLE_PLACEHOLDER: Record<CreatableKind, string> = {
  discussione: 'Es. Idee per la festa di fine anno',
  evento: 'Es. Banchetto al mercato di via Fittizia',
  attivita: 'Es. Stampare 200 volantini',
  documento: 'Es. Verbale del direttivo di dicembre',
};
const BODY_LABEL: Record<CreatableKind, string> = {
  discussione: 'Primo messaggio', evento: 'Dettagli', attivita: 'Dettagli', documento: 'Testo',
};
const NOUN: Record<CreatableKind, string> = { discussione: 'le discussioni', evento: 'gli eventi', attivita: 'le attività', documento: 'i documenti' };
/** Genere grammaticale per i messaggi («creato» / «creata»). */
const FEM: Record<CreatableKind, boolean> = { discussione: true, evento: false, attivita: true, documento: false };

const today = () => NOW.toISOString().slice(0, 10);
const ROLE_NOUN: Record<string, string> = {
  iscritto: 'iscritto/a', volontario: 'volontario/a', collaboratore: 'collaboratore/trice', coordinatore: 'coordinatore/trice', amministratore: 'amministratore/trice',
};
const roleWord = (r: string) => ROLE_NOUN[r] ?? r;

type Errors = Partial<Record<'title' | 'scope' | 'date' | 'start' | 'end' | 'place' | 'due' | 'body', string>>;

/**
 * Un solo dialogo per creare qualsiasi contenuto (B-17).
 * «Dove lo pubblichi?» parte dallo spazio da cui si arriva; il pubblico di default è quello dello spazio,
 * mai i livelli sotto né tutta la rete. L'anteprima dice chi lo vedrà PRIMA di pubblicare.
 */
export function CreateDialog() {
  const app = useApp();
  const req = app.createRequest;
  if (!req) return null;
  // Remontato a ogni apertura: lo stato riparte dal contesto attuale.
  return <CreateForm key={`${req.kind}-${req.scopeId}-${app.persona}`} />;
}

function CreateForm() {
  const app = useApp();
  const uid = useId();
  const req = app.createRequest!;
  const mine = myActiveScopes(dir, app.persona);
  const [origin] = useState(() => location.hash);
  const [kind, setKind] = useState<CreatableKind>(req.kind ?? 'discussione');
  const [scopeId, setScopeId] = useState<string | undefined>(() => defaultCreateScope(dir, app.persona, req.kind ?? 'discussione', req.scopeId));
  const [aud, setAud] = useState<CreateAudience>('spazio');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [date, setDate] = useState('');
  const [start, setStart] = useState('18:00');
  const [end, setEnd] = useState('19:30');
  const [place, setPlace] = useState('');
  const [due, setDue] = useState('');
  const [assignee, setAssignee] = useState<string>(app.persona);
  const [errors, setErrors] = useState<Errors>({});

  const close = () => app.closeCreate();

  if (mine.length === 0) {
    return (
      <Modal open onClose={close} title="Crea"
        footer={<button className="btn btn-primary" onClick={close}>Ho capito</button>}>
        <p>Per creare qualcosa devi far parte di almeno uno spazio: un circolo, un gruppo o un progetto.</p>
        <p><a href={href({ section: 'spazi' })} onClick={close}>Esplora gli spazi e chiedi di partecipare</a></p>
      </Modal>
    );
  }

  const scope = mine.find((s) => s.id === scopeId) ?? mine[0];
  const check = canCreateIn(dir, app.persona, scope.id, kind);
  const myRole = membershipsOf(dir, app.persona).find((m) => m.scope.id === scope.id && m.status === 'attiva')?.role;
  const isOrg = scope.type === 'org';
  const below = isOrg ? descendantsOf(dir, scope.id).length : 0;
  const audience: CreateAudience = aud === 'discendenti' && below === 0 ? 'spazio' : aud;
  const members = dir.people.filter((p) => membershipsOf(dir, p.id).some((m) => m.scope.id === scope.id && m.status === 'attiva'));
  const assigneeId = kind === 'attivita' && members.some((p) => p.id === assignee) ? assignee : app.persona;
  const extra = kind === 'attivita' && assigneeId !== app.persona ? [assigneeId] : [];
  const grants = grantsForNew(dir, scope, kind, audience, extra);
  const reach = audience === 'privato' ? 1 + extra.length : estimateReach(dir, grants.filter((g) => g.subject.type !== 'person')) + extra.length;
  const otherScope = mine.find((s) => s.id !== scope.id && canCreateIn(dir, app.persona, s.id, kind).ok);
  const above = isOrg ? ancestorsOf(dir, scope.id) : [group(scope.id)!.hostOrgId];

  const pickKind = (k: CreatableKind) => { setKind(k); setErrors({}); };
  const clear = (k: keyof Errors) => setErrors((x) => ({ ...x, [k]: undefined }));

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const er: Errors = {};
    if (!check.ok) er.scope = 'Scegli un altro spazio o un altro tipo di contenuto.';
    if (title.trim().length < 3) er.title = 'Scrivi un titolo di almeno 3 caratteri.';
    if (kind === 'evento') {
      if (!date) er.date = 'Scegli il giorno.';
      else if (date < today()) er.date = 'Il giorno è già passato.';
      if (!start) er.start = 'Indica l’ora di inizio.';
      if (!end) er.end = 'Indica l’ora di fine.';
      else if (start && end <= start) er.end = 'L’ora di fine deve venire dopo l’inizio.';
      if (place.trim().length < 2) er.place = 'Indica il luogo, oppure scrivi «Online».';
    }
    if (kind === 'attivita') {
      if (!due) er.due = 'Scegli una scadenza.';
      else if (due < today()) er.due = 'La scadenza è già passata.';
    }
    if (kind === 'discussione' && body.trim().length < 2) er.body = 'Scrivi il primo messaggio: è ciò che leggeranno le persone.';
    setErrors(er);
    const order: (keyof Errors)[] = ['scope', 'title', 'date', 'start', 'end', 'place', 'due', 'body'];
    const first = order.find((k) => er[k]);
    if (first) {
      requestAnimationFrame(() => document.getElementById(`${uid}-${first}`)?.focus());
      return;
    }
    const id = app.createContent({
      kind, title: title.trim(), homeScope: scope, grants, description: body.trim() || undefined,
      event: kind === 'evento' ? { start: `${date}T${start}`, end: `${date}T${end}`, place: place.trim() } : undefined,
      task: kind === 'attivita' ? { assigneeId, due } : undefined,
    });
    const who = audience === 'privato' ? (extra.length ? `lo vedete solo tu e ${person(extra[0]).name}` : 'per ora lo vedi solo tu')
      : `lo vedono circa ${reach.toLocaleString('it-IT')} persone`;
    app.closeCreate();
    location.hash = href({ section: kind === 'evento' ? 'agenda' : 'lavoro', id });
    app.notify(`${KIND_LABEL[kind]} ${FEM[kind] ? 'creata' : 'creato'} in ${spaceName(scope.id)}: ${who}.`, () => {
      app.removeContent(id);
      location.hash = origin || href({ section: 'oggi' });
    });
  };

  const err = (k: keyof Errors) => errors[k] && <p id={`${uid}-${k}-err`} className="field-error"><Icon name="alert" size={16} /> {errors[k]}</p>;
  const desc = (k: keyof Errors, help?: string) => [help, errors[k] ? `${uid}-${k}-err` : undefined].filter(Boolean).join(' ') || undefined;

  return (
    <Modal open onClose={close} title="Crea" size="lg"
      footer={<>
        <button type="button" className="btn btn-secondary" onClick={close}>Annulla</button>
        <button type="submit" form={`${uid}-f`} className="btn btn-primary"><Icon name="check" size={16} /> Pubblica in {spaceName(scope.id)}</button>
      </>}>
      <form id={`${uid}-f`} className="create-form" onSubmit={submit} noValidate>
        <fieldset className="kind-picker">
          <legend>Cosa vuoi creare?</legend>
          <div className="kind-grid">
            {CREATABLE.map((k) => (
              <label key={k} className="kind-opt">
                <input type="radio" name={`${uid}-kind`} checked={kind === k} onChange={() => pickKind(k)} />
                <span className="kind-card">
                  <Icon name={`kind-${k}`} size={20} />
                  <span className="kind-name">{KIND_LABEL[k]}{kind === k && <Icon name="check" size={16} />}</span>
                  <span className="kind-hint">{KIND_HINT[k]}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        <div className="create-where">
          <div className="field">
            <label htmlFor={`${uid}-scope`}>Dove lo pubblichi?</label>
            <select id={`${uid}-scope`} value={scope.id} onChange={(e) => { setScopeId(e.target.value); setAud('spazio'); clear('scope'); }}
              aria-invalid={!!errors.scope} aria-describedby={desc('scope', `${uid}-scope-h`)}>
              {mine.map((s) => {
                const r = membershipsOf(dir, app.persona).find((m) => m.scope.id === s.id && m.status === 'attiva')?.role;
                return <option key={s.id} value={s.id}>{spaceName(s.id)}{r ? ` — ${roleWord(r)}` : ''}</option>;
              })}
            </select>
            <p id={`${uid}-scope-h`} className="hint">Nasce qui. Potrai mostrarlo anche in altri spazi con «Condividi», senza farne copie.</p>
            {err('scope')}
          </div>

          {!check.ok && (
            <div className="notice notice-warn" role="status">
              <Icon name="lock" />
              <div>
                <p className="notice-title">In {spaceName(scope.id)} {NOUN[kind]} {FEM[kind] ? 'le' : 'li'} {kind === 'discussione' ? 'apre' : 'pubblica'} chi è almeno {roleWord(CREATE_MIN_ROLE[kind])}</p>
                <p>{myRole ? <>Qui sei {roleWord(myRole)}.</> : null} Puoi:</p>
                <div className="row-actions">
                  {kind !== 'discussione' && (
                    <button type="button" className="btn btn-secondary btn-small" onClick={() => pickKind('discussione')}>Proponilo come discussione</button>
                  )}
                  {otherScope && (
                    <button type="button" className="btn btn-secondary btn-small" onClick={() => { setScopeId(otherScope.id); clear('scope'); }}>Scegli {spaceName(otherScope.id)}</button>
                  )}
                </div>
              </div>
            </div>
          )}

        </div>

        <div className="field">
          <label htmlFor={`${uid}-title`}>Titolo</label>
          <input id={`${uid}-title`} type="text" value={title} maxLength={120} data-autofocus placeholder={TITLE_PLACEHOLDER[kind]}
            onChange={(e) => { setTitle(e.target.value); clear('title'); }}
            aria-invalid={!!errors.title} aria-describedby={desc('title')} />
          {err('title')}
        </div>

        {kind === 'evento' && (
          <div className="create-row">
            <div className="field">
              <label htmlFor={`${uid}-date`}>Giorno</label>
              <input id={`${uid}-date`} type="date" min={today()} value={date} onChange={(e) => { setDate(e.target.value); clear('date'); }}
                aria-invalid={!!errors.date} aria-describedby={desc('date')} />
              {err('date')}
            </div>
            <div className="field">
              <label htmlFor={`${uid}-start`}>Dalle</label>
              <input id={`${uid}-start`} type="time" value={start} onChange={(e) => { setStart(e.target.value); clear('start'); clear('end'); }}
                aria-invalid={!!errors.start} aria-describedby={desc('start')} />
              {err('start')}
            </div>
            <div className="field">
              <label htmlFor={`${uid}-end`}>Alle</label>
              <input id={`${uid}-end`} type="time" value={end} onChange={(e) => { setEnd(e.target.value); clear('end'); }}
                aria-invalid={!!errors.end} aria-describedby={desc('end')} />
              {err('end')}
            </div>
            <div className="field create-wide">
              <label htmlFor={`${uid}-place`}>Luogo</label>
              <input id={`${uid}-place`} type="text" value={place} maxLength={120} placeholder="Indirizzo, sala oppure «Online»"
                onChange={(e) => { setPlace(e.target.value); clear('place'); }}
                aria-invalid={!!errors.place} aria-describedby={desc('place')} />
              {err('place')}
            </div>
          </div>
        )}

        {kind === 'attivita' && (
          <div className="create-row">
            <div className="field">
              <label htmlFor={`${uid}-due`}>Scadenza</label>
              <input id={`${uid}-due`} type="date" min={today()} value={due} onChange={(e) => { setDue(e.target.value); clear('due'); }}
                aria-invalid={!!errors.due} aria-describedby={desc('due')} />
              {err('due')}
            </div>
            <div className="field">
              <label htmlFor={`${uid}-who`}>Assegnata a</label>
              <select id={`${uid}-who`} value={assigneeId} onChange={(e) => setAssignee(e.target.value)} aria-describedby={`${uid}-who-h`}>
                <option value={app.persona}>A me</option>
                {members.filter((p) => p.id !== app.persona).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
              <p id={`${uid}-who-h`} className="hint">Solo persone di {spaceName(scope.id)}. Riceve una notifica, nessun altro.</p>
            </div>
          </div>
        )}

        <div className="field">
          <label htmlFor={`${uid}-body`}>{BODY_LABEL[kind]}{kind !== 'discussione' && <span className="optional">facoltativo</span>}</label>
          <textarea id={`${uid}-body`} rows={kind === 'documento' ? 5 : 3} maxLength={2000} value={body}
            onChange={(e) => { setBody(e.target.value); clear('body'); }}
            aria-invalid={!!errors.body} aria-describedby={desc('body')} />
          {err('body')}
        </div>

        <fieldset className="radio-list create-audience">
          <legend>Chi lo vede</legend>
          {([
            ['spazio', `Chi fa parte di ${spaceName(scope.id)}`, isOrg ? 'Non i circoli e i livelli sotto, non i livelli sopra.' : 'Solo le persone del gruppo.'],
            ...(below > 0 ? [['discendenti', `${spaceName(scope.id)} e i ${below} spazi sotto`, 'Una scelta da fare apposta: arriva a molte più persone.']] : []),
            ['privato', kind === 'attivita' && extra.length ? `Solo io e ${person(extra[0]).name}` : 'Solo io, per ora', 'Una bozza: la condividi quando è pronta.'],
          ] as [CreateAudience, string, string][]).map(([v, l, h]) => (
            <label key={v} className="radio">
              <input type="radio" name={`${uid}-aud`} checked={audience === v} onChange={() => setAud(v)} />
              <span><strong>{l}</strong><span className="hint block">{h}</span></span>
            </label>
          ))}
        </fieldset>

        <section className="create-preview" aria-labelledby={`${uid}-pv`}>
          <h3 id={`${uid}-pv`} className="h-small"><Icon name="users" size={18} /> Chi lo vedrà</h3>
          <p aria-live="polite">
            {audience === 'privato'
              ? <strong>{extra.length ? `Tu e ${person(extra[0]).name}` : 'Solo tu'}</strong>
              : <><strong>Circa {reach.toLocaleString('it-IT')} persone</strong>: chi fa parte di <SpaceChip id={scope.id} />{audience === 'discendenti' && <> e dei {below} spazi sotto</>}{extra.length > 0 && <>, più {person(extra[0]).name}</>}.</>}
          </p>
          <ul className="preview-facts">
            {audience !== 'privato' && above.length > 0 && (
              <li><Icon name="lock" size={16} /> <span>Non lo vede chi è solo in {above.slice(0, 2).map((a) => org(a)?.name ?? a).join(' o ')}{above.length > 2 ? ' o più in alto' : ''}, finché non lo condividi.</span></li>
            )}
            <li><Icon name="bell" size={16} /> <span>{kind === 'attivita' && extra.length ? `Avvisiamo solo ${person(extra[0]).name}.` : kind === 'evento' && audience !== 'privato' ? 'Compare nelle loro agende. Nessuna notifica a tutti.' : 'Nessuna notifica a tutti: lo trovano nello spazio.'}</span></li>
          </ul>
        </section>
      </form>
    </Modal>
  );
}
