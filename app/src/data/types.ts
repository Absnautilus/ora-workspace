// Modello di dominio. Ogni contenuto è un unico oggetto (Item) che può
// comparire in più contesti grazie alle concessioni (Grant): non esistono copie.

export type ID = string

export interface Person {
  id: ID
  name: string
  initials: string
}

/** Tre soli tipi di spazio: la struttura territoriale, i gruppi, i progetti. */
export type SpaceKind = 'territorio' | 'gruppo' | 'progetto'
export type TerritoryLevel = 'nazionale' | 'regionale' | 'provinciale' | 'comunale' | 'circolo'

export interface Space {
  id: ID
  name: string
  kind: SpaceKind
  level?: TerritoryLevel
  parentId?: ID
  description: string
  /** Spazi coinvolti in un progetto o gruppo trasversale (collaborazione intergruppo). */
  involves?: ID[]
  /** Numero (fittizio) di iscritti diretti, per stimare la portata. */
  headcount: number
}

export type Role = 'iscritto' | 'collaboratore' | 'coordinatore' | 'amministratore'

export interface Membership {
  personId: ID
  spaceId: ID
  role: Role
}

/** Livelli cumulativi: ciascuno include i precedenti. */
export type Access = 'vede' | 'commenta' | 'modifica' | 'gestisce'
export const ACCESS_ORDER: Access[] = ['vede', 'commenta', 'modifica', 'gestisce']

export interface Grant {
  target: { type: 'space' | 'person'; id: ID }
  access: Access
  /** Solo per territori: estende alle strutture sottostanti. Mai implicito. */
  includeDescendants?: boolean
}

export type ItemKind = 'avviso' | 'evento' | 'attivita' | 'richiesta' | 'documento' | 'decisione'

export interface Message {
  id: ID
  authorId: ID
  at: string
  text: string
}

export interface FileRef {
  name: string
  size: string
  version: number
}

export type Rsvp = 'si' | 'no' | 'forse'
export type TaskStatus = 'da_fare' | 'in_corso' | 'in_revisione' | 'fatto'
export type RequestStatus = 'in_attesa' | 'approvata' | 'respinta'

export interface Item {
  id: ID
  kind: ItemKind
  title: string
  body: string
  authorId: ID
  createdAt: string
  /** Spazio di origine: dove l'oggetto "vive". Gli altri contesti derivano dalle concessioni. */
  homeSpaceId: ID
  grants: Grant[]
  event?: { start: string; end: string; place: string; rsvp: Record<ID, Rsvp> }
  task?: { assigneeIds: ID[]; due: string; status: TaskStatus }
  request?: {
    approverIds: ID[]
    /** Richiesta intergruppo: indirizzata a uno spazio che deve prenderla in carico. */
    toSpaceId?: ID
    claimedBy?: ID
    status: RequestStatus
    due: string
    relatedItemId?: ID
    outcomeNote?: string
  }
  decision?: { date: string; bySpaceId: ID; sourceItemId?: ID }
  files?: FileRef[]
  thread: Message[]
  followers: ID[]
  readBy: ID[]
}

export interface Conversation {
  id: ID
  kind: 'diretta' | 'spazio'
  title?: string
  spaceId?: ID
  participantIds: ID[]
  messages: Message[]
  readBy: Record<ID, number>
}

export type NotifyMode = 'essenziali' | 'riepilogo' | 'tutto'

export interface AuditEntry {
  id: ID
  at: string
  actorId: ID
  spaceId: ID
  action: string
}

export interface DB {
  people: Person[]
  spaces: Space[]
  memberships: Membership[]
  items: Item[]
  conversations: Conversation[]
  notify: Record<ID, NotifyMode>
  onboarded: Record<ID, boolean>
  audit: AuditEntry[]
}
