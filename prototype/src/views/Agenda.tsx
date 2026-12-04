import { useState } from 'react';
import { Icon } from '../components/Icon';
import { ObjectDetail } from '../components/ObjectDetail';
import { EmptyState, PageHeader, StateView } from '../components/ui';
import { NOW } from '../data/fixtures';
import { dayLabel, myMemberships, scopeName, spaceName, timeLabel, visibleEvents } from '../data/selectors';
import { useApp } from '../state/app';
import { href } from '../state/router';
import { ancestorsOf } from '../auth/engine';
import { directory } from '../data/fixtures';

export function Agenda({ id }: { id?: string }) {
  if (id) return <ObjectDetail id={id} from="agenda" />;
  return <AgendaList />;
}

function AgendaList() {
  const app = useApp();
  const spaces = myMemberships(app.persona).map((m) => m.scope);
  const [active, setActive] = useState<string[]>([]); // vuoto = tutti
  const [onlyMine, setOnlyMine] = useState(false);

  const all = visibleEvents(app.persona, app.objects).filter((e) => new Date(e.end) >= NOW);
  const events = all.filter((e) => {
    if (onlyMine && app.rsvp[e.objectId] !== 'si') return false;
    if (active.length === 0) return true;
    // Un evento appartiene a uno spazio se ne è l'origine o se vi è condiviso.
    return active.some((sid) => {
      const scope = spaces.find((s) => s.id === sid)!;
      const ancestors = scope.type === 'org' ? ancestorsOf(directory, sid) : [];
      return e.obj.homeScope.id === sid || e.obj.grants.some((g) =>
        (g.subject.type === scope.type && g.subject.id === sid) ||
        (g.subject.type === 'org' && g.subject.includeDescendants && ancestors.includes(g.subject.id)));
    });
  });
  const byDay = new Map<string, typeof events>();
  for (const e of events) {
    const k = e.start.slice(0, 10);
    byDay.set(k, [...(byDay.get(k) ?? []), e]);
  }
  const toggle = (sid: string) => setActive((a) => (a.includes(sid) ? a.filter((x) => x !== sid) : [...a, sid]));

  return (
    <>
      <PageHeader
        title="Agenda"
        subtitle="Gli eventi di tutti i tuoi spazi, in un solo calendario."
        actions={
          <button className="btn btn-secondary" onClick={() => app.notify('Link di abbonamento copiato. Incollalo nel tuo calendario (simulazione).')}>
            <Icon name="agenda" /> Abbonati dal tuo calendario
          </button>
        }
      />
      <div className="filter-bar" role="group" aria-label="Filtra per spazio">
        <button className="filter" aria-pressed={active.length === 0} onClick={() => setActive([])}>Tutti i miei spazi</button>
        {spaces.map((s) => (
          <button key={s.id} className="filter" aria-pressed={active.includes(s.id)} onClick={() => toggle(s.id)}>
            {scopeName(s)}
          </button>
        ))}
        <label className="check filter-check">
          <input type="checkbox" checked={onlyMine} onChange={(e) => setOnlyMine(e.target.checked)} />
          <span>Solo dove partecipo</span>
        </label>
      </div>
      <p className="sr-only" role="status" aria-live="polite">{events.length} eventi mostrati</p>
      <StateView
        label="l’agenda"
        isEmpty={events.length === 0}
        empty={
          <EmptyState
            title={all.length === 0 ? 'Nessun evento in programma' : 'Nessun evento con questi filtri'}
            action={all.length > 0 ? <button className="btn btn-secondary" onClick={() => { setActive([]); setOnlyMine(false); }}>Mostra tutti gli eventi</button> : undefined}
          >
            {all.length === 0 && <p>Quando un tuo spazio pubblica un evento, compare qui.</p>}
          </EmptyState>
        }
      >
        {[...byDay.entries()].map(([day, evs]) => (
          <section key={day} className="day" aria-labelledby={`d-${day}`}>
            <h2 id={`d-${day}`} className="day-title">{dayLabel(day + 'T12:00')}</h2>
            <ul className="event-list">
              {evs.map((e) => {
                const r = app.rsvp[e.objectId];
                return (
                  <li key={e.objectId} className="event-card">
                    <span className="event-time">
                      <time dateTime={e.start}>{timeLabel(e.start)}</time>
                      <span aria-hidden="true">–</span>
                      <span className="sr-only">fino alle</span>
                      <time dateTime={e.end}>{timeLabel(e.end)}</time>
                    </span>
                    <span className="event-body">
                      <a href={href({ section: 'agenda', id: e.objectId })} className="event-title stretched">{e.obj.title}</a>
                      <span className="event-meta">{scopeName(e.obj.homeScope)} · {e.place}</span>
                      <span className={`event-rsvp ${r === 'si' ? 'is-yes' : ''}`}>
                        {r === 'si' ? <><Icon name="check" size={14} /> Partecipi</> : r === 'forse' ? 'Forse' : r === 'no' ? 'Non partecipi' : 'Non hai risposto'}
                      </span>
                    </span>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
        <p className="hint">Vedi solo gli eventi condivisi con te o con i tuoi spazi ({spaces.map((s) => spaceName(s.id)).join(', ')}).</p>
      </StateView>
    </>
  );
}
