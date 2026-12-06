/**
 * Conversazioni dirette (B-30): regole pure, uguali a quelle del server (authz.can_message, public.send_direct_message).
 *  - Si scrive solo a chi si può vedere (spazio in comune, o lo si coordina).
 *  - Ognuno sceglie chi può iniziare una conversazione con sé; a chi ti ha scritto si può sempre rispondere.
 *  - Un blocco vale nei due sensi; chi è bloccato non lo scopre: legge solo «non è possibile».
 *  - Una conversazione ha due persone. Niente invii a più destinatari: nessun messaggio a liste costruite con una ricerca.
 */
import { canSeeProfile, profileFieldVisible } from '../auth/engine';
import type { Directory, ProfileAudience } from '../auth/types';

export interface DirectMessage { id: string; fromId: string; toId: string; text: string; at: string }
export interface Block { blockerId: string; blockedId: string; at: string }
export type ReportReason = 'molestie' | 'spam' | 'inappropriato' | 'altro';
export interface Report { id: string; reporterId: string; reportedId: string; reason: ReportReason; note?: string; excerpt: DirectMessage[]; at: string }

export const DM_MAX = 2000;
/** Nuove conversazioni al giorno per persona: oltre, il server rifiuta (contro gli invii a tappeto). */
export const NEW_CONVERSATIONS_PER_DAY = 20;
/** Messaggi che si possono allegare a una segnalazione. */
export const REPORT_EXCERPT_MAX = 10;

export type MessageCheck =
  | { ok: true; reply: boolean }
  | { ok: false; reason: 'se_stesso' | 'hai_bloccato' | 'non_disponibile' | 'non_visibile' | 'non_accetta' };

export const isBlocked = (blocks: Block[], blocker: string, blocked: string) => blocks.some((b) => b.blockerId === blocker && b.blockedId === blocked);
const between = (a: string, b: string) => (m: DirectMessage) => (m.fromId === a && m.toId === b) || (m.fromId === b && m.toId === a);

export function canMessage(
  dir: Directory, messagesFrom: (personId: string) => ProfileAudience, blocks: Block[], dms: DirectMessage[], fromId: string, toId: string,
): MessageCheck {
  if (fromId === toId) return { ok: false, reason: 'se_stesso' };
  if (isBlocked(blocks, fromId, toId)) return { ok: false, reason: 'hai_bloccato' };
  // Chi è stato bloccato legge lo stesso messaggio di chi non accetta: il blocco non si rivela.
  if (isBlocked(blocks, toId, fromId)) return { ok: false, reason: 'non_disponibile' };
  if (!canSeeProfile(dir, fromId, toId)) return { ok: false, reason: 'non_visibile' };
  // A chi ti ha scritto si risponde sempre, qualunque sia la sua impostazione.
  if (dms.some((m) => m.fromId === toId && m.toId === fromId)) return { ok: true, reply: true };
  if (!profileFieldVisible(dir, fromId, toId, messagesFrom(toId))) return { ok: false, reason: 'non_accetta' };
  return { ok: true, reply: false };
}

export interface Conversation { otherId: string; messages: DirectMessage[]; latest: DirectMessage; incoming: boolean }

/** Conversazioni di una persona, la più recente prima. Chi hai bloccato non compare. */
export function conversationsOf(personId: string, dms: DirectMessage[], blocks: Block[]): Conversation[] {
  const byOther = new Map<string, DirectMessage[]>();
  for (const m of dms) {
    if (m.fromId !== personId && m.toId !== personId) continue;
    const other = m.fromId === personId ? m.toId : m.fromId;
    if (isBlocked(blocks, personId, other)) continue;
    byOther.set(other, [...(byOther.get(other) ?? []), m]);
  }
  return [...byOther].map(([otherId, list]) => {
    const messages = [...list].sort((a, b) => a.at.localeCompare(b.at));
    const latest = messages[messages.length - 1];
    return { otherId, messages, latest, incoming: latest.fromId === otherId };
  }).sort((a, b) => b.latest.at.localeCompare(a.latest.at));
}

export const messagesBetween = (a: string, b: string, dms: DirectMessage[]) => dms.filter(between(a, b)).sort((x, y) => x.at.localeCompare(y.at));

/** Chiave della conversazione nell'Inbox (per «Fatto»). */
export const dmKey = (otherId: string) => `dm:${otherId}`;

/** Ultimi messaggi da allegare a una segnalazione: solo della conversazione tra le due persone. */
export function reportExcerpt(me: string, other: string, dms: DirectMessage[], n: number): DirectMessage[] {
  return messagesBetween(me, other, dms).slice(-Math.min(n, REPORT_EXCERPT_MAX));
}

export const REPORT_REASON: Record<ReportReason, string> = {
  molestie: 'Molestie, minacce o insulti',
  spam: 'Messaggi indesiderati o ripetuti',
  inappropriato: 'Contenuti inappropriati',
  altro: 'Altro motivo',
};
