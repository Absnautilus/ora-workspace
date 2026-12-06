import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Grant, JoinPolicy, LinkItem, Profile, Role, SharedObject } from '../auth/types';
import { descriptions, directory, events, favoritesByPerson, links as baseLinks, messages, profiles as baseProfiles, objectMap as baseObjects, tasks, type TaskStatus } from '../data/fixtures';
import type { CreatableKind } from '../auth/engine';

export type PersonaId = 'p-giulia' | 'p-marco' | 'p-sara' | 'p-luca';
export const PERSONAS: { id: PersonaId; label: string; descr: string }[] = [
  { id: 'p-giulia', label: 'Giulia — nuova iscritta', descr: 'Iscritta da 2 giorni al Circolo Navigli' },
  { id: 'p-marco', label: 'Marco — collaboratore', descr: 'Volontario, Gruppo Ambiente, Progetto Scuole Aperte' },
  { id: 'p-sara', label: 'Sara — coordinatrice', descr: 'Coordina la Provincia di Milano, Rete Grafica nazionale' },
  { id: 'p-luca', label: 'Luca — coordinatore di circolo', descr: 'Coordina il Circolo Navigli e il suo Gruppo Grafica' },
];

/** Stato forzato dal pannello demo per mostrare caricamento, errore e vuoto. */
export type DemoState = 'reale' | 'caricamento' | 'errore' | 'vuoto';
export type Rsvp = 'si' | 'forse' | 'no';

interface Toast { id: number; text: string; undo?: () => void; }

interface AppState {
  persona: PersonaId;
  setPersona: (p: PersonaId) => void;
  demoState: DemoState;
  setDemoState: (s: DemoState) => void;
  objects: Map<string, SharedObject>;
  setGrants: (objectId: string, grants: Grant[]) => void;
  taskStatus: (objectId: string) => TaskStatus;
  setTaskStatus: (objectId: string, s: TaskStatus) => void;
  rsvp: Record<string, Rsvp | undefined>;
  setRsvp: (objectId: string, r: Rsvp | undefined) => void;
  done: Set<string>;
  toggleDone: (objectId: string) => void;
  favorites: string[];
  toggleFavorite: (id: string) => void;
  onboarding: Record<string, boolean>;
  completeStep: (step: string) => void;
  toast: Toast | null;
  notify: (text: string, undo?: () => void) => void;
  dismissToast: () => void;
  extraMessages: { objectId: string; authorId: string; text: string; at: string }[];
  addMessage: (objectId: string, text: string) => void;
  /** Membership e politiche: nel prototipo modificano la directory in memoria; in produzione sono chiamate al server. */
  rev: number;
  joinGroup: (groupId: string, role: Role, personId?: string) => void;
  requestJoin: (groupId: string, role: Role) => void;
  leaveGroup: (groupId: string, personId?: string) => void;
  decideRequest: (personId: string, groupId: string, accept: boolean) => void;
  setPolicy: (groupId: string, policy: JoinPolicy) => void;
  createSubgroup: (parentId: string, name: string, policy: JoinPolicy) => string;
  /** Collegamenti esterni: oggetti con concessioni, come gli altri. */
  links: LinkItem[];
  addLink: (l: LinkItem) => void;
  removeLink: (id: string) => LinkItem | undefined;
  restoreLink: (l: LinkItem) => void;
  addLinkGrant: (id: string, g: Grant) => void;
  profiles: Record<string, Profile>;
  saveProfile: (p: Profile) => void;
  /** Inviti ai gruppi: una riga di membership con stato «invitato», che non concede nulla finché non è accettata. */
  invite: (groupId: string, personId: string, note?: string) => void;
  withdrawInvite: (groupId: string, personId: string) => void;
  respondInvite: (groupId: string, accept: boolean) => void;
  /** Ripristina esattamente una riga (per Annulla). */
  restoreMembership: (m: import('../auth/types').Membership) => void;
  /** Creazione (B-17): un solo dialogo, aperto da ovunque con il contesto di partenza. */
  createRequest: CreateRequest | null;
  openCreate: (r?: CreateRequest) => void;
  closeCreate: () => void;
  createContent: (d: NewContent) => string;
  removeContent: (id: string) => void;
}

export interface CreateRequest { kind?: CreatableKind; scopeId?: string }
export interface NewContent {
  kind: CreatableKind; title: string; homeScope: { type: 'org' | 'group'; id: string }; grants: Grant[];
  description?: string;
  event?: { start: string; end: string; place: string };
  task?: { assigneeId: string; due: string };
}

const Ctx = createContext<AppState | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [persona, setPersonaRaw] = useState<PersonaId>(() => {
    const p = new URLSearchParams(location.search).get('persona');
    return (PERSONAS.find((x) => x.id === p)?.id ?? 'p-marco') as PersonaId;
  });
  const [demoState, setDemoState] = useState<DemoState>(() => {
    const s = new URLSearchParams(location.search).get('stato');
    return (['reale', 'caricamento', 'errore', 'vuoto'].includes(s ?? '') ? s : 'reale') as DemoState;
  });
  const [objects, setObjects] = useState(() => new Map(baseObjects));
  const [statuses, setStatuses] = useState<Record<string, TaskStatus>>(() =>
    Object.fromEntries(tasks.map((t) => [t.objectId, t.status])),
  );
  const [rsvpByPersona, setRsvpByPersona] = useState<Record<string, Record<string, Rsvp | undefined>>>({
    'p-marco': { 'ev-pulizia': 'si' },
  });
  const [doneByPersona, setDoneByPersona] = useState<Record<string, string[]>>({});
  const [favs, setFavs] = useState(favoritesByPerson);
  const [onboarding, setOnboarding] = useState<Record<string, boolean>>({});
  const [toast, setToast] = useState<Toast | null>(null);
  const [extraMessages, setExtra] = useState<AppState['extraMessages']>([]);
  const toastTimer = useRef<number | undefined>(undefined);
  const [rev, setRev] = useState(0);
  const [links, setLinks] = useState<LinkItem[]>(baseLinks);
  const [profiles, setProfiles] = useState<Record<string, Profile>>(() => Object.fromEntries(baseProfiles.map((p) => [p.personId, p])));
  const bump = useCallback(() => setRev((r) => r + 1), []);
  const [createRequest, setCreateRequest] = useState<CreateRequest | null>(null);

  const notify = useCallback((text: string, undo?: () => void) => {
    window.clearTimeout(toastTimer.current);
    setToast({ id: Date.now(), text, undo });
    // Tempo lungo e sospeso al focus (vedi Toast): WCAG 2.2.1.
    toastTimer.current = window.setTimeout(() => setToast(null), 8000);
  }, []);

  useEffect(() => () => window.clearTimeout(toastTimer.current), []);

  const value = useMemo<AppState>(() => {
    const rsvp = rsvpByPersona[persona] ?? {};
    const done = new Set(doneByPersona[persona] ?? []);
    return {
      persona,
      setPersona: (p) => {
        setPersonaRaw(p);
        // In ambienti incorporati (iframe sandbox) l'URL può non essere modificabile.
        try {
          const u = new URL(location.href);
          u.searchParams.set('persona', p);
          history.replaceState(null, '', u);
        } catch { /* nessun problema: la persona resta nello stato */ }
      },
      demoState,
      setDemoState,
      objects,
      setGrants: (id, grants) =>
        setObjects((m) => {
          const n = new Map(m);
          const o = n.get(id);
          if (o) n.set(id, { ...o, grants });
          return n;
        }),
      taskStatus: (id) => statuses[id] ?? 'da_fare',
      setTaskStatus: (id, s) => setStatuses((x) => ({ ...x, [id]: s })),
      rsvp,
      setRsvp: (id, r) => setRsvpByPersona((x) => ({ ...x, [persona]: { ...(x[persona] ?? {}), [id]: r } })),
      done,
      toggleDone: (id) =>
        setDoneByPersona((x) => {
          const cur = new Set(x[persona] ?? []);
          if (cur.has(id)) cur.delete(id); else cur.add(id);
          return { ...x, [persona]: [...cur] };
        }),
      favorites: favs[persona] ?? [],
      toggleFavorite: (id) =>
        setFavs((x) => {
          const cur = x[persona] ?? [];
          return { ...x, [persona]: cur.includes(id) ? cur.filter((y) => y !== id) : [...cur, id] };
        }),
      onboarding,
      completeStep: (s) => setOnboarding((x) => ({ ...x, [s]: true })),
      toast,
      notify,
      dismissToast: () => setToast(null),
      extraMessages,
      addMessage: (objectId, text) =>
        setExtra((x) => [...x, { objectId, authorId: persona, text, at: new Date().toISOString() }]),
      rev,
      joinGroup: (groupId, role, personId = persona) => {
        const ms = directory.memberships;
        const i = ms.findIndex((m) => m.personId === personId && m.scope.id === groupId);
        if (i >= 0) ms.splice(i, 1);
        ms.push({ personId, scope: { type: 'group', id: groupId }, role, status: 'attiva' });
        bump();
      },
      requestJoin: (groupId, role) => {
        directory.memberships.push({ personId: persona, scope: { type: 'group', id: groupId }, role, status: 'in_attesa' });
        bump();
      },
      leaveGroup: (groupId, personId = persona) => {
        const ms = directory.memberships;
        const i = ms.findIndex((m) => m.personId === personId && m.scope.id === groupId);
        if (i >= 0) ms.splice(i, 1);
        bump();
      },
      decideRequest: (personId, groupId, accept) => {
        const ms = directory.memberships;
        const i = ms.findIndex((m) => m.personId === personId && m.scope.id === groupId && m.status === 'in_attesa');
        if (i < 0) return;
        if (accept) ms[i] = { ...ms[i], status: 'attiva' }; else ms.splice(i, 1);
        bump();
      },
      setPolicy: (groupId, policy) => {
        const g = directory.groups.find((x) => x.id === groupId);
        if (g) { g.policy = policy; bump(); }
      },
      createSubgroup: (parentId, name, policy) => {
        const parent = directory.groups.find((x) => x.id === parentId)!;
        const id = `g-sub-${Date.now().toString(36)}`;
        directory.groups.push({ id, name, kind: 'gruppo', hostOrgId: parent.hostOrgId, parentGroupId: parentId, members: 1, policy });
        directory.memberships.push({ personId: persona, scope: { type: 'group', id }, role: 'coordinatore', status: 'attiva' });
        bump();
        return id;
      },
      links,
      addLink: (l) => setLinks((x) => [...x, l]),
      removeLink: (id) => {
        const l = links.find((x) => x.id === id);
        setLinks((x) => x.filter((y) => y.id !== id));
        return l;
      },
      restoreLink: (l) => setLinks((x) => (x.some((y) => y.id === l.id) ? x : [...x, l])),
      addLinkGrant: (id, g) => setLinks((x) => x.map((l) => (l.id === id ? { ...l, grants: [...l.grants, g] } : l))),
      profiles,
      saveProfile: (p) => {
        setProfiles((x) => ({ ...x, [p.personId]: p }));
        const person = directory.people.find((x) => x.id === p.personId);
        if (person && p.displayName.trim()) {
          person.name = p.displayName.trim();
          person.initials = p.displayName.trim().split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase();
        }
        setOnboarding((x) => ({ ...x, profilo: true }));
        bump();
      },
      invite: (groupId, personId, note) => {
        const ms = directory.memberships;
        if (ms.some((m) => m.personId === personId && m.scope.id === groupId)) return;
        ms.push({ personId, scope: { type: 'group', id: groupId }, role: 'collaboratore', status: 'invitato',
          invite: { by: persona, at: new Date().toISOString(), note: note?.trim() || undefined } });
        bump();
      },
      withdrawInvite: (groupId, personId) => {
        const ms = directory.memberships;
        const i = ms.findIndex((m) => m.personId === personId && m.scope.id === groupId && m.status === 'invitato');
        if (i >= 0) { ms.splice(i, 1); bump(); }
      },
      respondInvite: (groupId, accept) => {
        const ms = directory.memberships;
        const i = ms.findIndex((m) => m.personId === persona && m.scope.id === groupId && m.status === 'invitato');
        if (i < 0) return;
        if (accept) ms[i] = { ...ms[i], status: 'attiva' }; else ms.splice(i, 1);
        bump();
      },
      restoreMembership: (m) => {
        const ms = directory.memberships;
        const i = ms.findIndex((x) => x.personId === m.personId && x.scope.id === m.scope.id);
        if (i >= 0) ms.splice(i, 1);
        ms.push(m);
        bump();
      },
      createRequest,
      openCreate: (r = {}) => setCreateRequest(r),
      closeCreate: () => setCreateRequest(null),
      // Nel prototipo i dettagli vivono negli elenchi sintetici; in produzione è una sola RPC (public.create_object).
      createContent: (d) => {
        const id = `nuovo-${d.kind}-${Date.now().toString(36)}`;
        const o: SharedObject = { id, kind: d.kind, title: d.title, ownerId: persona, grants: d.grants, homeScope: d.homeScope };
        if (d.event) events.push({ objectId: id, ...d.event });
        if (d.task) { tasks.push({ objectId: id, ...d.task, status: 'da_fare' }); setStatuses((x) => ({ ...x, [id]: 'da_fare' })); }
        if (d.kind === 'discussione' && d.description) messages.push({ objectId: id, authorId: persona, text: d.description, at: new Date().toISOString() });
        else if (d.description) descriptions[id] = d.description;
        setObjects((m) => new Map(m).set(id, o));
        if (d.kind === 'evento') setRsvpByPersona((x) => ({ ...x, [persona]: { ...(x[persona] ?? {}), [id]: 'si' } }));
        return id;
      },
      removeContent: (id) => {
        for (const list of [events, tasks, messages] as { objectId: string }[][]) {
          for (let i = list.length - 1; i >= 0; i--) if (list[i].objectId === id) list.splice(i, 1);
        }
        delete descriptions[id];
        setObjects((m) => { const n = new Map(m); n.delete(id); return n; });
      },
    };
  }, [persona, demoState, objects, statuses, rsvpByPersona, doneByPersona, favs, onboarding, toast, notify, extraMessages, rev, bump, links, profiles, createRequest]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useApp() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useApp fuori da AppProvider');
  return v;
}
