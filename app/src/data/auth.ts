// Motore di autorizzazione DIMOSTRATIVO.
// Riproduce nel browser la stessa logica prevista lato database (vedi
// supabase/proposal/0001_schema.sql, funzione ora.item_access). Nel prodotto
// reale il client non decide nulla: riceve solo ciò che il server autorizza.
import { ACCESS_ORDER, type Access, type DB, type Grant, type ID, type Item, type Role, type Space } from './types'

export function spaceById(db: DB, id: ID): Space | undefined {
  return db.spaces.find((s) => s.id === id)
}

/** Catena dalla radice allo spazio (incluso). */
export function lineage(db: DB, id: ID): Space[] {
  const out: Space[] = []
  let cur = spaceById(db, id)
  while (cur) {
    out.unshift(cur)
    cur = cur.parentId ? spaceById(db, cur.parentId) : undefined
  }
  return out
}

export function isWithin(db: DB, spaceId: ID, ancestorId: ID): boolean {
  return lineage(db, spaceId).some((s) => s.id === ancestorId)
}

export function descendants(db: DB, id: ID): Space[] {
  return db.spaces.filter((s) => s.id !== id && isWithin(db, s.id, id))
}

export function roleIn(db: DB, personId: ID, spaceId: ID): Role | undefined {
  return db.memberships.find((m) => m.personId === personId && m.spaceId === spaceId)?.role
}

export function mySpaces(db: DB, personId: ID): Space[] {
  const ids = new Set(db.memberships.filter((m) => m.personId === personId).map((m) => m.spaceId))
  return db.spaces.filter((s) => ids.has(s.id))
}

export function membersOf(db: DB, spaceId: ID) {
  return db.memberships.filter((m) => m.spaceId === spaceId)
}

const rank = (a: Access) => ACCESS_ORDER.indexOf(a)
export const atLeast = (have: Access | null, need: Access) => have !== null && rank(have) >= rank(need)
const max = (a: Access | null, b: Access): Access => (a === null || rank(b) > rank(a) ? b : a)

function grantMatches(db: DB, personId: ID, g: Grant): boolean {
  if (g.target.type === 'person') return g.target.id === personId
  return db.memberships.some(
    (m) => m.personId === personId && (m.spaceId === g.target.id || (g.includeDescendants && isWithin(db, m.spaceId, g.target.id))),
  )
}

/**
 * Accesso effettivo: il massimo tra le concessioni che corrispondono alla persona.
 * Nessuna concessione → nessun accesso (default deny). Essere amministratore o
 * coordinatore di uno spazio superiore NON dà accesso ai contenuti: serve una
 * concessione esplicita.
 */
export function accessTo(db: DB, personId: ID, item: Item): Access | null {
  let level: Access | null = null
  if (item.authorId === personId) level = 'gestisce'
  for (const g of item.grants) if (grantMatches(db, personId, g)) level = max(level, g.access)
  // Chi è assegnatario o approvatore deve poter almeno commentare.
  if (item.task?.assigneeIds.includes(personId) || item.request?.approverIds.includes(personId)) level = max(level, 'commenta')
  return level
}

export const canSee = (db: DB, personId: ID, item: Item) => accessTo(db, personId, item) !== null

/** Persone che vedrebbero un contenuto con queste concessioni: anteprima della portata. */
export function reach(db: DB, grants: Grant[]): Set<ID> {
  const out = new Set<ID>()
  for (const p of db.people) if (grants.some((g) => grantMatches(db, p.id, g))) out.add(p.id)
  return out
}

/** Gli spazi in cui un contenuto compare: un oggetto, più contesti. */
export function contextsOf(db: DB, item: Item): Space[] {
  const ids = new Set<ID>([item.homeSpaceId])
  for (const g of item.grants) if (g.target.type === 'space') ids.add(g.target.id)
  return [...ids].map((id) => spaceById(db, id)).filter((s): s is Space => !!s)
}

/** Può prendere in carico una richiesta indirizzata a un gruppo? */
export function canClaim(db: DB, personId: ID, item: Item): boolean {
  const to = item.request?.toSpaceId
  if (!to || item.request?.claimedBy || item.request?.status !== 'in_attesa') return false
  const r = roleIn(db, personId, to)
  return r === 'collaboratore' || r === 'coordinatore'
}

export function canManageMembers(db: DB, personId: ID, spaceId: ID): boolean {
  return lineage(db, spaceId).some((s) => roleIn(db, personId, s.id) === 'amministratore')
}

export function canSeeAnalytics(db: DB, personId: ID, spaceId: ID): boolean {
  return lineage(db, spaceId).some((s) => {
    const r = roleIn(db, personId, s.id)
    return r === 'coordinatore' || r === 'amministratore'
  })
}

/** Soglia minima per mostrare un dato aggregato: sotto, il dato non si mostra. */
export const K_ANONYMITY = 5
