import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Grant, JoinPolicy, LinkItem, Profile, Role, SharedObject } from '../auth/types';
import { descriptions, directMessages, directory, events, favoritesByPerson, links as baseLinks, messages, profiles as baseProfiles, objectMap as baseObjects, tasks, type TaskStatus } from '../data/fixtures';
import type { CreatableKind } from '../auth/engine';
import { auditSeed, type AuditEntry } from '../data/audit';
import { addDays, COOLING_OFF_DAYS } from '../data/myData';
import { NOW } from '../data/fixtures';
import { dmKey, type Block, type DirectMessage, type Report } from '../data/directMessages';

/* ——— Frasi del registro: scritte al momento, così restano vere anche se poi i nomi cambiano ——— */
const nameOf = (id: string) => directory.orgs.find((o) => o.id === id)?.name ?? directory.groups.find((g) => g.id === id)?.name ?? directory.people.find((p) => p.id === id)?.name ?? id;
const ROLE_NOUN: Record<Role, string> = { iscritto: 'iscritto/a', volontario: 'volontario/a', collaboratore: 'collaboratore/trice', coordinatore: 'coordinatore/trice', amministratore: 'amministratore/trice' };
const subjKey = (g: Grant) => `${g.subject.type}:${g.subject.id}`;
const subjLabel = (g: Grant) => `${nameOf(g.subject.id)}${g.subject.type === 'org' && g.subject.includeDescendants ? ' e i livelli sotto' : ''}`;
/** Spazi toccati da un insieme di concessioni: quello del contenuto e quelli destinatari. */
const grantScopes = (home: string, ...lists: Grant[][]) => [...new Set([home, ...lists.flat().filter((g) => g.subject.type !== 'person').map((g) => g.subject.id)])];
const grantPeople = (...lists: Grant[][]) => lists.flat().filter((g) => g.subject.type === 'person').map((g) => g.subject.id);

export function describeGrantChange(title: string, before: Grant[], after: Grant[]): string {
  const b = new Map(before.map((g) => [subjKey(g), g]));
  const a = new Map(after.map((g) => [subjKey(g), g]));
  const parts: string[] = [];
  for (const [k, g] of a) {
    const old = b.get(k);
    if (!old) parts.push(`dato «${g.right}» a ${subjLabel(g)}`);
    else if (old.right !== g.right || subjLabel(old) !== subjLabel(g)) parts.push(`${subjLabel(old)} «${old.right}» → ${subjLabel(g)} «${g.right}»`);
  }
  for (const [k, g] of b) if (!a.has(k)) parts.push(`tolto l’accesso a ${subjLabel(g)}`);
  return `ha cambiato chi vede «${title}»: ${parts.join('; ') || 'nessuna differenza'}`;
}

function describePolicy(groupId: string, before: JoinPolicy, after: JoinPolicy): string {
  const MODE: Record<string, string> = { aperto: 'aperto', su_richiesta: 'su richiesta', su_invito: 'solo su invito' };
  const parts: string[] = [];
  if (before.mode !== after.mode) parts.push(`ingresso da «${MODE[before.mode]}» a «${MODE[after.mode]}»`);
  const ids = new Set(before.rules.map((r) => r.id));
  const now = new Set(after.rules.map((r) => r.id));
  for (const r of after.rules) if (!ids.has(r.id)) parts.push(`aggiunta la regola da ${nameOf(r.from.id)} (${r.effect === 'automatico' ? 'ingresso automatico' : 'ingresso con un tocco'})`);
  for (const r of before.rules) if (!now.has(r.id)) parts.push(`tolta la regola da ${nameOf(r.from.id)}`);
  return `ha cambiato come si entra in ${nameOf(groupId)}: ${parts.join('; ') || 'nessuna differenza'}`;
}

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
  /** Registro delle modifiche ai permessi: si aggiunge, non si modifica né si cancella. */
  audit: AuditEntry[];
  /** Richiesta di cancellazione dell'account, con periodo di ripensamento (B-29). */
  deletion: { requestedAt: string; scheduledFor: string } | undefined;
  requestDeletion: () => void;
  cancelDeletion: () => void;
  /** Conversazioni dirette (B-30): in produzione passano da send_direct_message, che ricontrolla tutto. */
  dms: DirectMessage[];
  sendDm: (toId: string, text: string) => void;
  blocks: Block[];
  blockPerson: (id: string) => void;
  unblockPerson: (id: string) => void;
  reports: Report[];
  reportPerson: (r: Omit<Report, 'id' | 'at' | 'reporterId'>) => void;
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
  const [audit, setAudit] = useState<AuditEntry[]>(auditSeed);
  const [dms, setDms] = useState<DirectMessage[]>(directMessages);
  const [blocks, setBlocks] = useState<Block[]>([]);
  const [reports, setReports] = useState<Report[]>([]);
  const [deletions, setDeletions] = useState<Record<string, { requestedAt: string; scheduledFor: string } | undefined>>({});
  // Le azioni «Annulla» vengono chiamate più tardi: leggono lo stato attuale, non quello del momento in cui sono nate.
  const objectsRef = useRef(objects);
  objectsRef.current = objects;
  const linksRef = useRef(links);
  linksRef.current = links;
  const log = useCallback((e: Omit<AuditEntry, 'id' | 'at' | 'actorId'> & { actorId?: string | null }) =>
    setAudit((x) => [...x, { actorId: e.actorId === undefined ? null : e.actorId, ...e, id: `a${Date.now().toString(36)}${x.length}`, at: new Date().toISOString() }]), []);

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
      setGrants: (id, grants) => {
        const o = objectsRef.current.get(id);
        const changed = [...new Set([...o?.grants ?? [], ...grants].filter((g) => {
          const a = o?.grants.find((x) => subjKey(x) === subjKey(g));
          const b = grants.find((x) => subjKey(x) === subjKey(g));
          return !a || !b || a.right !== b.right || subjLabel(a) !== subjLabel(b);
        }).map((g) => g.subject.id))];
        if (o) log({ actorId: persona, kind: 'condivisione', objectId: id, subjects: changed, scopeIds: grantScopes(o.homeScope.id, o.grants, grants), personId: grantPeople(o.grants, grants)[0], text: describeGrantChange(o.title, o.grants, grants) });
        setObjects((m) => {
          const n = new Map(m);
          const o = n.get(id);
          if (o) n.set(id, { ...o, grants });
          return n;
        });
      },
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
        log({ actorId: persona, kind: 'membership', scopeIds: [groupId], personId,
          text: personId === persona ? `è entrato/a in ${nameOf(groupId)} come ${ROLE_NOUN[role]}` : `ha aggiunto ${nameOf(personId)} a ${nameOf(groupId)} come ${ROLE_NOUN[role]}` });
        bump();
      },
      requestJoin: (groupId, role) => {
        directory.memberships.push({ personId: persona, scope: { type: 'group', id: groupId }, role, status: 'in_attesa' });
        log({ actorId: persona, kind: 'membership', scopeIds: [groupId], personId: persona, text: `ha chiesto di entrare in ${nameOf(groupId)}` });
        bump();
      },
      leaveGroup: (groupId, personId = persona) => {
        const ms = directory.memberships;
        const i = ms.findIndex((m) => m.personId === personId && m.scope.id === groupId);
        if (i >= 0) {
          ms.splice(i, 1);
          log({ actorId: persona, kind: 'membership', scopeIds: [groupId], personId,
            text: personId === persona ? `è uscito/a da ${nameOf(groupId)}` : `ha tolto ${nameOf(personId)} da ${nameOf(groupId)}` });
        }
        bump();
      },
      decideRequest: (personId, groupId, accept) => {
        const ms = directory.memberships;
        const i = ms.findIndex((m) => m.personId === personId && m.scope.id === groupId && m.status === 'in_attesa');
        if (i < 0) return;
        if (accept) ms[i] = { ...ms[i], status: 'attiva' }; else ms.splice(i, 1);
        log({ actorId: persona, kind: 'membership', scopeIds: [groupId], personId, text: `ha ${accept ? 'accettato' : 'rifiutato'} la richiesta di ${nameOf(personId)} per ${nameOf(groupId)}` });
        bump();
      },
      setPolicy: (groupId, policy) => {
        const g = directory.groups.find((x) => x.id === groupId);
        if (g) {
          const before = g.policy;
          log({ actorId: persona, kind: 'regola', scopeIds: [...new Set([groupId, ...[...before.rules, ...policy.rules].map((r) => r.from.id)])], text: describePolicy(groupId, before, policy) });
          g.policy = policy;
          bump();
        }
      },
      createSubgroup: (parentId, name, policy) => {
        const parent = directory.groups.find((x) => x.id === parentId)!;
        const id = `g-sub-${Date.now().toString(36)}`;
        directory.groups.push({ id, name, kind: 'gruppo', hostOrgId: parent.hostOrgId, parentGroupId: parentId, members: 1, policy });
        directory.memberships.push({ personId: persona, scope: { type: 'group', id }, role: 'coordinatore', status: 'attiva' });
        log({ actorId: persona, kind: 'membership', scopeIds: [parentId, id], text: `ha creato il sottogruppo ${name} in ${nameOf(parentId)}` });
        bump();
        return id;
      },
      links,
      addLink: (l) => {
        log({ actorId: persona, kind: 'collegamento', objectId: l.id, subjects: l.grants.map((g) => g.subject.id), scopeIds: grantScopes(l.homeScope.id, l.grants), text: `ha aggiunto il collegamento «${l.title}» per ${l.grants.map(subjLabel).join(', ') || 'nessuno'}` });
        setLinks((x) => [...x, l]);
      },
      removeLink: (id) => {
        const l = linksRef.current.find((x) => x.id === id);
        if (l) log({ actorId: persona, kind: 'collegamento', objectId: id, scopeIds: grantScopes(l.homeScope.id, l.grants), text: `ha rimosso il collegamento «${l.title}»` });
        setLinks((x) => x.filter((y) => y.id !== id));
        return l;
      },
      restoreLink: (l) => {
        log({ actorId: persona, kind: 'collegamento', objectId: l.id, scopeIds: grantScopes(l.homeScope.id, l.grants), text: `ha ripristinato il collegamento «${l.title}»` });
        setLinks((x) => (x.some((y) => y.id === l.id) ? x : [...x, l]));
      },
      addLinkGrant: (id, g) => {
        const l = linksRef.current.find((x) => x.id === id);
        if (l) log({ actorId: persona, kind: 'collegamento', objectId: id, subjects: [g.subject.id], scopeIds: grantScopes(l.homeScope.id, [g]), text: `ha mostrato il collegamento «${l.title}» anche a ${subjLabel(g)}` });
        setLinks((x) => x.map((y) => (y.id === id ? { ...y, grants: [...y.grants, g] } : y)));
      },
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
        log({ actorId: persona, kind: 'membership', scopeIds: [groupId], personId, text: `ha invitato ${nameOf(personId)} in ${nameOf(groupId)}` });
        bump();
      },
      withdrawInvite: (groupId, personId) => {
        const ms = directory.memberships;
        const i = ms.findIndex((m) => m.personId === personId && m.scope.id === groupId && m.status === 'invitato');
        if (i >= 0) {
          ms.splice(i, 1);
          log({ actorId: persona, kind: 'membership', scopeIds: [groupId], personId, text: `ha ritirato l’invito a ${nameOf(personId)} in ${nameOf(groupId)}` });
          bump();
        }
      },
      respondInvite: (groupId, accept) => {
        const ms = directory.memberships;
        const i = ms.findIndex((m) => m.personId === persona && m.scope.id === groupId && m.status === 'invitato');
        if (i < 0) return;
        if (accept) ms[i] = { ...ms[i], status: 'attiva' }; else ms.splice(i, 1);
        log({ actorId: persona, kind: 'membership', scopeIds: [groupId], personId: persona, text: `ha ${accept ? 'accettato' : 'rifiutato'} l’invito in ${nameOf(groupId)}` });
        bump();
      },
      restoreMembership: (m) => {
        const ms = directory.memberships;
        const i = ms.findIndex((x) => x.personId === m.personId && x.scope.id === m.scope.id);
        if (i >= 0) ms.splice(i, 1);
        ms.push(m);
        log({ actorId: persona, kind: 'membership', scopeIds: [m.scope.id], personId: m.personId, text: `ha annullato l’ultima modifica: ${nameOf(m.personId)} torna «${m.status}» in ${nameOf(m.scope.id)}` });
        bump();
      },
      audit,
      deletion: deletions[persona],
      requestDeletion: () => setDeletions((x) => ({ ...x, [persona]: { requestedAt: NOW.toISOString(), scheduledFor: addDays(NOW.toISOString(), COOLING_OFF_DAYS) } })),
      cancelDeletion: () => setDeletions((x) => ({ ...x, [persona]: undefined })),
      dms,
      sendDm: (toId, text) => {
        setDms((x) => [...x, { id: `dm${Date.now().toString(36)}`, fromId: persona, toId, text, at: new Date().toISOString() }]);
        // Rispondere chiude la conversazione tra quelle da gestire.
        setDoneByPersona((x) => ({ ...x, [persona]: [...new Set([...(x[persona] ?? []), dmKey(toId)])] }));
      },
      blocks,
      blockPerson: (id) => setBlocks((x) => (x.some((b) => b.blockerId === persona && b.blockedId === id) ? x : [...x, { blockerId: persona, blockedId: id, at: new Date().toISOString() }])),
      unblockPerson: (id) => setBlocks((x) => x.filter((b) => !(b.blockerId === persona && b.blockedId === id))),
      reports,
      reportPerson: (r) => setReports((x) => [...x, { ...r, id: `r${x.length + 1}`, at: new Date().toISOString(), reporterId: persona }]),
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
        log({ actorId: persona, kind: 'contenuto', objectId: id, subjects: d.grants.map((g) => g.subject.id), scopeIds: grantScopes(d.homeScope.id, d.grants), personId: grantPeople(d.grants)[0],
          text: `ha creato «${d.title}» in ${nameOf(d.homeScope.id)}, visibile a ${d.grants.map(subjLabel).join(', ') || 'solo chi l’ha creato'}` });
        if (d.kind === 'evento') setRsvpByPersona((x) => ({ ...x, [persona]: { ...(x[persona] ?? {}), [id]: 'si' } }));
        return id;
      },
      removeContent: (id) => {
        for (const list of [events, tasks, messages] as { objectId: string }[][]) {
          for (let i = list.length - 1; i >= 0; i--) if (list[i].objectId === id) list.splice(i, 1);
        }
        delete descriptions[id];
        const o = objectsRef.current.get(id);
        if (o) log({ actorId: persona, kind: 'contenuto', objectId: id, scopeIds: grantScopes(o.homeScope.id, o.grants), text: `ha annullato la creazione di «${o.title}»` });
        setObjects((m) => { const n = new Map(m); n.delete(id); return n; });
      },
    };
  }, [persona, demoState, objects, statuses, rsvpByPersona, doneByPersona, favs, onboarding, toast, notify, extraMessages, rev, bump, links, profiles, createRequest, audit, log, deletions, dms, blocks, reports]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useApp() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useApp fuori da AppProvider');
  return v;
}
