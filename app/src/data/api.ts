// API simulata. Sostituibile con Supabase senza toccare i componenti: i
// componenti usano solo gli hook di queries.ts.
// Ogni operazione ricontrolla i permessi "lato server" (qui simulato) e
// restituisce SOLO dati autorizzati per la persona.
import { accessTo, atLeast, canClaim, canManageMembers, canSee, isWithin, mySpaces, roleIn } from './auth'
import { DEMO_NOW, seed } from './seed'
import type { Access, DB, Grant, ID, Item, ItemKind, NotifyMode, Role, Rsvp, TaskStatus } from './types'

const KEY = 'ora-demo-db-v1'
let db: DB = load()

function load(): DB {
  try {
    const raw = sessionStorage.getItem(KEY)
    if (raw) return JSON.parse(raw) as DB
  } catch {
    /* sessionStorage non disponibile: si usa la memoria */
  }
  return seed()
}
function save() {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(db))
  } catch {
    /* ignora */
  }
}

export function resetDemo() {
  db = seed()
  save()
}

// --- Controlli della demo (rete lenta, errori) ---
export const demoNet = { slow: false, failNext: false }

export class ApiError extends Error {}

async function latency() {
  await new Promise((r) => setTimeout(r, demoNet.slow ? 1600 : 220))
  if (demoNet.failNext) {
    demoNet.failNext = false
    throw new ApiError('Connessione non riuscita. Nessun dato è andato perso.')
  }
}

let seq = 100
const uid = (p: string) => `${p}-${Date.now().toString(36)}-${seq++}`
const nowIso = () => {
  // L'orologio della demo avanza a partire da DEMO_NOW.
  const d = new Date(DEMO_NOW.getTime() + (performance.now() % 3_600_000))
  return d.toISOString().slice(0, 19)
}

/** Istantanea filtrata: ciò che il server restituirebbe a questa persona. */
export interface Snapshot extends DB {
  me: ID
}

export async function fetchWorkspace(me: ID): Promise<Snapshot> {
  await latency()
  const spacesMine = new Set(mySpaces(db, me).map((s) => s.id))
  const items = db.items.filter((i) => canSee(db, me, i))
  const conversations = db.conversations.filter((c) =>
    c.kind === 'diretta' ? c.participantIds.includes(me) : c.spaceId !== undefined && spacesMine.has(c.spaceId),
  )
  // Minimizzazione: persone visibili = chi condivide almeno uno spazio con me
  // + referenti (coordinatori) delle strutture, che sono contatti pubblici interni.
  const visiblePeople = new Set<ID>([me])
  for (const m of db.memberships) {
    if (spacesMine.has(m.spaceId) || m.role === 'coordinatore') visiblePeople.add(m.personId)
  }
  for (const i of items) {
    visiblePeople.add(i.authorId)
    i.task?.assigneeIds.forEach((p) => visiblePeople.add(p))
    i.thread.forEach((m) => visiblePeople.add(m.authorId))
  }
  const memberships = db.memberships.filter(
    (m) => spacesMine.has(m.spaceId) || m.role === 'coordinatore' || canManageMembers(db, me, m.spaceId),
  )
  // L'audit è visibile solo agli amministratori dello spazio.
  const audit = db.audit.filter((a) => canManageMembers(db, me, a.spaceId))
  return structuredClone({
    me,
    people: db.people.filter((p) => visiblePeople.has(p.id)),
    spaces: db.spaces,
    memberships,
    items,
    conversations,
    notify: { [me]: db.notify[me] ?? 'essenziali' },
    onboarded: { [me]: db.onboarded[me] ?? true },
    audit,
  })
}

// --- Mutazioni ---
export type Action =
  | { type: 'rsvp'; itemId: ID; value: Rsvp | null }
  | { type: 'taskStatus'; itemId: ID; status: TaskStatus }
  | { type: 'submitForReview'; itemId: ID; approverId: ID; note: string }
  | { type: 'decide'; itemId: ID; approve: boolean; note: string; logDecision: boolean }
  | { type: 'claim'; itemId: ID }
  | { type: 'comment'; itemId: ID; text: string }
  | { type: 'message'; conversationId: ID; text: string }
  | { type: 'readConversation'; conversationId: ID }
  | { type: 'read'; itemId: ID }
  | { type: 'follow'; itemId: ID; on: boolean }
  | { type: 'create'; draft: Draft }
  | { type: 'notify'; mode: NotifyMode }
  | { type: 'onboarded' }
  | { type: 'setRole'; spaceId: ID; personId: ID; role: Role }
  | { type: 'revoke'; spaceId: ID; personId: ID }
  | { type: 'uploadVersion'; itemId: ID }

export interface Draft {
  kind: ItemKind
  title: string
  body: string
  homeSpaceId: ID
  grants: Grant[]
  start?: string
  end?: string
  place?: string
  due?: string
  assigneeIds?: ID[]
  approverIds?: ID[]
}

function item(id: ID): Item {
  const it = db.items.find((i) => i.id === id)
  if (!it) throw new ApiError('Contenuto non trovato.')
  return it
}
function need(me: ID, it: Item, level: Access) {
  // Un contenuto non visibile risulta "non trovato": non si rivela che esiste.
  const a = accessTo(db, me, it)
  if (a === null) throw new ApiError('Contenuto non trovato.')
  if (!atLeast(a, level)) throw new ApiError('Non hai i permessi per questa operazione.')
}
const nameOf = (id: ID) => db.people.find((p) => p.id === id)?.name ?? 'Persona'

export async function mutate(me: ID, a: Action): Promise<{ id?: ID }> {
  await latency()
  const at = nowIso()
  switch (a.type) {
    case 'rsvp': {
      const it = item(a.itemId)
      need(me, it, 'vede')
      if (!it.event) throw new ApiError('Non è un evento.')
      if (a.value === null) delete it.event.rsvp[me]
      else it.event.rsvp[me] = a.value
      break
    }
    case 'taskStatus': {
      const it = item(a.itemId)
      if (!it.task) throw new ApiError('Non è un\'attività.')
      if (!it.task.assigneeIds.includes(me)) need(me, it, 'modifica')
      it.task.status = a.status
      break
    }
    case 'submitForReview': {
      const it = item(a.itemId)
      if (!it.task) throw new ApiError('Non è un\'attività.')
      if (!it.task.assigneeIds.includes(me)) need(me, it, 'modifica')
      it.task.status = 'in_revisione'
      const req: Item = {
        id: uid('i'),
        kind: 'richiesta',
        title: `Revisione: ${it.title}`,
        body: a.note || 'Pronta per la revisione.',
        authorId: me,
        createdAt: at,
        homeSpaceId: it.homeSpaceId,
        // La richiesta eredita il pubblico dell'attività, non lo allarga.
        grants: it.grants.map((g) => ({ ...g, access: g.access === 'vede' ? 'vede' : 'commenta' })),
        request: { approverIds: [a.approverId], status: 'in_attesa', due: it.task.due, relatedItemId: it.id },
        files: it.files,
        thread: [],
        followers: [me, a.approverId],
        readBy: [me],
      }
      db.items.unshift(req)
      it.thread.push({ id: uid('m'), authorId: me, at, text: `Ho inviato la versione ${it.files?.at(-1)?.version ?? 1} in revisione a ${nameOf(a.approverId)}.` })
      save()
      return { id: req.id }
    }
    case 'decide': {
      const it = item(a.itemId)
      if (!it.request || !it.request.approverIds.includes(me)) throw new ApiError('Solo chi approva può decidere.')
      if (it.request.status !== 'in_attesa') throw new ApiError('Questa richiesta è già stata decisa.')
      it.request.status = a.approve ? 'approvata' : 'respinta'
      it.request.outcomeNote = a.note
      it.thread.push({ id: uid('m'), authorId: me, at, text: `${a.approve ? 'Approvata' : 'Respinta'}${a.note ? `: ${a.note}` : '.'}` })
      const related = it.request.relatedItemId ? db.items.find((i) => i.id === it.request!.relatedItemId) : undefined
      if (related?.task) related.task.status = a.approve ? 'fatto' : 'in_corso'
      if (a.approve && a.logDecision) {
        const dec: Item = {
          id: uid('i'),
          kind: 'decisione',
          title: it.title.replace(/^Revisione: /, 'Approvata: '),
          body: a.note || it.body,
          authorId: me,
          createdAt: at,
          homeSpaceId: it.homeSpaceId,
          grants: it.grants.map((g) => ({ ...g, access: 'vede' as Access })),
          decision: { date: at.slice(0, 10), bySpaceId: it.homeSpaceId, sourceItemId: it.id },
          thread: [],
          followers: [],
          readBy: [me],
        }
        db.items.unshift(dec)
      }
      break
    }
    case 'claim': {
      const it = item(a.itemId)
      if (!canClaim(db, me, it)) throw new ApiError('Non puoi prendere in carico questa richiesta.')
      it.request!.claimedBy = me
      it.thread.push({ id: uid('m'), authorId: me, at, text: 'Presa in carico.' })
      break
    }
    case 'comment': {
      const it = item(a.itemId)
      need(me, it, 'commenta')
      const text = a.text.trim()
      if (!text) throw new ApiError('Il messaggio è vuoto.')
      it.thread.push({ id: uid('m'), authorId: me, at, text })
      if (!it.followers.includes(me)) it.followers.push(me)
      break
    }
    case 'message': {
      const c = db.conversations.find((x) => x.id === a.conversationId)
      const allowed = c && (c.kind === 'diretta' ? c.participantIds.includes(me) : !!c.spaceId && !!roleIn(db, me, c.spaceId))
      if (!c || !allowed) throw new ApiError('Conversazione non trovata.')
      const text = a.text.trim()
      if (!text) throw new ApiError('Il messaggio è vuoto.')
      c.messages.push({ id: uid('m'), authorId: me, at, text })
      c.readBy[me] = c.messages.length
      break
    }
    case 'readConversation': {
      const c = db.conversations.find((x) => x.id === a.conversationId)
      if (c) c.readBy[me] = c.messages.length
      break
    }
    case 'read': {
      const it = item(a.itemId)
      need(me, it, 'vede')
      if (!it.readBy.includes(me)) it.readBy.push(me)
      break
    }
    case 'follow': {
      const it = item(a.itemId)
      need(me, it, 'vede')
      it.followers = it.followers.filter((p) => p !== me)
      if (a.on) it.followers.push(me)
      break
    }
    case 'uploadVersion': {
      const it = item(a.itemId)
      if (!it.task?.assigneeIds.includes(me)) need(me, it, 'modifica')
      const last = it.files?.at(-1)
      const v = (last?.version ?? 0) + 1
      const name = last ? last.name.replace(/-v\d+/, `-v${v}`) : `allegato-v${v}.pdf`
      it.files = [...(it.files ?? []), { name, size: '1,9 MB', version: v }]
      break
    }
    case 'create': {
      const d = a.draft
      if (!d.title.trim()) throw new ApiError('Manca il titolo.')
      if (!roleIn(db, me, d.homeSpaceId)) throw new ApiError('Puoi pubblicare solo negli spazi di cui fai parte.')
      if (d.grants.length === 0) throw new ApiError('Scegli almeno un destinatario.')
      // Non si può concedere più di quanto si possiede: chi crea ha "gestisce".
      const it: Item = {
        id: uid('i'),
        kind: d.kind,
        title: d.title.trim(),
        body: d.body.trim(),
        authorId: me,
        createdAt: at,
        homeSpaceId: d.homeSpaceId,
        grants: d.grants,
        thread: [],
        followers: [me],
        readBy: [me],
      }
      if (d.kind === 'evento') it.event = { start: d.start!, end: d.end ?? d.start!, place: d.place ?? '', rsvp: { [me]: 'si' } }
      if (d.kind === 'attivita') it.task = { assigneeIds: d.assigneeIds?.length ? d.assigneeIds : [me], due: d.due!, status: 'da_fare' }
      if (d.kind === 'richiesta') it.request = { approverIds: d.approverIds ?? [], status: 'in_attesa', due: d.due! }
      if (d.kind === 'decisione') it.decision = { date: at.slice(0, 10), bySpaceId: d.homeSpaceId }
      db.items.unshift(it)
      save()
      return { id: it.id }
    }
    case 'notify':
      db.notify[me] = a.mode
      break
    case 'onboarded':
      db.onboarded[me] = true
      break
    case 'setRole': {
      if (!canManageMembers(db, me, a.spaceId)) throw new ApiError('Solo un amministratore può cambiare i ruoli.')
      const m = db.memberships.find((x) => x.spaceId === a.spaceId && x.personId === a.personId)
      if (!m) throw new ApiError('Persona non trovata nello spazio.')
      m.role = a.role
      db.audit.unshift({ id: uid('a'), at, actorId: me, spaceId: a.spaceId, action: `Ha assegnato il ruolo di ${a.role} a ${nameOf(a.personId)}.` })
      break
    }
    case 'revoke': {
      if (!canManageMembers(db, me, a.spaceId)) throw new ApiError('Solo un amministratore può revocare un accesso.')
      if (a.personId === me) throw new ApiError('Non puoi revocare il tuo stesso accesso.')
      db.memberships = db.memberships.filter((x) => !(x.spaceId === a.spaceId && x.personId === a.personId))
      db.audit.unshift({ id: uid('a'), at, actorId: me, spaceId: a.spaceId, action: `Ha revocato l'accesso di ${nameOf(a.personId)}.` })
      break
    }
  }
  save()
  return {}
}

/**
 * Stima della portata di una condivisione ("lo vedranno circa N persone").
 * Nel prodotto reale è una chiamata al server che conta senza rivelare chi.
 */
export function reachPreview(grants: Grant[]): { people: number; spaces: number } {
  const spaceIds = new Set<ID>()
  let persons = 0
  for (const g of grants) {
    if (g.target.type === 'person') persons++
    else {
      spaceIds.add(g.target.id)
      if (g.includeDescendants) for (const s of db.spaces) if (isWithin(db, s.id, g.target.id)) spaceIds.add(s.id)
    }
  }
  const people = [...spaceIds].reduce((n, id) => n + (db.spaces.find((s) => s.id === id)?.headcount ?? 0), 0) + persons
  return { people, spaces: spaceIds.size }
}
