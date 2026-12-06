import { RIGHTS, ROLES, type Directory, type EffectiveMembership, type Grant, type JoinRule, type Membership, type Right, type Role, type SharedObject, type Subject } from './types';

/** Qualsiasi cosa protetta da concessioni: oggetti di lavoro e collegamenti esterni. */
export type Guarded = Pick<SharedObject, 'ownerId' | 'grants'>;

/**
 * Motore di autorizzazione SIMULATO.
 *
 * Principi (da CLAUDE.md):
 * - default deny: senza una concessione esplicita l'accesso è negato;
 * - visibilità additiva: più destinatari si sommano, vince il diritto più alto;
 * - nessuna eredità indiscriminata dall'alto: un'organizzazione include i
 *   discendenti solo se la concessione lo dichiara (includeDescendants);
 * - revoca dinamica: le membership sospese o in attesa non concedono nulla,
 *   e il calcolo avviene a ogni richiesta, senza cache di diritti.
 *
 * In produzione questa logica deve vivere nel database (policy RLS +
 * funzioni SECURITY DEFINER) e valere per chat, ricerca, calendario,
 * allegati, notifiche e analytics. Il frontend la usa solo per spiegare.
 */

export const rank = (r: Right): number => RIGHTS.indexOf(r);
export const maxRight = (a: Right | null, b: Right | null): Right | null => {
  if (a === null) return b;
  if (b === null) return a;
  return rank(a) >= rank(b) ? a : b;
};

export function ancestorsOf(dir: Directory, orgId: string): string[] {
  const out: string[] = [];
  let cur = dir.orgs.find((o) => o.id === orgId);
  while (cur && cur.parentId) {
    out.push(cur.parentId);
    cur = dir.orgs.find((o) => o.id === cur!.parentId);
  }
  return out;
}

export function descendantsOf(dir: Directory, orgId: string): string[] {
  const out: string[] = [];
  const walk = (id: string) => {
    for (const o of dir.orgs) {
      if (o.parentId === id) {
        out.push(o.id);
        walk(o.id);
      }
    }
  };
  walk(orgId);
  return out;
}

const roleRank = (r: Role) => ROLES.indexOf(r);

/** La persona soddisfa la regola, date le membership attive già note? */
export function ruleMatches(dir: Directory, rule: JoinRule, active: EffectiveMembership[]): EffectiveMembership | undefined {
  const okRole = (m: EffectiveMembership) => !rule.minRole || roleRank(m.role) >= roleRank(rule.minRole);
  if (rule.from.type === 'group') {
    const gid = rule.from.id;
    return active.find((m) => m.scope.type === 'group' && m.scope.id === gid && okRole(m));
  }
  const allowed = new Set([rule.from.id, ...(rule.from.includeDescendants ? descendantsOf(dir, rule.from.id) : [])]);
  return active.find((m) => m.scope.type === 'org' && allowed.has(m.scope.id) && okRole(m));
}

/**
 * Membership attive, comprese quelle DERIVATE da regole automatiche.
 * Calcolate a ogni richiesta: se la membership di origine termina, termina anche quella derivata.
 * Una membership diretta sospesa o in attesa sul gruppo prevale sulla regola (nessun rientro automatico).
 */
export function membershipsOf(dir: Directory, personId: string): EffectiveMembership[] {
  const own = dir.memberships.filter((m) => m.personId === personId);
  const active: EffectiveMembership[] = own.filter((m) => m.status === 'attiva');
  // Punto fisso con limite: le regole possono concatenarsi (nazionale → locale → sottogruppo).
  for (let pass = 0; pass < 3; pass++) {
    let added = false;
    for (const g of dir.groups) {
      // Un invito non blocca la regola automatica: entrare per regola rende l'invito superfluo.
      if (own.some((m) => m.scope.id === g.id && m.status !== 'invitato') || active.some((m) => m.scope.id === g.id)) continue;
      for (const r of g.policy.rules) {
        if (r.effect !== 'automatico') continue;
        const src = ruleMatches(dir, r, active);
        if (src) {
          active.push({ personId, scope: { type: 'group', id: g.id }, role: r.role, status: 'attiva', derived: { groupId: g.id, ruleId: r.id, sourceId: src.scope.id } });
          added = true;
          break;
        }
      }
    }
    if (!added) break;
  }
  return active;
}

function activeScopes(dir: Directory, personId: string) {
  return membershipsOf(dir, personId);
}

export type JoinOption =
  | { kind: 'membro'; membership: EffectiveMembership }
  | { kind: 'sospeso' }
  | { kind: 'in_attesa' }
  | { kind: 'entra'; rule?: JoinRule; sourceId?: string }
  | { kind: 'richiedi' }
  | { kind: 'invito' }
  | { kind: 'invitato'; by: string; at: string; note?: string; role: Role }
  | { kind: 'non_trovato' };

/** Cosa può fare la persona per entrare in un gruppo. In produzione: funzione SQL, mai solo frontend. */
export function joinOption(dir: Directory, personId: string, groupId: string): JoinOption {
  const g = dir.groups.find((x) => x.id === groupId);
  if (!g) return { kind: 'non_trovato' };
  const direct = dir.memberships.find((m) => m.personId === personId && m.scope.id === groupId);
  if (direct?.status === 'sospesa') return { kind: 'sospeso' };
  if (direct?.status === 'in_attesa') return { kind: 'in_attesa' };
  const active = membershipsOf(dir, personId);
  const mine = active.find((m) => m.scope.id === groupId);
  if (mine) return { kind: 'membro', membership: mine };
  if (direct?.status === 'invitato' && direct.invite) return { kind: 'invitato', ...direct.invite, role: direct.role };
  for (const r of g.policy.rules) {
    if (r.effect !== 'diretto') continue;
    const src = ruleMatches(dir, r, active);
    if (src) return { kind: 'entra', rule: r, sourceId: src.scope.id };
  }
  if (g.policy.mode === 'aperto') return { kind: 'entra' };
  return g.policy.mode === 'su_richiesta' ? { kind: 'richiedi' } : { kind: 'invito' };
}

/** Profondità di un gruppo: 1 = gruppo, 2 = sottogruppo. */
export function groupDepth(dir: Directory, groupId: string): number {
  let d = 1;
  let g = dir.groups.find((x) => x.id === groupId);
  while (g?.parentGroupId) { d++; g = dir.groups.find((x) => x.id === g!.parentGroupId); }
  return d;
}
export const MAX_GROUP_DEPTH = 2;

/** La persona rientra nel soggetto della concessione? */
export function subjectMatches(dir: Directory, personId: string, s: Subject): boolean {
  switch (s.type) {
    case 'person':
      return s.id === personId;
    case 'group':
      return activeScopes(dir, personId).some((m) => m.scope.type === 'group' && m.scope.id === s.id);
    case 'org': {
      const allowed = new Set([s.id, ...(s.includeDescendants ? descendantsOf(dir, s.id) : [])]);
      return activeScopes(dir, personId).some((m) => m.scope.type === 'org' && allowed.has(m.scope.id));
    }
  }
}

export interface Decision {
  right: Right | null;
  /** Concessioni che hanno contribuito, per spiegare il "perché vedo questo". */
  via: Grant[];
  owner: boolean;
}

export function effectiveRight(dir: Directory, personId: string, obj: Guarded): Decision {
  if (obj.ownerId === personId) return { right: 'gestione', via: [], owner: true };
  let right: Right | null = null;
  const via: Grant[] = [];
  for (const g of obj.grants) {
    if (subjectMatches(dir, personId, g.subject)) {
      right = maxRight(right, g.right);
      via.push(g);
    }
  }
  return { right, via, owner: false };
}

export function can(dir: Directory, personId: string, obj: Guarded, needed: Right): boolean {
  const { right } = effectiveRight(dir, personId, obj);
  return right !== null && rank(right) >= rank(needed);
}

/** Filtro da applicare a OGNI elenco: ricerca, inbox, agenda, analytics. */
export function visibleTo<T extends { objectId: string }>(
  dir: Directory,
  personId: string,
  objects: Map<string, SharedObject>,
  items: T[],
): T[] {
  return items.filter((it) => {
    const obj = objects.get(it.objectId);
    return obj ? can(dir, personId, obj, 'lettura') : false; // oggetto sconosciuto: negato
  });
}

/** Persone che otterrebbero accesso con le concessioni date (deduplicate). */
export function audience(dir: Directory, grants: Grant[], ownerId: string) {
  const people = new Map<string, Right>();
  for (const p of dir.people) {
    let r: Right | null = p.id === ownerId ? 'gestione' : null;
    for (const g of grants) if (subjectMatches(dir, p.id, g.subject)) r = maxRight(r, g.right);
    if (r) people.set(p.id, r);
  }
  return people;
}

/**
 * Stima del pubblico basata sui conteggi sintetici delle organizzazioni.
 * Non deduplica le persone con più membership: è indicata come "circa".
 */
export function estimateReach(dir: Directory, grants: Grant[]): number {
  const orgIds = new Set<string>();
  let n = 0;
  for (const g of grants) {
    if (g.subject.type === 'org') {
      const ids = [g.subject.id, ...(g.subject.includeDescendants ? descendantsOf(dir, g.subject.id) : [])];
      for (const id of ids) orgIds.add(id);
    } else if (g.subject.type === 'group') {
      n += dir.groups.find((x) => x.id === g.subject.id)?.members ?? 0;
    } else n += 1;
  }
  for (const id of orgIds) n += dir.orgs.find((o) => o.id === id)?.members ?? 0;
  return n;
}

export type ConflictKind = 'duplicato' | 'sovrapposizione' | 'ampio' | 'proprietario';

export interface Conflict {
  kind: ConflictKind;
  message: string;
  /** Indici delle concessioni coinvolte. */
  grants: number[];
}

const label = (dir: Directory, s: Subject): string => {
  if (s.type === 'org') return dir.orgs.find((o) => o.id === s.id)?.name ?? s.id;
  if (s.type === 'group') return dir.groups.find((g) => g.id === s.id)?.name ?? s.id;
  return dir.people.find((p) => p.id === s.id)?.name ?? s.id;
};

const covers = (dir: Directory, a: Subject, b: Subject): boolean => {
  if (a.type !== 'org' || b.type !== 'org') return false;
  return a.includeDescendants && descendantsOf(dir, a.id).includes(b.id);
};

/**
 * Verifica dei conflitti, da mostrare PRIMA di salvare la condivisione.
 * I conflitti non bloccano: spiegano l'effetto del modello additivo.
 */
export function checkConflicts(dir: Directory, grants: Grant[], ownerId: string): Conflict[] {
  const out: Conflict[] = [];
  grants.forEach((g, i) => {
    if (g.subject.type === 'person' && g.subject.id === ownerId) {
      out.push({ kind: 'proprietario', message: 'La persona proprietaria ha già il diritto di gestione.', grants: [i] });
    }
    grants.forEach((h, j) => {
      if (j <= i) return;
      const same =
        g.subject.type === h.subject.type && g.subject.id === h.subject.id;
      if (same) {
        out.push({
          kind: 'duplicato',
          message: `${label(dir, g.subject)} compare due volte: vale il diritto più alto (${maxRight(g.right, h.right)}).`,
          grants: [i, j],
        });
        return;
      }
      const [wide, narrow, wi, ni] = covers(dir, g.subject, h.subject)
        ? [g, h, i, j]
        : covers(dir, h.subject, g.subject)
          ? [h, g, j, i]
          : [null, null, -1, -1];
      if (wide && narrow && rank(narrow.right) < rank(wide.right)) {
        out.push({
          kind: 'sovrapposizione',
          message: `${label(dir, narrow.subject)} è già inclusa in ${label(dir, wide.subject)} con diritto «${wide.right}»: il diritto più basso «${narrow.right}» non ha effetto.`,
          grants: [wi, ni],
        });
      }
    });
    if (g.subject.type === 'org' && g.subject.includeDescendants) {
      const org = dir.orgs.find((o) => o.id === g.subject.id);
      if (org && (org.level === 'nazionale' || org.level === 'regionale') && rank(g.right) >= rank('modifica')) {
        out.push({
          kind: 'ampio',
          message: `Stai dando «${g.right}» a tutta la rete sotto ${org.name}. Verifica che sia voluto.`,
          grants: [i],
        });
      }
    }
  });
  return out;
}

/* ---------- Profilo: chi vede cosa ---------- */

/** Spazi (org o gruppi) in cui la persona è attiva, diretta o tramite regola. */
const activeScopeIds = (dir: Directory, personId: string) =>
  new Set(membershipsOf(dir, personId).filter((m) => m.status === 'attiva').map((m) => m.scope.id));

/**
 * Un campo del profilo è visibile solo:
 *  - alla persona stessa;
 *  - con 'spazi', a chi condivide con lei almeno uno spazio attivo;
 *  - con 'coordinatori', a chi coordina direttamente uno dei suoi spazi.
 * Nessuna visibilità per eredità dall'alto: chi coordina la provincia non vede i profili dei circoli
 * se non condivide con loro uno spazio.
 */
export function profileFieldVisible(dir: Directory, viewerId: string, ownerId: string, audience: 'spazi' | 'coordinatori' | 'solo_io'): boolean {
  if (viewerId === ownerId) return true;
  if (audience === 'solo_io') return false;
  const ownerScopes = activeScopeIds(dir, ownerId);
  if (audience === 'coordinatori') {
    // Chi chiede di entrare mostra il profilo a chi deve decidere: la richiesta in attesa conta solo per i coordinatori.
    const pending = dir.memberships.filter((m) => m.personId === ownerId && m.status === 'in_attesa').map((m) => m.scope.id);
    const scopes = new Set([...ownerScopes, ...pending]);
    return dir.memberships.some((m) => m.personId === viewerId && m.status === 'attiva' && m.role === 'coordinatore' && scopes.has(m.scope.id));
  }
  const viewerScopes = activeScopeIds(dir, viewerId);
  return [...ownerScopes].some((s) => viewerScopes.has(s));
}

/** Si può aprire il profilo di qualcuno solo se si condivide uno spazio o lo si coordina: altrimenti nemmeno il nome. */
export function canSeeProfile(dir: Directory, viewerId: string, ownerId: string): boolean {
  return profileFieldVisible(dir, viewerId, ownerId, 'spazi') || profileFieldVisible(dir, viewerId, ownerId, 'coordinatori');
}

/* ---------- Trova chi può aiutare ---------- */

export interface HelperQuery { skills: string[]; availability?: string[]; scopeId?: string }
export interface Helper { personId: string; matched: string[]; availability: string[]; scopes: string[] }
type HelperProfile = { skills: string[]; availability: string[]; visibility: { skills: 'spazi' | 'coordinatori' | 'solo_io'; availability: 'spazi' | 'coordinatori' | 'solo_io' } };

/** Spazi che la persona coordina DIRETTAMENTE: l'unico perimetro della ricerca. */
export function coordinatedScopes(dir: Directory, personId: string): string[] {
  return dir.memberships.filter((m) => m.personId === personId && m.status === 'attiva' && m.role === 'coordinatore').map((m) => m.scope.id);
}

/**
 * Chi coordina cerca per competenza SOLO tra chi è attivo nei propri spazi (anche tramite regola),
 * e solo tra chi rende visibili le competenze a chi lo vede. Niente discendenti, niente ricerca di rete,
 * nessuna ricerca senza almeno una competenza (non è un elenco iscritti).
 */
export function findHelpers(dir: Directory, profiles: Record<string, HelperProfile | undefined>, viewerId: string, q: HelperQuery): Helper[] {
  if (q.skills.length === 0) return [];
  const mine = coordinatedScopes(dir, viewerId);
  const scopes = q.scopeId ? mine.filter((s) => s === q.scopeId) : mine;
  if (scopes.length === 0) return [];
  const want = q.skills.map((s) => s.toLowerCase());
  const out: Helper[] = [];
  for (const p of dir.people) {
    if (p.id === viewerId) continue;
    const prof = profiles[p.id];
    if (!prof) continue;
    const inScopes = membershipsOf(dir, p.id).filter((m) => m.status === 'attiva' && scopes.includes(m.scope.id)).map((m) => m.scope.id);
    if (inScopes.length === 0) continue;
    if (!profileFieldVisible(dir, viewerId, p.id, prof.visibility.skills)) continue;
    const matched = prof.skills.filter((s) => want.includes(s.toLowerCase()));
    if (matched.length === 0) continue;
    const availVisible = profileFieldVisible(dir, viewerId, p.id, prof.visibility.availability);
    const availability = availVisible ? prof.availability : [];
    if (q.availability?.length && !q.availability.some((a) => availability.includes(a))) continue;
    out.push({ personId: p.id, matched, availability, scopes: inScopes });
  }
  return out.sort((a, b) => b.matched.length - a.matched.length || a.personId.localeCompare(b.personId));
}

/* ---------- Inviti ---------- */

export type InviteCheck = { ok: true } | { ok: false; reason: 'non_coordini' | 'gia_membro' | 'gia_invitato' | 'ha_chiesto' | 'sospeso' | 'non_visibile' | 'se_stesso' };

/**
 * Chi coordina DIRETTAMENTE un gruppo può invitare una persona che può già vedere (spazio in comune),
 * che non ne fa parte e non ha altre pratiche aperte. Una richiesta in attesa si accetta, non si invita:
 * così non nascono due notifiche per la stessa cosa.
 */
export function canInvite(dir: Directory, inviterId: string, personId: string, groupId: string): InviteCheck {
  if (inviterId === personId) return { ok: false, reason: 'se_stesso' };
  const coord = dir.memberships.some((m) => m.personId === inviterId && m.scope.id === groupId && m.status === 'attiva' && m.role === 'coordinatore');
  if (!coord) return { ok: false, reason: 'non_coordini' };
  const direct = dir.memberships.find((m) => m.personId === personId && m.scope.id === groupId);
  if (direct?.status === 'invitato') return { ok: false, reason: 'gia_invitato' };
  if (direct?.status === 'in_attesa') return { ok: false, reason: 'ha_chiesto' };
  if (direct?.status === 'sospesa') return { ok: false, reason: 'sospeso' };
  if (membershipsOf(dir, personId).some((m) => m.scope.id === groupId)) return { ok: false, reason: 'gia_membro' };
  if (!canSeeProfile(dir, inviterId, personId)) return { ok: false, reason: 'non_visibile' };
  return { ok: true };
}

/** Inviti ricevuti e ancora aperti: compaiono nell'Inbox una volta sola, finché la persona non risponde. */
export function openInvites(dir: Directory, personId: string): Membership[] {
  return dir.memberships.filter((m) => m.personId === personId && m.status === 'invitato' && !!m.invite
    && !membershipsOf(dir, personId).some((x) => x.scope.id === m.scope.id));
}

/* ---------- Creazione di contenuti (B-17) ---------- */

export type CreatableKind = 'evento' | 'attivita' | 'documento' | 'discussione';
export const CREATABLE: CreatableKind[] = ['discussione', 'evento', 'attivita', 'documento'];

/**
 * Ruolo minimo, nello spazio in cui il contenuto nasce, per crearlo.
 * Una discussione la apre chiunque ne faccia parte; un evento finisce nel calendario
 * di tutte le persone dello spazio, quindi lo pubblica chi collabora o coordina.
 * Stessa tabella lato server: authz.min_role_to_create.
 */
export const CREATE_MIN_ROLE: Record<CreatableKind, Role> = {
  discussione: 'iscritto', documento: 'volontario', attivita: 'volontario', evento: 'collaboratore',
};

/** Diritto che ricevono le persone dello spazio: commentare dove serve una risposta, leggere un documento. */
export const BASE_RIGHT: Record<CreatableKind, Right> = {
  discussione: 'commento', evento: 'commento', attivita: 'commento', documento: 'lettura',
};

const activeIn = (dir: Directory, personId: string, scopeId: string) =>
  membershipsOf(dir, personId).find((m) => m.scope.id === scopeId && m.status === 'attiva');

export type CreateCheck = { ok: true } | { ok: false; reason: 'non_membro' | 'ruolo'; minRole?: Role };

/** Si crea solo in uno spazio di cui si fa parte (anche tramite regola), con il ruolo minimo per quel tipo. */
export function canCreateIn(dir: Directory, personId: string, scopeId: string, kind: CreatableKind): CreateCheck {
  const m = activeIn(dir, personId, scopeId);
  if (!m) return { ok: false, reason: 'non_membro' };
  if (ROLES.indexOf(m.role) < ROLES.indexOf(CREATE_MIN_ROLE[kind])) return { ok: false, reason: 'ruolo', minRole: CREATE_MIN_ROLE[kind] };
  return { ok: true };
}

/** Spazi attivi della persona, dal pubblico più piccolo al più grande: il default è sempre il più ristretto. */
export function myActiveScopes(dir: Directory, personId: string): { type: 'org' | 'group'; id: string }[] {
  const size = (s: { type: 'org' | 'group'; id: string }) =>
    s.type === 'org' ? dir.orgs.find((o) => o.id === s.id)?.members ?? 0 : dir.groups.find((g) => g.id === s.id)?.members ?? 0;
  return membershipsOf(dir, personId).filter((m) => m.status === 'attiva').map((m) => m.scope)
    .sort((a, b) => size(a) - size(b) || a.id.localeCompare(b.id));
}

/**
 * Dove nasce un nuovo contenuto se la persona non sceglie:
 *  1. lo spazio da cui parte, se ne fa parte (anche se per quel tipo non ha il ruolo: l'interfaccia lo spiega);
 *  2. altrimenti lo spazio più piccolo in cui può crearlo.
 * Mai «tutta la rete»: un'organizzazione con discendenti non li include per default.
 */
export function defaultCreateScope(dir: Directory, personId: string, kind: CreatableKind, fromScopeId?: string): string | undefined {
  if (fromScopeId && activeIn(dir, personId, fromScopeId)) return fromScopeId;
  const mine = myActiveScopes(dir, personId);
  return mine.find((s) => canCreateIn(dir, personId, s.id, kind).ok)?.id ?? mine[0]?.id;
}

export type CreateAudience = 'spazio' | 'discendenti' | 'privato';

/**
 * Concessioni iniziali di un nuovo contenuto. 'privato' = solo chi lo crea (e chi è assegnato).
 * 'discendenti' vale solo per le organizzazioni ed è sempre una scelta esplicita.
 */
export function grantsForNew(
  dir: Directory, scope: { type: 'org' | 'group'; id: string }, kind: CreatableKind, aud: CreateAudience, people: string[] = [],
): Grant[] {
  const out: Grant[] = [];
  const right = BASE_RIGHT[kind];
  if (aud !== 'privato') {
    out.push(scope.type === 'org'
      ? { subject: { type: 'org', id: scope.id, includeDescendants: aud === 'discendenti' && descendantsOf(dir, scope.id).length > 0 }, right }
      : { subject: { type: 'group', id: scope.id }, right });
  }
  for (const p of people) out.push({ subject: { type: 'person', id: p }, right: kind === 'attivita' ? 'modifica' : right });
  return out;
}

/* ---------- Chi ha accesso e perché (B-28) ---------- */

/** Chi coordina DIRETTAMENTE almeno uno degli spazi (stessa regola di authz.coordinates_any). */
export function coordinatesAny(dir: Directory, personId: string, scopeIds: string[]): boolean {
  return dir.memberships.some((m) => m.personId === personId && m.status === 'attiva' && m.role === 'coordinatore' && scopeIds.includes(m.scope.id));
}

export type MembershipExplanation =
  | { kind: 'diretta'; role: Role }
  | { kind: 'automatica'; role: Role; ruleId: string; sourceId: string }
  | { kind: 'in_attesa' | 'invitato' | 'sospesa'; role: Role }
  | { kind: 'nessuna' };

/** Perché una persona fa (o non fa) parte di uno spazio. Una riga diretta non attiva prevale su tutto: spiega il blocco. */
export function explainMembership(dir: Directory, personId: string, scopeId: string): MembershipExplanation {
  const eff = membershipsOf(dir, personId).find((m) => m.scope.id === scopeId);
  if (eff?.derived) return { kind: 'automatica', role: eff.role, ruleId: eff.derived.ruleId, sourceId: eff.derived.sourceId };
  if (eff) return { kind: 'diretta', role: eff.role };
  const own = dir.memberships.find((m) => m.personId === personId && m.scope.id === scopeId);
  if (own && own.status !== 'attiva') return { kind: own.status, role: own.role };
  return { kind: 'nessuna' };
}

/**
 * Persone di cui chi coordina uno spazio può chiedere la spiegazione: chi ne fa parte (anche per regola),
 * chi ha una pratica aperta (richiesta, invito, sospensione) e chi ha una concessione personale su un contenuto dello spazio.
 * Mai l'intera rete: la spiegazione resta nel perimetro dello spazio.
 */
export function explainablePeople(dir: Directory, scopeId: string, objects: Guarded[] = []): string[] {
  const ids = new Set<string>();
  for (const p of dir.people) {
    if (membershipsOf(dir, p.id).some((m) => m.scope.id === scopeId)) ids.add(p.id);
  }
  for (const m of dir.memberships) if (m.scope.id === scopeId) ids.add(m.personId);
  for (const o of objects) for (const g of o.grants) if (g.subject.type === 'person') ids.add(g.subject.id);
  return [...ids];
}
