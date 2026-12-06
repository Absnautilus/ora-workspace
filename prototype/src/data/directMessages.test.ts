import { describe, expect, it } from 'vitest';
import { directory as dir, directMessages, profiles } from './fixtures';
import { canMessage, conversationsOf, reportExcerpt, type Block } from './directMessages';

const from = (id: string) => profiles.find((p) => p.personId === id)?.messagesFrom ?? 'spazi';
const check = (a: string, b: string, blocks: Block[] = [], dms = directMessages) => canMessage(dir, from, blocks, dms, a, b);

describe('Conversazioni dirette (B-30)', () => {
  it('si scrive solo a chi si può vedere', () => {
    expect(check('p-marco', 'p-luca')).toEqual({ ok: true, reply: true });
    expect(check('p-giulia', 'p-marco')).toEqual({ ok: true, reply: false });
    expect(check('p-giulia', 'p-elena')).toEqual({ ok: false, reason: 'non_visibile' });
    expect(check('p-marco', 'p-marco')).toEqual({ ok: false, reason: 'se_stesso' });
  });
  it('rispetta chi può iniziare una conversazione, ma a chi ti ha scritto rispondi sempre', () => {
    // Davide accetta solo chi coordina i suoi spazi: Marco (stesso gruppo) no, Luca (coordina il gruppo) sì.
    expect(check('p-marco', 'p-davide')).toEqual({ ok: false, reason: 'non_accetta' });
    expect(check('p-luca', 'p-davide')).toEqual({ ok: true, reply: false });
    const wrote = [...directMessages, { id: 'x', fromId: 'p-davide', toId: 'p-marco', text: 'ciao', at: '2026-12-04T09:00' }];
    expect(check('p-marco', 'p-davide', [], wrote)).toEqual({ ok: true, reply: true });
  });
  it('il blocco vale nei due sensi e non si rivela a chi è bloccato', () => {
    const b: Block[] = [{ blockerId: 'p-marco', blockedId: 'p-luca', at: '2026-12-04T09:00' }];
    expect(check('p-marco', 'p-luca', b)).toEqual({ ok: false, reason: 'hai_bloccato' });
    expect(check('p-luca', 'p-marco', b)).toEqual({ ok: false, reason: 'non_disponibile' });
    expect(check('p-luca', 'p-davide', b).ok).toBe(true);
  });
  it('una conversazione per persona, la più recente prima; chi hai bloccato sparisce', () => {
    const luca = conversationsOf('p-luca', directMessages, []);
    expect(luca.map((c) => c.otherId)).toEqual(['p-marco', 'p-sara']);
    expect(luca[0].incoming).toBe(false);
    expect(conversationsOf('p-marco', directMessages, [])[0].incoming).toBe(true);
    expect(conversationsOf('p-marco', directMessages, [{ blockerId: 'p-marco', blockedId: 'p-luca', at: '' }])).toEqual([]);
    expect(conversationsOf('p-giulia', directMessages, [])).toEqual([]);
  });
  it('la segnalazione allega solo messaggi della conversazione, al massimo 10', () => {
    const ex = reportExcerpt('p-luca', 'p-sara', directMessages, 50);
    expect(ex.map((m) => m.id)).toEqual(['dm1', 'dm2']);
    expect(reportExcerpt('p-luca', 'p-sara', directMessages, 1).map((m) => m.id)).toEqual(['dm2']);
  });
});
