// Logica di presentazione: trasforma l'istantanea autorizzata in viste.
// È qui che il software "assorbe la complessità": l'utente non deve sapere
// dove si trova un contenuto, gli viene portato ciò che lo riguarda.
import { canClaim, mySpaces } from './auth'
import type { Snapshot } from './api'
import type { Conversation, ID, Item, Message } from './types'
import { DEMO_NOW } from './seed'

export type TodoReason = 'assegnata' | 'approvare' | 'prendere' | 'invito'
export interface Todo {
  item: Item
  reason: TodoReason
  when: string
}

const soon = (iso: string, days: number) => new Date(iso).getTime() - DEMO_NOW.getTime() < days * 86_400_000
const upcoming = (iso: string) => new Date(iso).getTime() >= DEMO_NOW.getTime() - 3_600_000

export function todos(s: Snapshot): Todo[] {
  const me = s.me
  const mine = new Set(mySpaces(s, me).map((x) => x.id))
  const out: Todo[] = []
  for (const it of s.items) {
    if (it.task && it.task.assigneeIds.includes(me) && (it.task.status === 'da_fare' || it.task.status === 'in_corso'))
      out.push({ item: it, reason: 'assegnata', when: it.task.due })
    if (it.request?.status === 'in_attesa' && it.request.approverIds.includes(me)) out.push({ item: it, reason: 'approvare', when: it.request.due })
    if (it.request && canClaim(s, me, it)) out.push({ item: it, reason: 'prendere', when: it.request.due })
    if (it.event && upcoming(it.event.start) && soon(it.event.start, 10) && !it.event.rsvp[me] && mine.has(it.homeSpaceId))
      out.push({ item: it, reason: 'invito', when: it.event.start })
  }
  return out.sort((a, b) => a.when.localeCompare(b.when))
}

/** Ciò che ho chiesto ad altri e aspetta una risposta: visibile, ma non "da fare". */
export function waiting(s: Snapshot): Item[] {
  return s.items.filter(
    (it) => (it.request?.status === 'in_attesa' && it.authorId === s.me && !it.request.toSpaceId) || (it.task?.status === 'in_revisione' && it.task.assigneeIds.includes(s.me)),
  )
}

export function myAgenda(s: Snapshot, limit = 3): Item[] {
  return events(s)
    .filter((e) => {
      const r = e.event!.rsvp[s.me]
      return r === 'si' || r === 'forse'
    })
    .slice(0, limit)
}

export function events(s: Snapshot): Item[] {
  return s.items.filter((i) => i.event && upcoming(i.event.end)).sort((a, b) => a.event!.start.localeCompare(b.event!.start))
}

export function news(s: Snapshot, limit = 5): Item[] {
  return s.items
    .filter((i) => (i.kind === 'avviso' || i.kind === 'documento' || i.kind === 'decisione') && !i.readBy.includes(s.me))
    .filter((i) => DEMO_NOW.getTime() - new Date(i.createdAt).getTime() < 21 * 86_400_000)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, limit)
}

export interface ThreadRef {
  id: string
  kind: 'conversazione' | 'contenuto'
  title: string
  spaceId?: ID
  last?: Message
  unread: number
  conversation?: Conversation
  item?: Item
}

export function threads(s: Snapshot): ThreadRef[] {
  const me = s.me
  const out: ThreadRef[] = []
  for (const c of s.conversations) {
    const other = c.participantIds.find((p) => p !== me)
    out.push({
      id: c.id,
      kind: 'conversazione',
      title: c.kind === 'diretta' ? s.people.find((p) => p.id === other)?.name ?? 'Conversazione' : s.spaces.find((x) => x.id === c.spaceId)?.name ?? 'Spazio',
      spaceId: c.spaceId,
      last: c.messages.at(-1),
      unread: Math.max(0, c.messages.length - (c.readBy[me] ?? 0)),
      conversation: c,
    })
  }
  for (const it of s.items) {
    const involved = it.followers.includes(me) || it.authorId === me || it.task?.assigneeIds.includes(me) || it.request?.approverIds.includes(me)
    if (involved && it.thread.length > 0)
      out.push({ id: it.id, kind: 'contenuto', title: it.title, spaceId: it.homeSpaceId, last: it.thread.at(-1), unread: 0, item: it })
  }
  return out.sort((a, b) => (b.last?.at ?? '').localeCompare(a.last?.at ?? ''))
}

export function unreadMessages(s: Snapshot): number {
  return s.conversations.reduce((n, c) => n + Math.max(0, c.messages.length - (c.readBy[s.me] ?? 0)), 0)
}

export function itemsInSpace(s: Snapshot, spaceId: ID): Item[] {
  return s.items.filter((i) => i.homeSpaceId === spaceId || i.grants.some((g) => g.target.type === 'space' && g.target.id === spaceId))
}
