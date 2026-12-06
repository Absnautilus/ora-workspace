import { useId, useState } from 'react';
import { coordinatesAny, effectiveRight, estimateReach, explainMembership, type Guarded } from '../auth/engine';
import type { Grant, Right, SharedObject } from '../auth/types';
import { AUDIT_START, type AuditEntry, type AuditKind } from '../data/audit';
import { directory as dir } from '../data/fixtures';
import { KIND_LABEL, objectSection, person, spaceName } from '../data/selectors';
import { useApp } from '../state/app';
import { href } from '../state/router';
import { Icon } from './Icon';
import { SpaceChip } from './Space';
import { PersonName } from './ui';

export const RIGHT_VERB: Record<Right, string> = {
  lettura: 'vede', commento: 'vede e commenta', modifica: 'vede, commenta e modifica', gestione: 'può anche condividere ed eliminare',
};
const ROLE_NOUN: Record<string, string> = {
  iscritto: 'iscritto/a', volontario: 'volontario/a', collaboratore: 'collaboratore/trice', coordinatore: 'coordinatore/trice', amministratore: 'amministratore/trice',
};

const dateFmt = new Intl.DateTimeFormat('it-IT', { day: 'numeric', month: 'short', year: 'numeric' });
const timeFmt = new Intl.DateTimeFormat('it-IT', { hour: '2-digit', minute: '2-digit' });
export const whenLabel = (iso: string) => `${dateFmt.format(new Date(iso))}, ${timeFmt.format(new Date(iso))}`;
const startLabel = dateFmt.format(new Date(AUDIT_START));

/** Nome del destinatario di una concessione, con i livelli sotto se inclusi. */
export function GrantSubject({ g }: { g: Grant }) {
  if (g.subject.type === 'person') return <><PersonName id={g.subject.id} /> <span className="hint">(personale)</span></>;
  return <><SpaceChip id={g.subject.id} />{g.subject.type === 'org' && g.subject.includeDescendants && <span className="hint"> e i livelli sotto</span>}</>;
}

/** Ultima riga del registro che ha cambiato la concessione di un contenuto a un destinatario. */
export function lastChange(audit: AuditEntry[], objectId: string, subjectId: string) {
  return [...audit].reverse().find((e) => e.objectId === objectId && e.subjects?.includes(subjectId));
}

export function ChangeNote({ e }: { e?: AuditEntry }) {
  if (!e) return <span className="hint">Presente dall’avvio del registro ({startLabel})</span>;
  return <span className="hint">{e.actorId ? <PersonName id={e.actorId} /> : 'Sistema'}, <time dateTime={e.at}>{whenLabel(e.at)}</time></span>;
}

/** Concessioni di un contenuto, una per riga, con il numero di persone stimato e chi le ha date. */
export function GrantList({ obj, highlight }: { obj: Guarded & { id: string; homeScope: { id: string } }; highlight?: string }) {
  const app = useApp();
  return (
    <ul className="grant-explain">
      <li>
        <span className="ge-who"><PersonName id={obj.ownerId} /> <span className="hint">(ha creato il contenuto)</span></span>
        <span className="ge-right">{RIGHT_VERB.gestione}</span>
      </li>
      {obj.grants.length === 0 && <li className="muted">Nessun’altra persona: è una bozza privata.</li>}
      {obj.grants.map((g, i) => {
        const outside = g.subject.type !== 'person' && g.subject.id !== obj.homeScope.id;
        return (
          <li key={i} className={highlight && g.subject.id === highlight ? 'ge-here' : undefined}>
            <span className="ge-who"><GrantSubject g={g} />{outside && <span className="tag tag-out">Fuori dallo spazio</span>}</span>
            <span className="ge-right">{RIGHT_VERB[g.right]}{g.subject.type !== 'person' && <span className="hint"> · circa {estimateReach(dir, [g]).toLocaleString('it-IT')} persone</span>}</span>
            <ChangeNote e={lastChange(app.audit, obj.id, g.subject.id)} />
          </li>
        );
      })}
    </ul>
  );
}

/** Frase che spiega l'appartenenza di una persona a uno spazio. */
export function MembershipLine({ personId, scopeId }: { personId: string; scopeId: string }) {
  const x = explainMembership(dir, personId, scopeId);
  const name = spaceName(scopeId);
  switch (x.kind) {
    case 'diretta': return <>Fa parte di {name} come {ROLE_NOUN[x.role]}.</>;
    case 'automatica': return <>Fa parte di {name} <strong>automaticamente</strong>, come {ROLE_NOUN[x.role]}, perché è in {spaceName(x.sourceId)}. Se esce da lì, esce anche da qui.</>;
    case 'in_attesa': return <>Ha chiesto di entrare in {name}: finché la richiesta non è accolta non vede nulla in più.</>;
    case 'invitato': return <>È stata invitata in {name} ma non ha ancora risposto: per ora non vede nulla in più.</>;
    case 'sospesa': return <>La sua appartenenza a {name} è <strong>sospesa</strong>: non vede i contenuti condivisi con lo spazio.</>;
    default: return <>Non fa parte di {name}.</>;
  }
}

/** Per una persona: diritto su ogni contenuto e concessione che lo dà. «Nessun accesso» è spiegato, non nascosto. */
export function PersonAccess({ personId, objects }: { personId: string; objects: (Guarded & { id: string; title: string; kind: string })[] }) {
  if (objects.length === 0) return <p className="muted">Nessun contenuto da controllare.</p>;
  return (
    <ul className="access-rows">
      {objects.map((o) => {
        const d = effectiveRight(dir, personId, o);
        return (
          <li key={o.id}>
            <span className="ar-title">{o.title} <span className="hint">· {KIND_LABEL[o.kind as SharedObject['kind']] ?? 'Collegamento'}</span></span>
            {d.owner ? (
              <span className="ar-verdict ar-yes"><Icon name="check" size={16} /> L’ha creato: {RIGHT_VERB.gestione}</span>
            ) : d.right ? (
              <span className="ar-verdict ar-yes"><Icon name="check" size={16} /> {RIGHT_VERB[d.right].charAt(0).toUpperCase() + RIGHT_VERB[d.right].slice(1)}, tramite {d.via.map((g, i) => <span key={i}>{i > 0 && ', '}{g.subject.type === 'person' ? 'invito personale' : spaceName(g.subject.id)}</span>)}</span>
            ) : (
              <span className="ar-verdict ar-no"><Icon name="lock" size={16} /> Nessun accesso: nessuna concessione la include</span>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** Scelta di una persona e spiegazione. Elenco limitato al perimetro (persone dello spazio o con concessioni). */
export function PersonProbe({ people, scopeId, objects }: { people: string[]; scopeId: string; objects: (Guarded & { id: string; title: string; kind: string })[] }) {
  const uid = useId();
  const [who, setWho] = useState('');
  const sorted = [...people].sort((a, b) => person(a).name.localeCompare(person(b).name));
  return (
    <div className="probe-panel">
      <div className="field">
        <label htmlFor={`${uid}-p`}>Persona</label>
        <select id={`${uid}-p`} value={who} onChange={(e) => setWho(e.target.value)} aria-describedby={`${uid}-h`}>
          <option value="">Scegli una persona…</option>
          {sorted.map((p) => <option key={p} value={p}>{person(p).name}</option>)}
        </select>
        <p id={`${uid}-h`} className="hint">Solo chi fa parte dello spazio, chi ha una richiesta o un invito aperti e chi ha un accesso personale.</p>
      </div>
      <div aria-live="polite">
        {who && (
          <div className="probe-result-card">
            <p><strong>{person(who).name}</strong>. <MembershipLine personId={who} scopeId={scopeId} /></p>
            <PersonAccess personId={who} objects={objects} />
          </div>
        )}
      </div>
    </div>
  );
}

const KIND_FILTER: { v: AuditKind | 'tutto'; label: string }[] = [
  { v: 'tutto', label: 'Tutto' },
  { v: 'condivisione', label: 'Condivisioni' },
  { v: 'membership', label: 'Persone' },
  { v: 'regola', label: 'Regole' },
  { v: 'contenuto', label: 'Contenuti' },
  { v: 'collegamento', label: 'Collegamenti' },
];

/**
 * Registro delle modifiche ai permessi. Filtrato per chi guarda: una riga si legge solo se si coordina
 * uno degli spazi coinvolti (stessa regola della policy access_log_read). Solo lettura: nessuna azione.
 */
export function AuditList({ scopeId, objectId, pageSize = 8 }: { scopeId?: string; objectId?: string; pageSize?: number }) {
  const app = useApp();
  const uid = useId();
  const [kind, setKind] = useState<AuditKind | 'tutto'>('tutto');
  const [shown, setShown] = useState(pageSize);
  const readable = app.audit.filter((e) => coordinatesAny(dir, app.persona, e.scopeIds));
  const mine = readable
    .filter((e) => (scopeId ? e.scopeIds.includes(scopeId) : true) && (objectId ? e.objectId === objectId : true))
    .sort((a, b) => b.at.localeCompare(a.at));
  const kinds = KIND_FILTER.filter((k) => k.v === 'tutto' || mine.some((e) => e.kind === k.v));
  const list = mine.filter((e) => kind === 'tutto' || e.kind === kind);
  const objLink = (id?: string) => {
    const o = id && !objectId ? app.objects.get(id) : undefined; // nella pagina del contenuto il link sarebbe a sé stesso
    return o && effectiveRight(dir, app.persona, o).right ? <a href={href({ section: objectSection(o), id: o.id })}>Apri<span className="sr-only"> «{o.title}»</span></a> : null;
  };
  return (
    <div className="audit">
      {kinds.length > 2 && (
        <div className="filter-bar" role="group" aria-label="Filtra il registro">
          {kinds.map((k) => (
            <button key={k.v} type="button" className="filter" aria-pressed={kind === k.v} onClick={() => { setKind(k.v); setShown(pageSize); }}>
              {k.label}
            </button>
          ))}
        </div>
      )}
      {list.length === 0 ? (
        <p className="muted">Nessuna modifica registrata{kind !== 'tutto' ? ' di questo tipo' : ''}.</p>
      ) : (
        <ol className="audit-list" aria-describedby={`${uid}-n`}>
          {list.slice(0, shown).map((e) => (
            <li key={e.id}>
              <time dateTime={e.at} className="audit-when">{whenLabel(e.at)}</time>
              <span className="audit-what"><strong>{e.actorId ? <PersonName id={e.actorId} /> : 'Sistema'}</strong> {e.text}. {objLink(e.objectId)}</span>
            </li>
          ))}
        </ol>
      )}
      {list.length > shown && (
        <button type="button" className="btn btn-secondary btn-small" onClick={() => setShown((n) => n + pageSize)}>
          Mostra altre {Math.min(pageSize, list.length - shown)} modifiche
        </button>
      )}
      <p id={`${uid}-n`} className="hint audit-note"><Icon name="lock" size={14} /> Il registro non si modifica né si cancella. Lo legge solo chi coordina uno degli spazi coinvolti. Attivo dal {startLabel}.</p>
    </div>
  );
}
