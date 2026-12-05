import { useState } from 'react';
import { Icon } from '../components/Icon';
import { ObjectDetail } from '../components/ObjectDetail';
import { EmptyState, PageHeader, StateView } from '../components/ui';
import { NOW } from '../data/fixtures';
import { SpaceChip, SpaceMark } from '../components/Space';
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
  const [day, setDay] = useState<string | null>(null); // giorno selezionato nella striscia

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
  const shownEvents = day ? events.filter((e) => e.start.startsWith(day)) : events;
  for (const e of shownEvents) {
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
            <SpaceMark id={s.id} size="sm" /> {scopeName(s)}
          </button>
        ))}
        <label className="check filter-check">
          <input type="checkbox" checked={onlyMine} onChange={(e) => setOnlyMine(e.target.checked)} />
          <span>Solo dove partecipo</span>
        </label>
      </div>
      <WeekStrip events={events} day={day} setDay={setDay} />
      <p className="sr-only" role="status" aria-live="polite">{shownEvents.length} eventi mostrati</p>
      <StateView
        label="l’agenda"
        isEmpty={shownEvents.length === 0}
        empty={
          <EmptyState
            title={all.length === 0 ? 'Nessun evento in programma' : 'Nessun evento con questi filtri'}
            action={all.length > 0 ? <button className="btn btn-secondary" onClick={() => { setActive([]); setOnlyMine(false); setDay(null); }}>Mostra tutti gli eventi</button> : undefined}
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
                      <span className="event-meta"><SpaceChip id={e.obj.homeScope.id} /> <span className="event-place"><Icon name="place" size={14} /> {e.place}</span></span>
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

const wd = new Intl.DateTimeFormat('it-IT', { weekday: 'short' });
const month = new Intl.DateTimeFormat('it-IT', { month: 'long' });
const pad = (n: number) => String(n).padStart(2, '0');
const key = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/** Prossimi 7 giorni a riquadri: un tocco filtra il giorno, un secondo tocco lo deseleziona. */
function WeekStrip({ events, day, setDay }: { events: { start: string }[]; day: string | null; setDay: (d: string | null) => void }) {
  const days = Array.from({ length: 7 }, (_, i) => { const d = new Date(NOW); d.setDate(NOW.getDate() + i); return d; });
  return (
    <div className="week" role="group" aria-label="Scegli un giorno della settimana">
      {days.map((d, i) => {
        const k = key(d);
        const n = events.filter((e) => e.start.startsWith(k)).length;
        return (
          <button
            key={k}
            className={`week-day ${i === 0 ? 'is-today' : ''}`}
            aria-pressed={day === k}
            onClick={() => setDay(day === k ? null : k)}
          >
            <small>{i === 0 ? 'Oggi' : wd.format(d).replace('.', '')}</small>
            <b>{d.getDate()}</b>
            <span className="sr-only"> {month.format(d)}, {n === 0 ? 'nessun evento' : n === 1 ? '1 evento' : `${n} eventi`}</span>
            <span className="dots" aria-hidden="true">{Array.from({ length: Math.min(n, 3) }, (_, j) => <i key={j} />)}</span>
          </button>
        );
      })}
    </div>
  );
}
