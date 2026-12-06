import { useId } from 'react';
import { explainablePeople, type Guarded } from '../auth/engine';
import { AuditList, ChangeNote, GrantList, GrantSubject, lastChange, PersonProbe, RIGHT_VERB } from '../components/Access';
import { Icon } from '../components/Icon';
import { SpaceChip } from '../components/Space';
import { StateView } from '../components/ui';
import { directory as dir } from '../data/fixtures';
import { group, KIND_LABEL, objectSection, spaceName } from '../data/selectors';
import { useApp } from '../state/app';
import { href } from '../state/router';

type Item = Guarded & { id: string; title: string; kind: string; homeScope: { type: 'org' | 'group'; id: string } };

const MODE: Record<string, string> = { aperto: 'Aperto: chi vuole entra', su_richiesta: 'Su richiesta: decide chi coordina', su_invito: 'Solo su invito' };
const ROLE_NOUN: Record<string, string> = { iscritto: 'iscritto/a', volontario: 'volontario/a', collaboratore: 'collaboratore/trice', coordinatore: 'coordinatore/trice', amministratore: 'amministratore/trice' };

/**
 * «Chi ha accesso e perché» (B-28): per chi coordina lo spazio.
 * Prima la domanda più frequente (perché una persona vede o non vede), poi l'inventario, infine il registro.
 */
export function Accessi({ id }: { id: string }) {
  const app = useApp();
  const uid = useId();
  const g = group(id);
  const all: Item[] = [...app.objects.values(), ...app.links.map((l) => ({ ...l, kind: 'collegamento' }))];
  const born = all.filter((o) => o.homeScope.id === id);
  const incoming = all.filter((o) => o.homeScope.id !== id && o.grants.some((x) => x.subject.id === id));
  const people = explainablePeople(dir, id, [...born, ...incoming]);
  const leaving = born.filter((o) => o.grants.some((x) => x.subject.id !== id));
  const label = (o: Item) => KIND_LABEL[o.kind as keyof typeof KIND_LABEL] ?? 'Collegamento';
  const link = (o: Item) => o.kind === 'collegamento'
    ? <span className="ia-title">{o.title}</span>
    : <a className="ia-title" href={href({ section: objectSection(app.objects.get(o.id)!), id: o.id })}>{o.title}</a>;

  return (
    <StateView label="gli accessi" isEmpty={false} empty={null}>
      <p className="lead-note">Chi può vedere cosa in {spaceName(id)}, perché, e chi l’ha deciso. Lo consulta solo chi coordina lo spazio.</p>

      <section aria-labelledby={`${uid}-why`} className="block">
        <h2 id={`${uid}-why`} className="h-section">Perché una persona vede o non vede</h2>
        <PersonProbe people={people} scopeId={id} objects={[...born, ...incoming]} />
      </section>

      <section aria-labelledby={`${uid}-inv`} className="block">
        <h2 id={`${uid}-inv`} className="h-section">Cosa dà accesso in questo spazio</h2>
        <dl className="access-summary">
          <div><dt>Contenuti nati qui</dt><dd>{born.length}</dd></div>
          <div><dt>Condivisi anche fuori</dt><dd>{leaving.length}</dd></div>
          <div><dt>Arrivano da altri spazi</dt><dd>{incoming.length}</dd></div>
          {g && <div><dt>Regole di ingresso</dt><dd>{g.policy.rules.length}</dd></div>}
        </dl>

        <h3 className="h-small">Contenuti nati qui <span className="count">{born.length}</span></h3>
        {born.length === 0 ? <p className="muted">Nessun contenuto nato in questo spazio.</p> : (
          <ul className="item-access">
            {born.map((o) => (
              <li key={o.id}>
                <details>
                  <summary>
                    <span className="ia-title">{o.title}</span>
                    <span className="hint"> · {label(o)} · {o.grants.length === 0 ? 'bozza privata' : `${o.grants.length} ${o.grants.length === 1 ? 'concessione' : 'concessioni'}`}</span>
                    {o.grants.some((x) => x.subject.id !== id) && <span className="tag tag-out">Anche fuori</span>}
                    <Icon name="chevronDown" size={18} />
                  </summary>
                  <GrantList obj={o} highlight={id} />
                  {o.kind !== 'collegamento' && <p className="ia-open"><a href={href({ section: objectSection(app.objects.get(o.id)!), id: o.id })}>Apri «{o.title}»</a></p>}
                </details>
              </li>
            ))}
          </ul>
        )}

        <h3 className="h-small">Arrivano da altri spazi <span className="count">{incoming.length}</span></h3>
        <p className="hint">Contenuti nati altrove e condivisi con {spaceName(id)}. Chi li ha creati decide; tu puoi chiedere di toglierli.</p>
        {incoming.length === 0 ? <p className="muted">Nessun contenuto condiviso con questo spazio.</p> : (
          <ul className="item-access item-access-flat">
            {incoming.map((o) => {
              const gr = o.grants.find((x) => x.subject.id === id)!;
              return (
                <li key={o.id}>
                  {link(o)}
                  <span className="ia-meta">{label(o)} da <SpaceChip id={o.homeScope.id} /> · qui chi ne fa parte {RIGHT_VERB[gr.right]}</span>
                  <ChangeNote e={lastChange(app.audit, o.id, id)} />
                </li>
              );
            })}
          </ul>
        )}

        {g && (
          <>
            <h3 className="h-small">Come si entra <span className="count">{g.policy.rules.length}</span></h3>
            <p className="ia-meta">{MODE[g.policy.mode]}.</p>
            {g.policy.rules.length === 0 ? <p className="muted">Nessuna regola: si entra solo come indicato sopra.</p> : (
              <ul className="item-access item-access-flat">
                {g.policy.rules.map((r) => {
                  const e = [...app.audit].reverse().find((x) => x.kind === 'regola' && x.scopeIds.includes(id) && x.scopeIds.includes(r.from.id));
                  return (
                    <li key={r.id}>
                      <span className="ia-title">
                        {r.effect === 'automatico' ? 'Entra automaticamente' : 'Entra con un tocco'} chi è {r.minRole ? `almeno ${ROLE_NOUN[r.minRole]} ` : ''}in <GrantSubject g={{ subject: r.from.type === 'org' ? { ...r.from } : { type: 'group', id: r.from.id }, right: 'lettura' }} />
                      </span>
                      <span className="ia-meta">Come {ROLE_NOUN[r.role]}{r.effect === 'automatico' ? '; esce da qui se esce da lì' : ''}</span>
                      <ChangeNote e={e} />
                    </li>
                  );
                })}
              </ul>
            )}
            <p className="hint"><a href={href({ section: 'spazi', id, tab: 'gestione' })}>Cambia le regole in Gestione</a></p>
          </>
        )}
      </section>

      <section aria-labelledby={`${uid}-log`} className="block">
        <h2 id={`${uid}-log`} className="h-section">Registro delle modifiche</h2>
        <AuditList scopeId={id} />
      </section>
    </StateView>
  );
}
