import { useId, useState } from 'react';
import { coordinatedScopes, findHelpers, membershipsOf, profileFieldVisible } from '../auth/engine';
import { Icon } from '../components/Icon';
import { SpaceChip } from '../components/Space';
import { EmptyState, PageHeader, PersonName, StateView } from '../components/ui';
import { directory as dir } from '../data/fixtures';
import { group, person, spaceName } from '../data/selectors';
import { useApp } from '../state/app';
import { href } from '../state/router';
import { AVAILABILITY, CONTACT, SKILLS } from './Profilo';

/**
 * Trova chi può aiutare (B-25): solo per chi coordina, solo tra i membri dei propri spazi,
 * solo tra chi mostra le competenze a chi coordina. La ricerca non si salva e non si esporta.
 */
export function TrovaAiuto({ scope }: { scope?: string }) {
  const app = useApp();
  const uid = useId();
  const mine = coordinatedScopes(dir, app.persona);
  const [skills, setSkills] = useState<string[]>([]);
  const [avail, setAvail] = useState<string[]>([]);
  const [scopeId, setScopeId] = useState<string>(scope && mine.includes(scope) ? scope : '');
  const [wide] = useState(() => window.matchMedia?.('(min-width: 760px)').matches ?? true);
  const [invited, setInvited] = useState<Record<string, string>>({});
  const toggle = (list: string[], set: (x: string[]) => void, v: string) => set(list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

  const back = { href: scope ? href({ section: 'spazi', id: scope }) : href({ section: 'spazi' }), label: scope ? spaceName(scope) : 'Spazi' };
  if (mine.length === 0) {
    return (
      <>
        <PageHeader title="Trova chi può aiutare" back={back} />
        <EmptyState title="Disponibile a chi coordina uno spazio">
          <p>Chi coordina un circolo, un gruppo o un progetto può cercare per competenza tra le persone dei propri spazi. Se ti serve una mano, scrivilo nella discussione del tuo spazio.</p>
        </EmptyState>
      </>
    );
  }

  const results = findHelpers(dir, app.profiles, app.persona, { skills, availability: avail, scopeId: scopeId || undefined });
  // Gruppi che coordino: posso invitare chi non ne fa già parte. L'invito non aggiunge nessuno: decide la persona.
  const myGroups = mine.filter((s) => group(s));
  const inviteTarget = (personId: string) => {
    const theirs = new Set(membershipsOf(dir, personId).map((m) => m.scope.id));
    const pending = dir.memberships.some((m) => m.personId === personId && m.status === 'in_attesa' && myGroups.includes(m.scope.id));
    return pending ? undefined : myGroups.find((g) => !theirs.has(g));
  };

  return (
    <>
      <PageHeader title="Trova chi può aiutare" back={back}
        subtitle="Cerca per competenza tra le persone degli spazi che coordini." />
      <StateView label="la ricerca" isEmpty={false} empty={null}>
        <div className="helpers-layout">
          <form className="card helpers-filters" onSubmit={(e) => e.preventDefault()} aria-labelledby={`${uid}-fh`}>
            <h2 id={`${uid}-fh`} className="sr-only">Filtri</h2>
            <fieldset>
              <legend>Di cosa hai bisogno?</legend>
              <div className="chip-checks">
                {SKILLS.map((s) => (
                  <label key={s} className="chip-check"><input type="checkbox" checked={skills.includes(s)} onChange={() => toggle(skills, setSkills, s)} /><span>{s}</span></label>
                ))}
              </div>
            </fieldset>
            <details className="helpers-more" open={wide || !!scopeId || avail.length > 0}>
              <summary>Dove e quando{(scopeId || avail.length > 0) && <span className="count">{(scopeId ? 1 : 0) + avail.length}</span>} <Icon name="chevronDown" size={18} /></summary>
            <div className="helpers-row">
              <div className="field">
                <label htmlFor={`${uid}-scope`}>Dove</label>
                <select id={`${uid}-scope`} value={scopeId} onChange={(e) => setScopeId(e.target.value)}>
                  <option value="">Tutti i tuoi spazi ({mine.length})</option>
                  {mine.map((s) => <option key={s} value={s}>{spaceName(s)}</option>)}
                </select>
              </div>
              <fieldset className="helpers-avail">
                <legend>Disponibilità <span className="optional">facoltativa</span></legend>
                <div className="chip-checks chip-checks-sm">
                  {AVAILABILITY.map((a) => (
                    <label key={a} className="chip-check"><input type="checkbox" checked={avail.includes(a)} onChange={() => toggle(avail, setAvail, a)} /><span>{a}</span></label>
                  ))}
                </div>
              </fieldset>
            </div>
            </details>
          </form>

          <section aria-labelledby={`${uid}-rh`} className="helpers-results">
            <div className="section-head">
              <h2 id={`${uid}-rh`} className="h-section">Risultati</h2>
              <p className="hint" role="status">{skills.length === 0 ? 'Scegli almeno una competenza' : results.length === 1 ? '1 persona' : `${results.length} persone`}</p>
            </div>
            {skills.length === 0 ? (
              <EmptyState title="Scegli di cosa hai bisogno">
                <p>Non mostriamo l’elenco completo delle persone: la ricerca parte sempre da una competenza.</p>
              </EmptyState>
            ) : results.length === 0 ? (
              <EmptyState title="Nessuna persona trovata nei tuoi spazi">
                <ul className="tips">
                  {avail.length > 0 && <li><button type="button" className="link-btn" onClick={() => setAvail([])}>Togli il filtro di disponibilità</button></li>}
                  {scopeId && <li><button type="button" className="link-btn" onClick={() => setScopeId('')}>Cerca in tutti i tuoi spazi</button></li>}
                  <li>Chiedi nella discussione dello spazio: chi non ha reso visibili le competenze può rispondere lo stesso.</li>
                  <li>Le persone dei circoli e dei livelli sotto i tuoi spazi non sono incluse: chiedi a chi li coordina.</li>
                </ul>
              </EmptyState>
            ) : (
              <ul className="helper-list">
                {results.map((h) => {
                  const p = app.profiles[h.personId]!;
                  const phone = p.phone && profileFieldVisible(dir, app.persona, h.personId, p.visibility.phone) ? p.phone : undefined;
                  const target = inviteTarget(h.personId);
                  const done = invited[h.personId];
                  const ms = membershipsOf(dir, h.personId);
                  return (
                    <li key={h.personId} className="helper-card">
                      <span className="avatar avatar-md" aria-hidden="true">{person(h.personId).initials}</span>
                      <div className="helper-main">
                        <h3 className="helper-name"><PersonName id={h.personId} />{p.pronouns && <span className="hint"> · {p.pronouns}</span>}</h3>
                        <ul className="tag-list" aria-label="Competenze che corrispondono">
                          {h.matched.map((s) => <li key={s} className="tag tag-match"><Icon name="check" size={12} /> {s}</li>)}
                        </ul>
                        <p className="helper-meta">
                          {h.availability.length > 0 ? <>Disponibile: {h.availability.join(' · ')}</> : 'Disponibilità non indicata'}
                        </p>
                        <p className="helper-meta">
                          In {h.scopes.map((s, i) => {
                            const d = ms.find((m) => m.scope.id === s)?.derived;
                            return <span key={s}>{i > 0 && ', '}<SpaceChip id={s} />{d && <span className="hint"> (automatico tramite {spaceName(d.sourceId)})</span>}</span>;
                          })}
                        </p>
                        <p className="helper-meta">Preferisce: {CONTACT[p.contactPref]}{phone && <> · <a href={`tel:${phone.replace(/\s/g, '')}`}>{phone}</a></>}</p>
                      </div>
                      <div className="helper-actions">
                        <button type="button" className="btn btn-secondary btn-small" onClick={() => app.notify(`Prototipo: si aprirebbe una conversazione con ${person(h.personId).name}.`)}>
                          <Icon name="send" size={16} /> Scrivi<span className="sr-only"> a {person(h.personId).name}</span>
                        </button>
                        {done ? (
                          <p className="success-line"><Icon name="check" size={16} /> Invito inviato</p>
                        ) : target && (
                          <button type="button" className="btn btn-primary btn-small" onClick={() => {
                            setInvited((x) => ({ ...x, [h.personId]: target }));
                            app.notify(`Invito a ${spaceName(target)} inviato a ${person(h.personId).name}. Entrerà solo se accetta.`, () => setInvited((x) => { const n = { ...x }; delete n[h.personId]; return n; }));
                          }}>
                            <Icon name="invite" size={16} /> Invita in {spaceName(target)}<span className="sr-only">: {person(h.personId).name}</span>
                          </button>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
            <p className="privacy-note"><Icon name="lock" size={16} /> Compaiono solo le persone attive negli spazi che coordini e che mostrano le competenze a chi coordina. Gli spazi sotto quelli che coordini non sono inclusi. La ricerca non viene salvata né esportata.</p>
          </section>
        </div>
      </StateView>
    </>
  );
}
