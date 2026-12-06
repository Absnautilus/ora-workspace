import { describe, expect, it } from 'vitest';
import { audience, can, canCreateIn, coordinatesAny, explainablePeople, explainMembership, defaultCreateScope, grantsForNew, canInvite, canSeeProfile, openInvites, checkConflicts, effectiveRight, groupDepth, joinOption, findHelpers, membershipsOf, profileFieldVisible, visibleTo } from './engine';
import { directory as dir, inbox, links, objectMap, profiles } from '../data/fixtures';
import { parseLink } from '../data/selectors';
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
    // Giulia è solo iscritta al circolo: senza l'invito di Luca dovrebbe chiedere. Un volontario entra con un tocco.
    expect(joinOption(dir, 'p-giulia', 'g-grafica').kind).toBe('invitato');
    const d = clone();
    d.memberships = d.memberships.filter((m) => !(m.personId === 'p-giulia' && m.status === 'invitato'));
    expect(joinOption(d, 'p-giulia', 'g-grafica').kind).toBe('richiedi');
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

describe('profilo: chi vede cosa', () => {
  const clone = () => structuredClone(dir);
  it('chi condivide uno spazio vede i campi «spazi»', () => {
    expect(profileFieldVisible(dir, 'p-marco', 'p-giulia', 'spazi')).toBe(true); // Circolo Navigli
  });
  it('nessuna visibilità dall\'alto: la coordinatrice provinciale non vede i profili dei circoli', () => {
    expect(canSeeProfile(dir, 'p-sara', 'p-giulia')).toBe(false);
  });
  it('«coordinatori» è visibile solo a chi coordina uno spazio della persona', () => {
    expect(profileFieldVisible(dir, 'p-luca', 'p-marco', 'coordinatori')).toBe(true);
    expect(profileFieldVisible(dir, 'p-davide', 'p-marco', 'coordinatori')).toBe(true); // coordina il Gruppo Ambiente
    expect(profileFieldVisible(dir, 'p-giulia', 'p-marco', 'coordinatori')).toBe(false);
  });
  it('chi chiede di entrare mostra il profilo solo a chi coordina lo spazio richiesto', () => {
    expect(profileFieldVisible(dir, 'p-luca', 'p-irene', 'coordinatori')).toBe(true);
    expect(profileFieldVisible(dir, 'p-luca', 'p-irene', 'spazi')).toBe(false);
    expect(profileFieldVisible(dir, 'p-marco', 'p-irene', 'coordinatori')).toBe(false);
  });
  it('«solo io» non è visibile a nessun altro, nemmeno a chi coordina', () => {
    expect(profileFieldVisible(dir, 'p-luca', 'p-marco', 'solo_io')).toBe(false);
    expect(profileFieldVisible(dir, 'p-marco', 'p-marco', 'solo_io')).toBe(true);
  });
  it('una membership derivata da regola vale come spazio condiviso, e cade con la regola', () => {
    expect(profileFieldVisible(dir, 'p-sara', 'p-marco', 'spazi')).toBe(true); // Sara è nel Gruppo Grafica tramite la rete nazionale
    const d = clone();
    d.memberships = d.memberships.filter((m) => !(m.personId === 'p-sara' && m.scope.id === 'g-grafica-naz'));
    expect(profileFieldVisible(d, 'p-sara', 'p-marco', 'spazi')).toBe(false);
  });
});

describe('collegamenti esterni', () => {
  const link = (id: string) => links.find((l) => l.id === id)!;
  it('passano dallo stesso motore: la stanza del direttivo è solo di chi coordina', () => {
    expect(can(dir, 'p-luca', link('ln-meet-navigli'), 'lettura')).toBe(true);
    expect(can(dir, 'p-marco', link('ln-meet-navigli'), 'lettura')).toBe(false);
  });
  it('un collegamento, due spazi: il sottogruppo lo vede per concessione, non per copia', () => {
    expect(can(dir, 'p-davide', link('ln-figma-grafica'), 'lettura')).toBe(true);
    expect(links.filter((l) => l.url.includes('esempio-grafica-navigli'))).toHaveLength(1);
  });
  it('la cartella del circolo non si vede da un gruppo ospitato (nessuna eredità)', () => {
    expect(can(dir, 'p-davide', link('ln-drive-navigli'), 'lettura')).toBe(false);
  });
  it('accetta solo indirizzi web', () => {
    expect(parseLink('javascript:alert(1)').ok).toBe(false);
    expect(parseLink('data:text/html,x').ok).toBe(false);
    expect(parseLink('ciao').ok).toBe(false);
    const p = parseLink('drive.google.com/drive/folders/x');
    expect(p.ok && p.url.startsWith('https://') && p.service === 'archivio').toBe(true);
    const t = parseLink('https://t.me/esempio');
    expect(t.ok && t.service === 'chat').toBe(true);
  });
});

describe('trova chi può aiutare', () => {
  const profs = Object.fromEntries(profiles.map((p) => [p.personId, p]));
  const ids = (h: { personId: string }[]) => h.map((x) => x.personId).sort();
  it('chi coordina trova per competenza tra i membri dei propri spazi, anche entrati per regola', () => {
    expect(ids(findHelpers(dir, profs, 'p-luca', { skills: ['Grafica'] }))).toEqual(['p-davide', 'p-marco', 'p-sara']);
  });
  it('senza competenza scelta non restituisce nessuno (non è un elenco iscritti)', () => {
    expect(findHelpers(dir, profs, 'p-luca', { skills: [] })).toHaveLength(0);
  });
  it('chi non coordina non trova nessuno', () => {
    expect(findHelpers(dir, profs, 'p-marco', { skills: ['Grafica'] })).toHaveLength(0);
  });
  it('nessuna ricerca dall’alto: la provincia non cerca nei circoli', () => {
    expect(ids(findHelpers(dir, profs, 'p-sara', { skills: ['Grafica'] }))).not.toContain('p-marco');
  });
  it('chi ha chiesto di entrare non compare: non è ancora membro', () => {
    expect(ids(findHelpers(dir, profs, 'p-luca', { skills: ['Grafica'] }))).not.toContain('p-irene');
  });
  it('competenze visibili solo a sé: la persona non è trovabile', () => {
    const p2 = { ...profs, 'p-marco': { ...profs['p-marco'], visibility: { ...profs['p-marco'].visibility, skills: 'solo_io' as const } } };
    expect(ids(findHelpers(dir, p2, 'p-luca', { skills: ['Grafica'] }))).not.toContain('p-marco');
  });
  it('il filtro per spazio accetta solo spazi coordinati', () => {
    expect(ids(findHelpers(dir, profs, 'p-luca', { skills: ['Grafica'], scopeId: 'circ-navigli' }))).toEqual(['p-marco']);
    expect(findHelpers(dir, profs, 'p-luca', { skills: ['Grafica'], scopeId: 'g-ambiente' })).toHaveLength(0);
  });
  it('la disponibilità filtra solo se visibile', () => {
    expect(ids(findHelpers(dir, profs, 'p-luca', { skills: ['Grafica'], availability: ['Weekend'] }))).toEqual(['p-marco']);
  });
});

describe('inviti', () => {
  const clone = () => structuredClone(dir);
  it('un invito aperto non concede nulla finché non è accettato', () => {
    expect(openInvites(dir, 'p-giulia').map((m) => m.scope.id)).toEqual(['g-grafica']);
    expect(membershipsOf(dir, 'p-giulia').some((m) => m.scope.id === 'g-grafica')).toBe(false);
    expect(can(dir, 'p-giulia', objectMap.get('at-locandina')!, 'lettura')).toBe(false);
  });
  it('accettato, vale come una membership attiva', () => {
    const d = clone();
    d.memberships.find((m) => m.personId === 'p-giulia' && m.status === 'invitato')!.status = 'attiva';
    expect(can(d, 'p-giulia', objectMap.get('at-locandina')!, 'lettura')).toBe(true);
    expect(openInvites(d, 'p-giulia')).toHaveLength(0);
  });
  it('solo chi coordina direttamente il gruppo può invitare', () => {
    expect(canInvite(dir, 'p-marco', 'p-giulia', 'g-grafica')).toEqual({ ok: false, reason: 'non_coordini' });
    expect(canInvite(dir, 'p-anna', 'p-giulia', 'g-grafica').ok).toBe(false); // coordina la regione, non il gruppo
  });
  it('niente doppioni: già invitato, già membro, o ha già chiesto', () => {
    expect(canInvite(dir, 'p-luca', 'p-giulia', 'g-grafica')).toEqual({ ok: false, reason: 'gia_invitato' });
    expect(canInvite(dir, 'p-luca', 'p-marco', 'g-grafica')).toEqual({ ok: false, reason: 'gia_membro' });
    expect(canInvite(dir, 'p-luca', 'p-irene', 'g-grafica')).toEqual({ ok: false, reason: 'ha_chiesto' });
  });
  it('si invita solo chi si può già vedere', () => {
    const d = clone();
    expect(canInvite(d, 'p-davide', 'p-elena', 'g-grafica-social')).toEqual({ ok: false, reason: 'non_visibile' });
  });
  it('se nel frattempo entra per regola, l’invito si chiude da solo', () => {
    const d = clone();
    d.memberships.push({ personId: 'p-giulia', scope: { type: 'group', id: 'g-grafica-naz' }, role: 'collaboratore', status: 'attiva' });
    expect(membershipsOf(d, 'p-giulia').some((m) => m.scope.id === 'g-grafica' && m.derived)).toBe(true);
    expect(openInvites(d, 'p-giulia')).toHaveLength(0);
  });
});

describe('creazione di contenuti (B-17)', () => {
  it('si crea solo negli spazi di cui si fa parte, con il ruolo minimo per il tipo', () => {
    expect(canCreateIn(dir, 'p-giulia', 'circ-navigli', 'discussione').ok).toBe(true);
    expect(canCreateIn(dir, 'p-giulia', 'circ-navigli', 'evento')).toEqual({ ok: false, reason: 'ruolo', minRole: 'collaboratore' });
    expect(canCreateIn(dir, 'p-giulia', 'g-grafica', 'discussione')).toEqual({ ok: false, reason: 'non_membro' }); // solo invitata
    expect(canCreateIn(dir, 'p-marco', 'g-ambiente', 'evento').ok).toBe(true);
    expect(canCreateIn(dir, 'p-sara', 'g-ambiente', 'discussione').ok).toBe(false); // membership sospesa
    expect(canCreateIn(dir, 'p-sara', 'naz', 'discussione').ok).toBe(false); // nessuna creazione dall'alto
  });
  it('il default è lo spazio da cui si parte, altrimenti il pubblico più piccolo; mai la rete', () => {
    expect(defaultCreateScope(dir, 'p-marco', 'discussione', 'g-ambiente')).toBe('g-ambiente');
    expect(defaultCreateScope(dir, 'p-marco', 'discussione', 'naz')).not.toBe('naz'); // non ne fa parte
    expect(defaultCreateScope(dir, 'p-sara', 'evento')).not.toBe('prov-mi'); // ha spazi più piccoli in cui può
    expect(defaultCreateScope(dir, 'p-giulia', 'evento')).toBe('circ-navigli'); // l'unico: l'interfaccia spiega il limite
  });
  it('le concessioni iniziali non includono i discendenti se non richiesto', () => {
    const scope = { type: 'org' as const, id: 'prov-mi' };
    const g = grantsForNew(dir, scope, 'evento', 'spazio');
    expect(g).toEqual([{ subject: { type: 'org', id: 'prov-mi', includeDescendants: false }, right: 'commento' }]);
    expect(grantsForNew(dir, scope, 'documento', 'discendenti')[0].subject).toEqual({ type: 'org', id: 'prov-mi', includeDescendants: true });
    expect(grantsForNew(dir, scope, 'documento', 'privato')).toEqual([]);
    const o: SharedObject = { id: 'n', kind: 'evento', title: 'n', ownerId: 'p-sara', grants: g, homeScope: scope };
    expect(can(dir, 'p-luca', o, 'lettura')).toBe(false); // il circolo sotto non lo vede
    expect(can(dir, 'p-anna', o, 'lettura')).toBe(false); // né la regione sopra
  });
  it('chi riceve un’attività può modificarla anche in una bozza privata', () => {
    const g = grantsForNew(dir, { type: 'group', id: 'g-ambiente' }, 'attivita', 'privato', ['p-davide']);
    expect(g).toEqual([{ subject: { type: 'person', id: 'p-davide' }, right: 'modifica' }]);
  });
});

describe('chi ha accesso e perché (B-28)', () => {
  it('spiega ogni forma di appartenenza, compreso il blocco', () => {
    expect(explainMembership(dir, 'p-sara', 'g-grafica')).toMatchObject({ kind: 'automatica', sourceId: 'g-grafica-naz' });
    expect(explainMembership(dir, 'p-marco', 'g-grafica')).toEqual({ kind: 'diretta', role: 'collaboratore' });
    expect(explainMembership(dir, 'p-irene', 'g-grafica').kind).toBe('in_attesa');
    expect(explainMembership(dir, 'p-giulia', 'g-grafica').kind).toBe('invitato');
    expect(explainMembership(dir, 'p-sara', 'g-ambiente').kind).toBe('sospesa');
    expect(explainMembership(dir, 'p-elena', 'g-grafica').kind).toBe('nessuna');
  });
  it('il registro lo legge solo chi coordina direttamente uno degli spazi coinvolti', () => {
    expect(coordinatesAny(dir, 'p-luca', ['circ-navigli'])).toBe(true);
    expect(coordinatesAny(dir, 'p-sara', ['circ-navigli'])).toBe(false); // nessuna lettura dall'alto
    expect(coordinatesAny(dir, 'p-marco', ['g-grafica'])).toBe(false); // collabora, non coordina
  });
  it('la spiegazione resta nel perimetro dello spazio', () => {
    const ids = explainablePeople(dir, 'g-grafica', [obj('at-locandina')]);
    expect(ids).toEqual(expect.arrayContaining(['p-marco', 'p-sara', 'p-irene', 'p-giulia']));
    expect(ids).not.toContain('p-anna');
  });
});
