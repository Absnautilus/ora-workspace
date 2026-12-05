import { useState } from 'react';
import { ancestorsOf, can } from '../auth/engine';
import { Icon } from '../components/Icon';
import { EmptyState, PageHeader, StateView } from '../components/ui';
import { aggregates, directory as dir, NOW, SUPPRESSION_THRESHOLD } from '../data/fixtures';
import { dayLabel, group, myMemberships, objectSection, org, person, spaceName, timeLabel, visibleEvents, KIND_LABEL } from '../data/selectors';
import { LevelPips, SpaceMark, SpaceTypeLabel } from '../components/Space';
import { levelOf, SPACE_LABEL, spaceKind } from '../data/selectors';
import { useApp } from '../state/app';
import { href } from '../state/router';

const ROLE: Record<string, string> = {
  iscritto: 'Iscritto/a', volontario: 'Volontario/a', collaboratore: 'Collabora', coordinatore: 'Coordina', amministratore: 'Amministra',
};

export function Spazi({ id, tab }: { id?: string; tab?: string }) {
  if (id) return <SpacePage id={id} tab={tab} />;
  return <SpaziHome />;
}

const SECTIONS = [
  { id: 'territorio', title: 'Territorio', hint: 'La struttura: dal nazionale al comunale. Le tacche indicano il livello (1 nazionale … 5 circolo).', match: (k: string) => ['nazionale', 'regionale', 'provinciale', 'comunale'].includes(k) },
  { id: 'circoli', title: 'Circoli', hint: 'La tua sede locale, dove si fa attività sul territorio.', match: (k: string) => k === 'circolo' },
  { id: 'gruppi', title: 'Gruppi', hint: 'Tematici e stabili, aperti a persone di territori diversi.', match: (k: string) => k === 'gruppo' },
  { id: 'progetti', title: 'Progetti', hint: 'Trasversali e a termine, con un obiettivo e una scadenza.', match: (k: string) => k === 'progetto' },
];

function SpaziHome() {
  const app = useApp();
  const mine = myMemberships(app.persona);
  return (
    <>
      <PageHeader title="Spazi" subtitle="Le organizzazioni, i gruppi e i progetti di cui fai parte." />
      <StateView label="i tuoi spazi" isEmpty={mine.length === 0} empty={<EmptyState title="Non fai ancora parte di nessuno spazio"><p>Esplora la rete qui sotto e chiedi di partecipare.</p></EmptyState>}>
        <section aria-labelledby="mine-h" className="block">
          <h2 id="mine-h" className="h-section">I miei spazi</h2>
          {SECTIONS.map((sec) => {
            const items = mine.filter((m) => sec.match(spaceKind(m.scope.id)))
              .sort((a, b) => (levelOf(a.scope.id) ?? 9) - (levelOf(b.scope.id) ?? 9));
            if (items.length === 0) return null;
            return (
              <section key={sec.id} className="space-section" aria-labelledby={`ss-${sec.id}`}>
                <h3 id={`ss-${sec.id}`} className="space-section-h">{sec.title} <span className="count">{items.length}</span></h3>
                <p className="hint space-section-hint">{sec.hint}</p>
                <ul className="space-grid">
                  {items.map((m) => {
                    const o = m.scope.type === 'org' ? org(m.scope.id) : undefined;
                    const g = m.scope.type === 'group' ? group(m.scope.id) : undefined;
                    const path = o ? ancestorsOf(dir, o.id).reverse().map((x) => org(x)!.name).join(' › ') : `Ospitato da ${spaceName(g!.hostOrgId)}`;
                    return (
                      <li key={m.scope.id} className="space-card">
                        <SpaceMark id={m.scope.id} />
                        <span className="space-top"><SpaceTypeLabel id={m.scope.id} /><LevelPips id={m.scope.id} /></span>
                        <a className="space-name stretched" href={href({ section: 'spazi', id: m.scope.id })}>{spaceName(m.scope.id)}</a>
                        <span className="space-path">{path}</span>
                        <span className="space-role"><Icon name={`ruolo-${m.role}`} size={14} />{ROLE[m.role]}</span>
                      </li>
                    );
                  })}
                </ul>
              </section>
            );
          })}
        </section>
      </StateView>
      <Explore />
    </>
  );
}

/** Albero navigabile con pulsanti di espansione (pattern "disclosure", più robusto di role=tree). */
function Explore() {
  const [open, setOpen] = useState<Set<string>>(new Set(['naz']));
  const toggle = (id: string) => setOpen((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const render = (parentId: string | null, depth: number) => {
    const kids = dir.orgs.filter((o) => o.parentId === parentId);
    if (kids.length === 0) return null;
    return (
      <ul className={depth === 0 ? 'tree' : 'tree-sub'}>
        {kids.map((o) => {
          const hasKids = dir.orgs.some((x) => x.parentId === o.id);
          const isOpen = open.has(o.id);
          return (
            <li key={o.id}>
              <div className="tree-row">
                {hasKids ? (
                  <button className="icon-btn tree-toggle" aria-expanded={isOpen} onClick={() => toggle(o.id)}>
                    <Icon name="chevron" size={18} /><span className="sr-only">{isOpen ? 'Comprimi' : 'Espandi'} {o.name}</span>
                  </button>
                ) : <span className="tree-spacer" aria-hidden="true" />}
                <SpaceMark id={o.id} size="sm" />
                <a href={href({ section: 'spazi', id: o.id })}>{o.name}</a>
                <SpaceTypeLabel id={o.id} />
              </div>
              {hasKids && isOpen && render(o.id, depth + 1)}
            </li>
          );
        })}
      </ul>
    );
  };
  return (
    <section aria-labelledby="exp-h" className="block">
      <h2 id="exp-h" className="h-section">Esplora la rete</h2>
      <p className="hint">Tutti possono vedere quali spazi esistono. I contenuti restano visibili solo a chi è autorizzato.</p>
      {render(null, 0)}
      <h3 className="h-small">Gruppi e progetti trasversali</h3>
      <ul className="chips">
        {dir.groups.map((g) => <li key={g.id}><a className="chip" href={href({ section: 'spazi', id: g.id })}><SpaceMark id={g.id} size="sm" /> {g.name} <span className="schip-type">· {SPACE_LABEL[spaceKind(g.id)]}</span></a></li>)}
      </ul>
    </section>
  );
}

/** Scala dei livelli: dove si colloca lo spazio nella gerarchia, con link ai livelli superiori. */
function Ladder({ id }: { id: string }) {
  const chain = [...ancestorsOf(dir, id).reverse(), id];
  return (
    <nav aria-label="Livelli territoriali">
      <ol className="ladder">
        {chain.map((x, i) => (
          <li key={x} style={{ '--i': i } as React.CSSProperties}>
            <SpaceMark id={x} size="sm" />
            {x === id ? <span className="is-here" aria-current="page">{spaceName(x)}</span> : <a href={href({ section: 'spazi', id: x })}>{spaceName(x)}</a>}
            <span className="lvl"><span className="sr-only">Livello {levelOf(x)}, </span>{SPACE_LABEL[spaceKind(x)]}</span>
          </li>
        ))}
      </ol>
    </nav>
  );
}

function SpacePage({ id, tab }: { id: string; tab?: string }) {
  const app = useApp();
  const o = org(id);
  const g = group(id);
  if (!o && !g) {
    return <><PageHeader title="Spazio non trovato" back={{ href: href({ section: 'spazi' }), label: 'Spazi' }} /><EmptyState title="Questo spazio non esiste o è stato rinominato" /></>;
  }
  const membership = dir.memberships.find((m) => m.personId === app.persona && m.scope.id === id && m.status === 'attiva');
  const isCoord = membership?.role === 'coordinatore';
  const current = tab === 'gestione' && isCoord ? 'gestione' : 'panoramica';
  const path = o ? ancestorsOf(dir, o.id).reverse().map((x) => org(x)!.name) : [`Ospitato da ${spaceName(g!.hostOrgId)}`];
  const isFav = app.favorites.includes(id);

  return (
    <>
      <PageHeader
        title={spaceName(id)}
        back={{ href: href({ section: 'spazi' }), label: 'Spazi' }}
        subtitle={g ? path[0] : undefined}
        actions={
          <button className="btn btn-secondary" aria-pressed={isFav} onClick={() => { app.toggleFavorite(id); app.notify(isFav ? 'Rimosso dai preferiti.' : 'Aggiunto ai preferiti.'); }}>
            <Icon name="star" filled={isFav} /> {isFav ? 'Nei preferiti' : 'Preferito'}
          </button>
        }
      />
      <div className="space-hero">
        <SpaceMark id={id} size="lg" />
        <SpaceTypeLabel id={id} />
        <LevelPips id={id} />
      </div>
      {o && o.parentId && <Ladder id={id} />}
      {isCoord && (
        <nav className="subnav" aria-label={`Sezioni di ${spaceName(id)}`}>
          <a href={href({ section: 'spazi', id })} aria-current={current === 'panoramica' ? 'page' : undefined}>Panoramica</a>
          <a href={href({ section: 'spazi', id, tab: 'gestione' })} aria-current={current === 'gestione' ? 'page' : undefined}>Gestione</a>
        </nav>
      )}
      {current === 'gestione' ? <Management orgId={id} /> : <Overview id={id} member={!!membership} role={membership?.role} />}
    </>
  );
}

function Overview({ id, member, role }: { id: string; member: boolean; role?: string }) {
  const app = useApp();
  const [requested, setRequested] = useState(false);
  const scoped = [...app.objects.values()].filter((x) => (x.homeScope.id === id || x.grants.some((g) => g.subject.id === id)) && can(dir, app.persona, x, 'lettura'));
  const evs = visibleEvents(app.persona, app.objects).filter((e) => scoped.some((s) => s.id === e.objectId) && new Date(e.end) >= NOW);
  const others = scoped.filter((s) => s.kind !== 'evento');

  return (
    <StateView label="lo spazio" isEmpty={false} empty={<EmptyState title="Ancora nessun contenuto in questo spazio" />}>
      {member ? (
        <p className="pill-line"><Icon name="check" size={16} /> Ne fai parte · {ROLE[role!]}</p>
      ) : (
        <div className="notice">
          <Icon name="info" />
          <div>
            <p className="notice-title">Non fai parte di questo spazio.</p>
            <p>Vedi solo ciò che è stato condiviso con te o con i tuoi spazi.</p>
            {requested ? (
              <p className="success-line"><Icon name="check" size={16} /> Richiesta inviata. Riceverai una risposta nell’Inbox.</p>
            ) : (
              <button className="btn btn-secondary" onClick={() => { setRequested(true); app.notify('Richiesta di partecipazione inviata.'); }}>Chiedi di partecipare</button>
            )}
          </div>
        </div>
      )}
      <section aria-labelledby="sp-ev" className="block">
        <h2 id="sp-ev" className="h-section">Prossimi eventi</h2>
        {evs.length === 0 ? <p className="muted">Nessun evento visibile per te.</p> : (
          <ul className="event-mini">
            {evs.map((e) => (
              <li key={e.objectId}><a href={href({ section: 'agenda', id: e.objectId })}>
                <span className="event-when">{dayLabel(e.start)} · {timeLabel(e.start)}</span>
                <span className="event-title">{e.obj.title}</span>
              </a></li>
            ))}
          </ul>
        )}
      </section>
      <section aria-labelledby="sp-doc" className="block">
        <h2 id="sp-doc" className="h-section">Attività, documenti e discussioni</h2>
        {others.length === 0 ? <p className="muted">Nessun contenuto visibile per te.</p> : (
          <ul className="task-list">
            {others.map((x) => (
              <li key={x.id} className="task">
                <a className="task-title stretched" href={href({ section: objectSection(x), id: x.id })}>{x.title}</a>
                <span className="task-meta">{KIND_LABEL[x.kind]}{x.homeScope.id !== id && ` · condiviso da ${spaceName(x.homeScope.id)}`}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </StateView>
  );
}

function Management({ orgId }: { orgId: string }) {
  const app = useApp();
  const [decided, setDecided] = useState<Record<string, 'accettata' | 'rifiutata'>>({});
  const pending = dir.memberships.filter((m) => m.scope.id === orgId && m.status === 'in_attesa');
  const rows = aggregates.filter((a) => ancestorsOf(dir, a.orgId).includes(orgId));
  const cell = (n: number, unit = '') => (n < SUPPRESSION_THRESHOLD ? <span title="Dato nascosto per tutelare la riservatezza">meno di {SUPPRESSION_THRESHOLD}<span className="sr-only"> (dato nascosto per riservatezza)</span></span> : `${n}${unit}`);

  return (
    <StateView label="la gestione" isEmpty={false} empty={null}>
      <section aria-labelledby="q-h" className="block">
        <h2 id="q-h" className="h-section">Richieste di iscrizione <span className="count">{pending.filter((p) => !decided[p.personId]).length}</span></h2>
        {pending.length === 0 ? <p className="muted">Nessuna richiesta in attesa.</p> : (
          <ul className="task-list">
            {pending.map((m) => {
              const p = person(m.personId);
              const d = decided[m.personId];
              return (
                <li key={m.personId} className="task task-row">
                  <span className="task-title">{p.name}</span>
                  <span className="task-meta">Chiede di entrare come {ROLE[m.role].toLowerCase()}</span>
                  {d ? (
                    <span className="success-line"><Icon name={d === 'accettata' ? 'check' : 'close'} size={16} /> Richiesta {d}</span>
                  ) : (
                    <span className="row-actions">
                      <button className="btn btn-primary btn-small" onClick={() => { setDecided((x) => ({ ...x, [m.personId]: 'accettata' })); app.notify(`${p.name} è stata accolta. Riceverà la guida per chi inizia.`); }}>
                        Accetta<span className="sr-only"> {p.name}</span>
                      </button>
                      <button className="btn btn-secondary btn-small" onClick={() => { setDecided((x) => ({ ...x, [m.personId]: 'rifiutata' })); app.notify(`Richiesta di ${p.name} rifiutata.`); }}>
                        Rifiuta<span className="sr-only"> {p.name}</span>
                      </button>
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        )}
        <p className="hint">Le richieste dei circoli sono gestite da chi coordina ciascun circolo.</p>
      </section>

      <section aria-labelledby="an-h" className="block">
        <h2 id="an-h" className="h-section">Andamento degli ultimi 30 giorni</h2>
        <p className="hint">Solo dati aggregati per spazio, mai per singola persona. I valori sotto {SUPPRESSION_THRESHOLD} sono nascosti.</p>
        <div className="table-wrap" tabIndex={0} role="region" aria-label="Tabella andamento, scorrevole">
          <table>
            <caption className="sr-only">Andamento per spazio sotto {spaceName(orgId)}</caption>
            <thead>
              <tr><th scope="col">Spazio</th><th scope="col">Nuove iscrizioni</th><th scope="col">Partecipazione agli eventi</th><th scope="col">Primi passi completati</th></tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.orgId}>
                  <th scope="row">{spaceName(r.orgId)}</th>
                  <td>{cell(r.nuoveIscrizioni)}</td>
                  <td>{r.partecipazioneEventi}%</td>
                  <td>{cell(r.onboardingCompletati)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </StateView>
  );
}
