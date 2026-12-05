import { describe, expect, it } from 'vitest';
import { audience, can, checkConflicts, effectiveRight, groupDepth, joinOption, membershipsOf, visibleTo } from './engine';
import { directory as dir, inbox, objectMap } from '../data/fixtures';
import type { SharedObject } from './types';

const obj = (id: string) => objectMap.get(id)!;

describe('default deny', () => {
  it('nega senza concessioni', () => {
    const o: SharedObject = { id: 'x', kind: 'documento', title: 'x', ownerId: 'p-anna', grants: [], homeScope: { type: 'org', id: 'naz' } };
    expect(effectiveRight(dir, 'p-sara', o).right).toBeNull();
  });
  it('nega oggetti sconosciuti nei filtri', () => {
    expect(visibleTo(dir, 'p-sara', objectMap, [{ objectId: 'non-esiste' }])).toHaveLength(0);
  });
});

describe('nessuna eredità dall’alto', () => {
  it('la coordinatrice provinciale non vede il direttivo riservato di un circolo', () => {
    expect(can(dir, 'p-sara', obj('ev-direttivo'), 'lettura')).toBe(false);
  });
  it('la coordinatrice regionale non vede un evento del circolo condiviso senza discendenti', () => {
    expect(can(dir, 'p-anna', obj('ev-assemblea'), 'lettura')).toBe(false);
  });
});

describe('inclusione facoltativa dei discendenti', () => {
  it('include i circoli solo se dichiarato', () => {
    expect(can(dir, 'p-giulia', obj('ev-formazione'), 'lettura')).toBe(true);
    expect(can(dir, 'p-giulia', obj('ev-coord-prov'), 'lettura')).toBe(false);
  });
});

describe('visibilità additiva', () => {
  it('vince il diritto più alto tra le concessioni', () => {
    expect(effectiveRight(dir, 'p-sara', obj('at-report')).right).toBe('modifica');
  });
  it('un oggetto raggiunge più contesti senza copie', () => {
    const people = audience(dir, obj('ev-pulizia').grants, obj('ev-pulizia').ownerId);
    expect(people.get('p-marco')).toBe('modifica'); // via gruppo, anche se il circolo dà solo lettura
    expect(people.get('p-giulia')).toBe('lettura');
    expect(people.get('p-sara')).toBe('commento'); // via Circolo NoLo
  });
});

describe('revoca dinamica', () => {
  it('una membership sospesa non concede accesso', () => {
    expect(can(dir, 'p-sara', obj('doc-ambiente-budget'), 'lettura')).toBe(false);
  });
  it('le notifiche su oggetti non accessibili sono filtrate', () => {
    const mine = inbox.filter((i) => i.recipientId === 'p-sara');
    const visible = visibleTo(dir, 'p-sara', objectMap, mine);
    expect(visible.map((i) => i.id)).not.toContain('i12');
  });
  it('le membership in attesa non concedono accesso', () => {
    expect(can(dir, 'p-paolo', obj('ev-coord-prov'), 'lettura')).toBe(false);
  });
});

describe('verifica conflitti', () => {
  it('segnala un diritto più basso coperto da uno più alto', () => {
    const c = checkConflicts(dir, [
      { subject: { type: 'org', id: 'prov-mi', includeDescendants: true }, right: 'commento' },
      { subject: { type: 'org', id: 'circ-navigli', includeDescendants: false }, right: 'lettura' },
    ], 'p-sara');
    expect(c.map((x) => x.kind)).toContain('sovrapposizione');
  });
  it('segnala condivisioni molto ampie con diritti di modifica', () => {
    const c = checkConflicts(dir, [{ subject: { type: 'org', id: 'naz', includeDescendants: true }, right: 'modifica' }], 'p-sara');
    expect(c.map((x) => x.kind)).toContain('ampio');
  });
  it('segnala i duplicati', () => {
    const c = checkConflicts(dir, [
      { subject: { type: 'person', id: 'p-luca' }, right: 'lettura' },
      { subject: { type: 'person', id: 'p-luca' }, right: 'modifica' },
    ], 'p-sara');
    expect(c[0].kind).toBe('duplicato');
  });
});

describe('gruppo locale nidificato in un circolo', () => {
  it('un membro del gruppo da un altro circolo modifica le risorse condivise con il gruppo', () => {
    expect(effectiveRight(dir, 'p-davide', obj('doc-kit')).right).toBe('modifica');
  });
  it('lo stesso membro non vede i contenuti riservati del circolo ospitante', () => {
    expect(can(dir, 'p-davide', obj('ds-benvenuto'), 'lettura')).toBe(false);
  });
  it('chi è nel circolo ma non nel gruppo legge il kit ma non vede il lavoro interno del gruppo', () => {
    expect(effectiveRight(dir, 'p-giulia', obj('doc-kit')).right).toBe('lettura');
    expect(can(dir, 'p-giulia', obj('at-locandina'), 'lettura')).toBe(false);
  });
  it('chi coordina livelli superiori non eredita l’accesso al gruppo', () => {
    expect(can(dir, 'p-anna', obj('at-locandina'), 'lettura')).toBe(false);
  });
});

describe('modalità di ingresso e regole', () => {
  const clone = () => structuredClone(dir);
  it('chi è nella rete nazionale entra automaticamente nel gruppo locale', () => {
    const m = membershipsOf(dir, 'p-sara').find((x) => x.scope.id === 'g-grafica');
    expect(m?.derived?.sourceId).toBe('g-grafica-naz');
    expect(can(dir, 'p-sara', obj('at-locandina'), 'lettura')).toBe(true);
  });
  it('la membership automatica cade appena cade quella di origine (revoca dinamica)', () => {
    const d = clone();
    d.memberships.find((m) => m.personId === 'p-sara' && m.scope.id === 'g-grafica-naz')!.status = 'sospesa';
    expect(membershipsOf(d, 'p-sara').some((x) => x.scope.id === 'g-grafica')).toBe(false);
    expect(can(d, 'p-sara', obj('at-locandina'), 'lettura')).toBe(false);
  });
  it('una sospensione diretta prevale sulla regola automatica', () => {
    const d = clone();
    d.memberships.push({ personId: 'p-sara', scope: { type: 'group', id: 'g-grafica' }, role: 'collaboratore', status: 'sospesa' });
    expect(joinOption(d, 'p-sara', 'g-grafica').kind).toBe('sospeso');
    expect(can(d, 'p-sara', obj('at-locandina'), 'lettura')).toBe(false);
  });
  it('l’ingresso diretto dipende dal ruolo nello spazio di provenienza', () => {
    // Giulia è solo iscritta al circolo: deve chiedere. Un volontario entra con un tocco.
    expect(joinOption(dir, 'p-giulia', 'g-grafica').kind).toBe('richiedi');
    const d = clone();
    d.memberships.find((m) => m.personId === 'p-giulia' && m.scope.id === 'circ-navigli')!.role = 'volontario';
    expect(joinOption(d, 'p-giulia', 'g-grafica')).toMatchObject({ kind: 'entra', sourceId: 'circ-navigli' });
  });
  it('il sottogruppo è su invito, ma chi è nel gruppo genitore entra con un tocco', () => {
    expect(joinOption(dir, 'p-marco', 'g-grafica-social').kind).toBe('entra');
    expect(joinOption(dir, 'p-giulia', 'g-grafica-social').kind).toBe('invito');
    expect(groupDepth(dir, 'g-grafica-social')).toBe(2);
  });
  it('entrare nel gruppo genitore non dà accesso al lavoro del sottogruppo', () => {
    const d = clone();
    const o = { id: 'x', kind: 'documento' as const, title: 'x', ownerId: 'p-davide', homeScope: { type: 'group' as const, id: 'g-grafica-social' }, grants: [{ subject: { type: 'group' as const, id: 'g-grafica-social' }, right: 'modifica' as const }] };
    expect(can(d, 'p-marco', o, 'lettura')).toBe(false);
  });
});
