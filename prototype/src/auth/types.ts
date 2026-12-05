/**
 * Modello di dominio del prototipo.
 * Tutti i dati sono sintetici. Le regole di autorizzazione qui modellate
 * sono una SIMULAZIONE didattica: in produzione vanno applicate lato
 * database (es. Postgres RLS) e mai affidate al frontend.
 */

export type OrgLevel = 'nazionale' | 'regionale' | 'provinciale' | 'comunale' | 'circolo';

export interface Org {
  id: string;
  name: string;
  level: OrgLevel;
  parentId: string | null;
  /** Numero sintetico di persone iscritte (per stime di pubblico). */
  members: number;
}

export type GroupKind = 'gruppo' | 'progetto';

export type Role = 'iscritto' | 'volontario' | 'collaboratore' | 'coordinatore' | 'amministratore';
export const ROLES: Role[] = ['iscritto', 'volontario', 'collaboratore', 'coordinatore', 'amministratore'];

/** Come si entra in un gruppo quando nessuna regola si applica. */
export type JoinMode = 'aperto' | 'su_richiesta' | 'su_invito';

/**
 * Regola di ingresso, decisa da chi coordina il gruppo che RICEVE le persone
 * (nessuno spazio superiore può imporla dall'alto).
 *  - diretto: chi soddisfa la regola entra con un tocco, senza approvazione;
 *  - automatico: chi soddisfa la regola è membro finché la soddisfa (membership derivata, revoca dinamica).
 */
export interface JoinRule {
  id: string;
  from: { type: 'org'; id: string; includeDescendants: boolean } | { type: 'group'; id: string };
  /** Ruolo minimo richiesto nello spazio di provenienza. */
  minRole?: Role;
  effect: 'diretto' | 'automatico';
  /** Ruolo con cui si entra nel gruppo. */
  role: Role;
}

export interface JoinPolicy { mode: JoinMode; rules: JoinRule[] }

export interface Group {
  id: string;
  name: string;
  kind: GroupKind;
  /** Organizzazione che ospita il gruppo; i membri possono venire da organizzazioni diverse. */
  hostOrgId: string;
  /** Gruppo genitore, per i sottogruppi (profondità massima 2). */
  parentGroupId?: string;
  members: number;
  policy: JoinPolicy;
}

export type MembershipStatus = 'attiva' | 'in_attesa' | 'sospesa';

export interface Membership {
  personId: string;
  /** Organizzazione o gruppo. */
  scope: { type: 'org' | 'group'; id: string };
  role: Role;
  status: MembershipStatus;
}

/** Membership effettiva: diretta, oppure derivata da una regola automatica. */
export interface EffectiveMembership extends Membership {
  derived?: { groupId: string; ruleId: string; sourceId: string };
}

export interface Person {
  id: string;
  name: string;
  initials: string;
}

/** Diritti ordinati dal più debole al più forte. */
export const RIGHTS = ['lettura', 'commento', 'modifica', 'gestione'] as const;
export type Right = (typeof RIGHTS)[number];

export type Subject =
  | { type: 'org'; id: string; includeDescendants: boolean }
  | { type: 'group'; id: string }
  | { type: 'person'; id: string };

export interface Grant {
  subject: Subject;
  right: Right;
}

export type ObjectKind = 'evento' | 'attivita' | 'documento' | 'discussione' | 'progetto';

export interface SharedObject {
  id: string;
  kind: ObjectKind;
  title: string;
  ownerId: string;
  grants: Grant[];
  /** Contesto principale in cui l'oggetto è nato (solo informativo, non concede diritti). */
  homeScope: { type: 'org' | 'group'; id: string };
}

export interface Directory {
  orgs: Org[];
  groups: Group[];
  people: Person[];
  memberships: Membership[];
}
