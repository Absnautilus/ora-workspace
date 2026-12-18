import { describe, expect, it } from 'vitest'
import { accessTo, canClaim, canManageMembers, canSeeAnalytics, contextsOf, descendants, lineage, reach } from './auth'
import { seed } from './seed'
import { todos } from './selectors'
import type { DB, Item } from './types'

const db = seed()
const item = (id: string, d: DB = db) => d.items.find((i) => i.id === id) as Item

describe('accessTo: default deny e concessioni additive', () => {
  it('nega l’accesso senza concessioni', () => {
    expect(accessTo(db, 'p-giulia', item('i-locandina'))).toBeNull()
    expect(accessTo(db, 'p-marco', item('i-bilancio'))).toBeNull()
  })

  it('includeDescendants estende l’accesso alle strutture sottostanti', () => {
    // Giulia è iscritta solo al circolo del Lido, sotto ORA! Italia
    expect(accessTo(db, 'p-giulia', item('i-rimborsi'))).toBe('vede')
  })

  it('senza includeDescendants vale solo per i membri diretti', () => {
    // Il coordinamento regionale è condiviso con ORA! Veneto senza discendenti
    expect(accessTo(db, 'p-paolo', item('i-coord-regionale'))).toBe('commenta') // membro diretto del Veneto
    expect(accessTo(db, 'p-marco', item('i-coord-regionale'))).toBeNull()
  })

  it('prende il livello più alto tra le concessioni', () => {
    // Sara: progetto (modifica) e autrice (gestisce)
    expect(accessTo(db, 'p-sara', item('i-locandina'))).toBe('gestisce')
    expect(accessTo(db, 'p-marco', item('i-locandina'))).toBe('modifica')
  })

  it('essere amministratore di uno spazio superiore non dà accesso ai contenuti', () => {
    expect(accessTo(db, 'p-luca', item('i-locandina'))).toBeNull()
  })

  it('chi approva può almeno commentare', () => {
    expect(accessTo(db, 'p-sara', item('i-preventivo'))).toBe('commenta')
  })

  it('la revoca della membership toglie subito l’accesso', () => {
    const d = seed()
    d.memberships = d.memberships.filter((m) => !(m.personId === 'p-marco' && m.spaceId === 'g-grafica'))
    // La richiesta del circolo di Mestre arrivava a Marco solo tramite il gruppo Grafica
    expect(accessTo(seed(), 'p-marco', item('i-materiali-mestre'))).toBe('commenta')
    expect(accessTo(d, 'p-marco', item('i-materiali-mestre', d))).toBeNull()
  })
})

describe('struttura', () => {
  it('lineage va dalla radice allo spazio', () => {
    expect(lineage(db, 's-lido').map((s) => s.id)).toEqual(['s-it', 's-ven', 's-vep', 's-vec', 's-lido'])
  })
  it('descendants non include lo spazio stesso', () => {
    const ids = descendants(db, 's-vec').map((s) => s.id)
    expect(ids).toEqual(expect.arrayContaining(['s-lido', 's-mestre']))
    expect(ids).not.toContain('s-vec')
  })
  it('contextsOf elenca ogni spazio una sola volta', () => {
    expect(contextsOf(db, item('i-locandina')).map((s) => s.id)).toEqual(['pr-convegno', 'g-grafica'])
  })
  it('reach conta chi vedrebbe un contenuto', () => {
    expect(reach(db, [{ target: { type: 'space', id: 's-lido' }, access: 'vede' }])).toEqual(new Set(['p-giulia', 'p-anna', 'p-irene']))
  })
})

describe('ruoli', () => {
  it('solo gli amministratori di uno spazio o di un antenato gestiscono le persone', () => {
    expect(canManageMembers(db, 'p-luca', 'g-grafica')).toBe(true)
    expect(canManageMembers(db, 'p-sara', 'g-grafica')).toBe(false)
  })
  it('l’andamento è riservato a coordinatori e amministratori', () => {
    expect(canSeeAnalytics(db, 'p-sara', 's-vec')).toBe(true)
    expect(canSeeAnalytics(db, 'p-marco', 's-vec')).toBe(false)
  })
  it('una richiesta a un gruppo può essere presa in carico da un collaboratore del gruppo, una volta sola', () => {
    const d = seed()
    expect(canClaim(d, 'p-marco', item('i-materiali-mestre', d))).toBe(true)
    expect(canClaim(d, 'p-giulia', item('i-materiali-mestre', d))).toBe(false)
    item('i-materiali-mestre', d).request!.claimedBy = 'p-paolo'
    expect(canClaim(d, 'p-marco', item('i-materiali-mestre', d))).toBe(false)
  })
})

describe('Oggi', () => {
  const snap = (me: string) => ({ ...seed(), me })
  it('una nuova iscritta ha solo l’invito del suo circolo', () => {
    expect(todos(snap('p-giulia')).map((t) => [t.item.id, t.reason])).toEqual([['i-assemblea-lido', 'invito']])
  })
  it('il collaboratore ha la sua attività e la richiesta al suo gruppo, in ordine di scadenza', () => {
    expect(todos(snap('p-marco')).map((t) => t.reason)).toEqual(['assegnata', 'prendere'])
  })
  it('un invito con risposta non è più da fare', () => {
    const s = snap('p-giulia')
    s.items.find((i) => i.id === 'i-assemblea-lido')!.event!.rsvp['p-giulia'] = 'no'
    expect(todos(s)).toHaveLength(0)
  })
})
