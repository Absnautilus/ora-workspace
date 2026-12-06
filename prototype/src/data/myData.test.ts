import { describe, expect, it } from 'vitest';
import { directMessages, directory as dir, links, messages, objectMap, profiles } from './fixtures';
import { auditSeed } from './audit';
import { buildExport, deletionImpact, exportHtml } from './myData';

const input = (personId: string) => ({
  dir, personId, profile: profiles.find((p) => p.personId === personId), objects: [...objectMap.values()], links, messages,
  dms: directMessages, rsvp: {}, favorites: [], audit: auditSeed, generatedAt: '2026-12-04T09:00',
});

describe('I miei dati (B-29)', () => {
  it('la copia contiene i dati della persona, non quelli degli altri', () => {
    const e = buildExport(input('p-luca'));
    expect(e.profilo.nome).toBe('Luca Moretti');
    expect(e.contenuti_creati.map((c) => c.titolo)).toContain('Richiesta sala civica per l’assemblea');
    const sala = e.contenuti_creati.find((c) => c.titolo.startsWith('Richiesta sala'))!;
    expect(JSON.stringify(sala)).not.toContain('Sara'); // accesso personale di un'altra persona: anonimo
    expect(sala.condiviso_con.some((g) => g.destinatario.startsWith('un’altra persona'))).toBe(true);
    expect(e.messaggi_scritti.every((m) => m.testo)).toBe(true);
    expect(e.azioni_sui_permessi.length).toBe(auditSeed.filter((a) => a.actorId === 'p-luca').length);
  });
  it('include le appartenenze in ogni stato, anche l’invito', () => {
    const e = buildExport(input('p-giulia'));
    expect(e.appartenenze.some((m) => m.stato === 'invitato' && 'invito' in m)).toBe(true);
  });
  it('la pagina leggibile non contiene script ed è escapata', () => {
    const html = exportHtml(buildExport({ ...input('p-marco'), messages: [{ objectId: 'x', authorId: 'p-marco', text: '<script>alert(1)</script>', at: '2026-12-04T09:00' }] }));
    expect(html).not.toContain('<script>');
    expect(html).toContain('&lt;script&gt;');
  });
  it('chi coordina da solo deve prima passare il coordinamento', () => {
    expect(deletionImpact(dir, 'p-luca', [...objectMap.values()], messages).soleCoordinator.sort()).toEqual(['circ-navigli', 'g-grafica']);
    expect(deletionImpact(dir, 'p-marco', [...objectMap.values()], messages).soleCoordinator).toEqual([]);
  });
  it('i contenuti condivisi passano a chi coordina, le bozze private si cancellano', () => {
    const draft = { id: 'bozza', kind: 'documento' as const, title: 'Bozza', ownerId: 'p-marco', grants: [], homeScope: { type: 'group' as const, id: 'g-ambiente' } };
    const shared = { ...draft, id: 'cond', title: 'Condiviso', grants: [{ subject: { type: 'group' as const, id: 'g-ambiente' }, right: 'lettura' as const }] };
    const i = deletionImpact(dir, 'p-marco', [draft, shared], messages);
    expect(i.privateItems.map((x) => x.id)).toEqual(['bozza']);
    expect(i.transferred).toEqual([{ id: 'cond', title: 'Condiviso', toScope: 'g-ambiente', to: ['p-davide'] }]);
  });
  it('i messaggi diretti: solo quelli scritti, senza il nome di chi li ha ricevuti', () => {
    const e = buildExport(input('p-luca'));
    expect(e.messaggi_diretti_scritti.map((m) => m.conversazione)).toEqual(['Conversazione 1', 'Conversazione 2']);
    // Nessun campo sul destinatario: il nome compare solo se la persona l'ha scritto nel proprio testo.
    expect(e.messaggi_diretti_scritti.every((m) => Object.keys(m).join() === 'conversazione,testo,il')).toBe(true);
    expect(JSON.stringify(e.messaggi_diretti_scritti)).not.toMatch(/p-sara|p-marco|Sara/);
    expect(JSON.stringify(e.messaggi_diretti_scritti)).not.toContain('mandi quante persone'); // messaggio ricevuto, non scritto
  });
});
