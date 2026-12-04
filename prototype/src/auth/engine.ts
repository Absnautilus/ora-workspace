import { RIGHTS, type Directory, type Grant, type Right, type SharedObject, type Subject } from './types';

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

function activeScopes(dir: Directory, personId: string) {
  return dir.memberships.filter((m) => m.personId === personId && m.status === 'attiva');
}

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

export function effectiveRight(dir: Directory, personId: string, obj: SharedObject): Decision {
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

export function can(dir: Directory, personId: string, obj: SharedObject, needed: Right): boolean {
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
