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

/** in_attesa = la persona ha chiesto; invitato = chi coordina ha invitato. Nessuno dei due concede nulla. */
export type MembershipStatus = 'attiva' | 'in_attesa' | 'sospesa' | 'invitato';

export interface Membership {
  personId: string;
  /** Organizzazione o gruppo. */
  scope: { type: 'org' | 'group'; id: string };
  role: Role;
  status: MembershipStatus;
  /** Solo per gli inviti: chi ha invitato, quando e con quale messaggio. */
  invite?: { by: string; at: string; note?: string };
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

/* ---------- Collegamenti esterni ---------- */

/** Famiglie di servizi riconosciute dall'indirizzo. Il riconoscimento è solo una comodità: non concede nulla. */
export type LinkService = 'archivio' | 'social' | 'riunione' | 'modulo' | 'chat' | 'sito';

/**
 * Collegamento esterno (cartella Drive, profilo social, stanza di videochiamata…).
 * È un oggetto come gli altri: ha un proprietario e concessioni, quindi passa
 * dallo stesso motore di autorizzazione. Un collegamento, molti spazi: per
 * mostrarlo altrove si aggiunge una concessione, non una copia.
 */
export interface LinkItem {
  id: string;
  url: string;
  title: string;
  note?: string;
  service: LinkService;
  ownerId: string;
  homeScope: { type: 'org' | 'group'; id: string };
  grants: Grant[];
}

/* ---------- Profilo personale ---------- */

/** Chi può vedere un campo del profilo. Il nome è sempre visibile a chi può vederti in uno spazio. */
export type ProfileAudience = 'spazi' | 'coordinatori' | 'solo_io';

export interface Profile {
  personId: string;
  displayName: string;
  pronouns?: string;
  bio?: string;
  skills: string[];
  availability: string[];
  phone?: string;
  contactPref: 'ora' | 'email' | 'telefono';
  /** Chi può iniziare una conversazione diretta (B-30). «solo_io» = nessuno; a chi ti ha scritto rispondi sempre. Predefinito: 'spazi'. */
  messagesFrom?: ProfileAudience;
  links: { id: string; url: string; label: string }[];
  visibility: { bio: ProfileAudience; skills: ProfileAudience; availability: ProfileAudience; phone: ProfileAudience; links: ProfileAudience };
}
