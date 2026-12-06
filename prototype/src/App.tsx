import { useEffect, useRef, useState } from 'react';
import { Icon } from './components/Icon';
import { CreateDialog } from './components/CreateDialog';
import { SearchDialog } from './components/SearchDialog';
import { Avatar, Modal, ToastRegion } from './components/ui';
import { inboxThreads, person } from './data/selectors';
import { openInvites } from './auth/engine';
import { directory } from './data/fixtures';
import { PERSONAS, useApp, type DemoState, type PersonaId } from './state/app';
import { href, useRoute, type Route, type Section } from './state/router';
import type { CreateRequest } from './state/app';
import { Agenda } from './views/Agenda';
import { Inbox } from './views/Inbox';
import { Lavoro } from './views/Lavoro';
import { Oggi } from './views/Oggi';
import { DeletionPending } from './views/MieiDati';
import { dmInbox } from './components/DirectThread';
import { Profilo } from './views/Profilo';
import { Spazi } from './views/Spazi';

/** Titolo della vista visibile: il dettaglio aperto prima della lista (in Inbox su mobile la lista è nascosta). */
const visibleH1 = () =>
  [...document.querySelectorAll<HTMLElement>('.split-detail h1'), ...document.querySelectorAll<HTMLElement>('main h1')].find((h) => h.offsetParent !== null) ?? null;

const NAV: { s: Section; label: string }[] = [
  { s: 'oggi', label: 'Oggi' },
  { s: 'inbox', label: 'Inbox' },
  { s: 'agenda', label: 'Agenda' },
  { s: 'lavoro', label: 'Lavoro' },
  { s: 'spazi', label: 'Spazi' },
];

export function App() {
  const route = useRoute();
  const app = useApp();
  const [searchOpen, setSearchOpen] = useState(false);
  const [demoOpen, setDemoOpen] = useState(false);
  const first = useRef(true);
  const inboxCount = inboxThreads(app.persona, app.objects).filter((t) => !app.done.has(t.objectId)).length + openInvites(directory, app.persona).length + dmInbox(app).pendingCount;

  // Cambio pagina: titolo del documento e focus sul titolo della nuova vista (annunciato dai lettori di schermo).
  useEffect(() => {
    const label = NAV.find((n) => n.s === route.section)?.label ?? 'Profilo';
    const raf = requestAnimationFrame(() => {
      const h = visibleH1();
      document.title = `${h?.textContent && h.textContent !== label ? `${h.textContent} · ` : ''}${label} · ORA! Workspace`;
      if (first.current) { first.current = false; return; }
      h?.focus();
    });
    return () => cancelAnimationFrame(raf);
  }, [route.section, route.id, route.tab, app.persona]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      const typing = t.closest('input, textarea, select, [contenteditable="true"]');
      if ((e.key === 'k' && (e.ctrlKey || e.metaKey)) || (e.key === '/' && !typing && !document.querySelector('dialog[open]'))) {
        e.preventDefault();
        setSearchOpen(true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const me = person(app.persona);
  const createFrom = (): CreateRequest => createContext(route, app.objects);

  return (
    <div className="app">
      <a className="skip-link" href="#main" onClick={(e) => { e.preventDefault(); visibleH1()?.focus(); }}>Vai al contenuto</a>
      <header className="topbar">
        <a className="brand" href={href({ section: 'oggi' })} aria-label="ORA! Workspace, vai a Oggi">
          <svg aria-hidden="true" width="28" height="28" viewBox="0 0 32 32"><circle cx="16" cy="16" r="14" fill="none" stroke="currentColor" strokeWidth="2" /><circle cx="16" cy="16" r="8" fill="none" stroke="currentColor" strokeWidth="2" /><circle cx="16" cy="16" r="3.2" fill="var(--c-yellow)" stroke="currentColor" strokeWidth="1.5" /></svg>
          <span>ORA!</span>
        </a>
        <button className="search-trigger" onClick={() => setSearchOpen(true)} aria-keyshortcuts="Control+K /">
          <Icon name="search" /> <span className="search-label">Cerca</span> <kbd className="kbd-hint" aria-hidden="true">/</kbd>
        </button>
        <button className="btn btn-primary create-trigger" onClick={() => app.openCreate(createFrom())}>
          <Icon name="plus" size={18} /> <span className="create-label">Crea</span>
        </button>
        <button className="demo-trigger" onClick={() => setDemoOpen(true)}>
          <span className="demo-tag"><Icon name="demo" size={12} />Demo<span className="sr-only">: cambia persona o stato del prototipo</span></span>
        </button>
        <a className="profile-trigger" href={href({ section: 'profilo' })} aria-current={route.section === 'profilo' && !route.id ? 'page' : undefined}>
          <Avatar id={app.persona} size="sm" />
          <span className="profile-trigger-text"><span className="sr-only">Il tuo profilo: </span>{me.name}</span>
        </a>
      </header>

      <nav className="mainnav" aria-label="Principale">
        <ul>
          {NAV.map((n) => (
            <li key={n.s}>
              <a href={href({ section: n.s })} aria-current={route.section === n.s ? 'page' : undefined}>
                <span className="nav-icon">
                  <Icon name={n.s} size={22} />
                  {n.s === 'inbox' && inboxCount > 0 && <span className="nav-badge" aria-hidden="true">{inboxCount}</span>}
                </span>
                <span className="nav-label">{n.label}{n.s === 'inbox' && inboxCount > 0 && <span className="sr-only">, {inboxCount} da gestire</span>}</span>
                {n.s === 'inbox' && inboxCount > 0 && <span className="nav-count" aria-hidden="true">{inboxCount}</span>}
              </a>
            </li>
          ))}
        </ul>
        <p className="nav-note">Prototipo con dati fittizi</p>
      </nav>

      <main id="main" tabIndex={-1}>
        {(route.section === 'oggi' || (route.section === 'profilo' && !route.id)) && <DeletionPending />}
        {route.section === 'oggi' && <Oggi />}
        {route.section === 'inbox' && <Inbox id={route.id} tab={route.tab} />}
        {route.section === 'agenda' && <Agenda id={route.id} />}
        {route.section === 'lavoro' && <Lavoro id={route.id} />}
        {route.section === 'spazi' && <Spazi id={route.id} tab={route.tab} />}
        {route.section === 'profilo' && <Profilo id={route.id} />}
      </main>

      <ToastRegion />
      <CreateDialog />
      <SearchDialog open={searchOpen} onClose={() => setSearchOpen(false)} />
      <DemoPanel open={demoOpen} onClose={() => setDemoOpen(false)} />
    </div>
  );
}

/** «Crea» parte dal contesto in cui si è: lo spazio aperto, o lo spazio del contenuto aperto. */
function createContext(route: Route, objects: Map<string, import('./auth/types').SharedObject>): CreateRequest {
  const kind = route.section === 'agenda' ? 'evento' : route.section === 'lavoro' ? 'attivita' : undefined;
  if (route.section === 'spazi' && route.id && route.id !== 'mappa' && route.id !== 'aiuto') return { scopeId: route.id };
  if (route.section === 'spazi' && route.id === 'aiuto' && route.tab) return { scopeId: route.tab };
  const obj = route.id ? objects.get(route.id) : undefined;
  return { kind, scopeId: obj?.homeScope.id };
}

function DemoPanel({ open, onClose }: { open: boolean; onClose: () => void }) {
  const app = useApp();
  return (
    <Modal open={open} onClose={onClose} title="Pannello del prototipo">
      <p className="muted">Questo pannello esiste solo nel prototipo: serve a provare persone e stati diversi. Tutti i dati sono fittizi.</p>
      <fieldset className="radio-list">
        <legend>Vedi il prodotto come</legend>
        {PERSONAS.map((p) => (
          <label key={p.id} className="radio">
            <input type="radio" name="persona" checked={app.persona === p.id} onChange={() => app.setPersona(p.id as PersonaId)} />
            <span><strong>{p.label}</strong><span className="hint block">{p.descr}</span></span>
          </label>
        ))}
      </fieldset>
      <fieldset className="radio-list">
        <legend>Stato delle viste</legend>
        {([
          ['reale', 'Dati di esempio'],
          ['caricamento', 'Caricamento'],
          ['errore', 'Errore di rete'],
          ['vuoto', 'Vuoto'],
        ] as [DemoState, string][]).map(([v, l]) => (
          <label key={v} className="radio">
            <input type="radio" name="demostate" checked={app.demoState === v} onChange={() => app.setDemoState(v)} />
            <span>{l}</span>
          </label>
        ))}
      </fieldset>
      <button className="btn btn-primary" onClick={onClose}>Fatto</button>
    </Modal>
  );
}
