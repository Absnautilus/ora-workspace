import { can, effectiveRight, membershipsOf, visibleTo } from '../auth/engine';
import type { EffectiveMembership, JoinMode, JoinRule, Role, SharedObject } from '../auth/types';
import { directory as dir, events, inbox, messages, NOW, tasks, type InboxEntry, type InboxKind } from './fixtures';

export const person = (id: string) => dir.people.find((p) => p.id === id)!;
export const org = (id: string) => dir.orgs.find((o) => o.id === id);
export const group = (id: string) => dir.groups.find((g) => g.id === id);

export function scopeName(s: { type: 'org' | 'group'; id: string }): string {
  return (s.type === 'org' ? org(s.id)?.name : group(s.id)?.name) ?? s.id;
}

export const spaceName = (id: string) => org(id)?.name ?? group(id)?.name ?? id;

/** Membership attive, incluse quelle automatiche derivate da regole di ingresso. */
export function myMemberships(personId: string): EffectiveMembership[] {
  return membershipsOf(dir, personId);
}
export const membershipIn = (personId: string, scopeId: string) => membershipsOf(dir, personId).find((m) => m.scope.id === scopeId);

/** Contesti in cui lo STESSO oggetto appare (nessuna copia). */
export function contextsOf(o: SharedObject): string[] {
  const out = [scopeName(o.homeScope)];
  for (const g of o.grants) {
    if (g.subject.type === 'person') continue;
    const n = scopeName(g.subject);
    if (!out.includes(n)) out.push(g.subject.type === 'org' && g.subject.includeDescendants ? `${n} e sotto-livelli` : n);
  }
  return out;
}

export function visibleEvents(personId: string, objs: Map<string, SharedObject>) {
  return visibleTo(dir, personId, objs, events)
    .map((e) => ({ ...e, obj: objs.get(e.objectId)! }))
    .sort((a, b) => a.start.localeCompare(b.start));
}

export function myTasks(personId: string, objs: Map<string, SharedObject>) {
  return visibleTo(dir, personId, objs, tasks)
    .filter((t) => t.assigneeId === personId)
    .map((t) => ({ ...t, obj: objs.get(t.objectId)! }))
    .sort((a, b) => a.due.localeCompare(b.due));
}

export interface Thread {
  objectId: string;
  obj: SharedObject;
  entries: InboxEntry[];
  latest: InboxEntry;
  kinds: InboxKind[];
  needsAction: boolean;
}

const ACTION_KINDS: InboxKind[] = ['richiesta', 'menzione', 'assegnazione', 'invito'];

/** Inbox unificata: una riga per oggetto, notifiche raggruppate e filtrate per permessi. */
export function inboxThreads(personId: string, objs: Map<string, SharedObject>): Thread[] {
  const mine = visibleTo(dir, personId, objs, inbox.filter((i) => i.recipientId === personId));
  const by = new Map<string, InboxEntry[]>();
  for (const e of mine) by.set(e.objectId, [...(by.get(e.objectId) ?? []), e]);
  return [...by.entries()]
    .map(([objectId, entries]) => {
      entries.sort((a, b) => b.at.localeCompare(a.at));
      const kinds = [...new Set(entries.map((e) => e.kind))];
      return { objectId, obj: objs.get(objectId)!, entries, latest: entries[0], kinds, needsAction: kinds.some((k) => ACTION_KINDS.includes(k)) };
    })
    .sort((a, b) => b.latest.at.localeCompare(a.latest.at));
}

export function messagesFor(objectId: string, extra: { objectId: string; authorId: string; text: string; at: string }[]) {
  return [...messages, ...extra].filter((m) => m.objectId === objectId).sort((a, b) => a.at.localeCompare(b.at));
}

export function searchAll(personId: string, objs: Map<string, SharedObject>, q: string) {
  const needle = q.trim().toLowerCase();
  if (!needle) return { objects: [], spaces: [] };
  const found = [...objs.values()].filter((o) => o.title.toLowerCase().includes(needle) && can(dir, personId, o, 'lettura'));
  // Gli spazi sono individuabili (directory pubblica interna), i contenuti no.
  const spaces = [...dir.orgs, ...dir.groups].filter((s) => s.name.toLowerCase().includes(needle));
  return { objects: found, spaces };
}

export const rightOf = (personId: string, o: SharedObject) => effectiveRight(dir, personId, o);

// ——— Date in italiano, sempre in testo (mai solo colore) ———
const dayFmt = new Intl.DateTimeFormat('it-IT', { weekday: 'long', day: 'numeric', month: 'long' });
const timeFmt = new Intl.DateTimeFormat('it-IT', { hour: '2-digit', minute: '2-digit' });
const sameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString();

export function dayLabel(iso: string): string {
  const d = new Date(iso);
  const tomorrow = new Date(NOW);
  tomorrow.setDate(NOW.getDate() + 1);
  if (sameDay(d, NOW)) return 'Oggi';
  if (sameDay(d, tomorrow)) return 'Domani';
  const s = dayFmt.format(d);
  return s.charAt(0).toUpperCase() + s.slice(1);
}
export const timeLabel = (iso: string) => timeFmt.format(new Date(iso));
export function relative(iso: string): string {
  const mins = Math.round((NOW.getTime() - new Date(iso).getTime()) / 60000);
  if (mins < 1) return 'adesso';
  if (mins < 60) return `${mins} min fa`;
  const h = Math.round(mins / 60);
  if (h < 24) return `${h} h fa`;
  return dayLabel(iso).toLowerCase() === 'oggi' ? 'oggi' : `${Math.round(h / 24)} g fa`;
}
export const dueLabel = (iso: string) => {
  const l = dayLabel(iso + 'T12:00');
  return l === 'Oggi' ? 'Scade oggi' : l === 'Domani' ? 'Scade domani' : `Scade ${l.toLowerCase()}`;
};

export const KIND_LABEL: Record<SharedObject['kind'], string> = {
  evento: 'Evento', attivita: 'Attività', documento: 'Documento', discussione: 'Discussione', progetto: 'Progetto',
};
export const INBOX_LABEL: Record<InboxKind, string> = {
  menzione: 'Ti ha menzionato', richiesta: 'Richiesta di approvazione', messaggio: 'Messaggio',
  aggiornamento: 'Aggiornamento', invito: 'Invito', assegnazione: 'Assegnata a te',
};

/** Dove si apre un oggetto: sempre la sua pagina canonica, unica. */
export function objectSection(o: SharedObject): 'agenda' | 'lavoro' {
  return o.kind === 'evento' ? 'agenda' : 'lavoro';
}

import { descriptions } from './fixtures';
export const descriptionOf = (id: string) => descriptions[id] ?? '';

// ——— Tipi di spazio e livelli ———
export type SpaceKind = 'nazionale' | 'regionale' | 'provinciale' | 'comunale' | 'circolo' | 'gruppo' | 'progetto';
export const LEVELS = ['nazionale', 'regionale', 'provinciale', 'comunale', 'circolo'] as const;
export const SPACE_LABEL: Record<SpaceKind, string> = {
  nazionale: 'Nazionale', regionale: 'Regionale', provinciale: 'Provinciale', comunale: 'Comunale',
  circolo: 'Circolo', gruppo: 'Gruppo', progetto: 'Progetto',
};
export function spaceKind(id: string): SpaceKind {
  const o = org(id);
  if (o) return o.level;
  return group(id)?.kind === 'progetto' ? 'progetto' : 'gruppo';
}
/** 1 = nazionale … 5 = circolo; null per gruppi e progetti (trasversali). */
export function levelOf(id: string): number | null {
  const o = org(id);
  return o ? LEVELS.indexOf(o.level) + 1 : null;
}

// ——— Priorità: tre livelli, stessa regola ovunque ———
export type Priority = 'urgente' | 'da_fare' | 'da_leggere';
export const PRIORITY_ORDER: Priority[] = ['urgente', 'da_fare', 'da_leggere'];
export const PRIORITY_LABEL: Record<Priority, string> = { urgente: 'Urgente', da_fare: 'Importante', da_leggere: 'Da leggere' };
export const PRIORITY_HELP: Record<Priority, string> = {
  urgente: 'Scade oggi o aspetta una tua decisione',
  da_fare: 'Ti hanno menzionato, assegnato o invitato, o scade entro 3 giorni',
  da_leggere: 'Messaggi e aggiornamenti',
};
export function threadPriority(t: Thread, dueToday = (_id: string) => false): Priority {
  if (t.kinds.includes('richiesta') || dueToday(t.objectId)) return 'urgente';
  if (t.needsAction) return 'da_fare';
  return 'da_leggere';
}
export function taskPriority(due: string, today = '2026-12-04'): Priority {
  if (due <= today) return 'urgente';
  const d = (new Date(due).getTime() - new Date(today).getTime()) / 86400000;
  return d <= 3 ? 'da_fare' : 'da_leggere';
}

/** Come contextsOf, ma con gli id per mostrare il segno di ciascuno spazio. */
export function contextIdsOf(o: SharedObject): { id: string; withDescendants: boolean }[] {
  const out = [{ id: o.homeScope.id, withDescendants: false }];
  for (const g of o.grants) {
    if (g.subject.type === 'person' || out.some((x) => x.id === g.subject.id)) continue;
    out.push({ id: g.subject.id, withDescendants: g.subject.type === 'org' && !!g.subject.includeDescendants });
  }
  return out;
}

// ——— Nidificazione: gruppi ospitati da uno spazio territoriale ———
/** Gruppi di primo livello ospitati da uno spazio territoriale (i sottogruppi stanno sotto il loro genitore). */
export const groupsHostedBy = (orgId: string) => dir.groups.filter((g) => g.hostOrgId === orgId && !g.parentGroupId);
export const subgroupsOf = (groupId: string) => dir.groups.filter((g) => g.parentGroupId === groupId);
/** Catena dal nazionale fino allo spazio (un gruppo è appeso al suo spazio ospitante). */
export function chainOf(id: string): string[] {
  const g = group(id);
  const base = g ? g.hostOrgId : id;
  const up: string[] = [];
  for (let cur = org(base); cur; cur = cur.parentId ? org(cur.parentId) : undefined) up.unshift(cur.id);
  const groups: string[] = [];
  for (let cur = g; cur; cur = cur.parentGroupId ? group(cur.parentGroupId) : undefined) groups.unshift(cur.id);
  return [...up, ...groups];
}
export const RIGHT_LABEL: Record<string, string> = { lettura: 'Puoi leggere', commento: 'Puoi commentare', modifica: 'Puoi modificare', gestione: 'Puoi gestire' };

export const ROLE_LABEL: Record<Role, string> = {
  iscritto: 'Iscritto/a', volontario: 'Volontario/a', collaboratore: 'Collabora', coordinatore: 'Coordina', amministratore: 'Amministra',
};
const ROLE_NOUN: Record<Role, string> = {
  iscritto: 'iscritti', volontario: 'volontari', collaboratore: 'collaboratori', coordinatore: 'coordinatori', amministratore: 'amministratori',
};
export const JOIN_MODE: Record<JoinMode, { label: string; help: string }> = {
  aperto: { label: 'Aperto', help: 'Chiunque nella rete può entrare con un tocco.' },
  su_richiesta: { label: 'Su richiesta', help: 'Si chiede di entrare; decide chi coordina.' },
  su_invito: { label: 'Solo su invito', help: 'Si entra solo se chi coordina ti invita.' },
};
/** La regola in parole, per chi la legge e per chi la configura. */
export function ruleText(r: JoinRule): { who: string; effect: string } {
  const src = spaceName(r.from.id);
  const lvl = r.minRole && r.minRole !== 'iscritto' ? ` (da ${ROLE_NOUN[r.minRole]} in su)` : '';
  const desc = r.from.type === 'org' && r.from.includeDescendants ? ' e dei suoi sotto-livelli' : '';
  return {
    who: `Chi fa parte di ${src}${desc}${lvl}`,
    effect: r.effect === 'automatico' ? 'entra automaticamente' : 'entra con un tocco, senza approvazione',
  };
}

// ——— Collegamenti esterni ———
import type { LinkItem, LinkService } from '../auth/types';
export const SERVICE_LABEL: Record<LinkService, string> = {
  archivio: 'Archivio e file', social: 'Social', riunione: 'Videochiamata', modulo: 'Modulo', chat: 'Chat', sito: 'Sito',
};
/** Servizi noti, riconosciuti dal dominio. Il nome mostrato è testo, non un logo: niente marchi, niente sola icona. */
const KNOWN: [RegExp, LinkService, string][] = [
  [/(^|\.)drive\.google\.com$/, 'archivio', 'Google Drive'],
  [/(^|\.)docs\.google\.com$/, 'archivio', 'Google Documenti'],
  [/(^|\.)(onedrive\.live\.com|1drv\.ms|sharepoint\.com)$/, 'archivio', 'OneDrive'],
  [/(^|\.)dropbox\.com$/, 'archivio', 'Dropbox'],
  [/(^|\.)figma\.com$/, 'archivio', 'Figma'],
  [/(^|\.)canva\.com$/, 'archivio', 'Canva'],
  [/(^|\.)notion\.(so|site)$/, 'archivio', 'Notion'],
  [/(^|\.)instagram\.com$/, 'social', 'Instagram'],
  [/(^|\.)(facebook\.com|fb\.me)$/, 'social', 'Facebook'],
  [/(^|\.)(x\.com|twitter\.com)$/, 'social', 'X'],
  [/(^|\.)tiktok\.com$/, 'social', 'TikTok'],
  [/(^|\.)(youtube\.com|youtu\.be)$/, 'social', 'YouTube'],
  [/(^|\.)linkedin\.com$/, 'social', 'LinkedIn'],
  [/(^|\.)(bsky\.app|mastodon\.social)$/, 'social', 'Social'],
  [/(^|\.)(t\.me|telegram\.me)$/, 'chat', 'Telegram'],
  [/(^|\.)(chat\.whatsapp\.com|wa\.me|whatsapp\.com)$/, 'chat', 'WhatsApp'],
  [/(^|\.)signal\.(group|me)$/, 'chat', 'Signal'],
  [/(^|\.)meet\.google\.com$/, 'riunione', 'Google Meet'],
  [/(^|\.)zoom\.us$/, 'riunione', 'Zoom'],
  [/(^|\.)meet\.jit\.si$/, 'riunione', 'Jitsi'],
  [/(^|\.)teams\.(microsoft|live)\.com$/, 'riunione', 'Teams'],
  [/(^|\.)(forms\.gle|typeform\.com|tally\.so)$/, 'modulo', 'Modulo online'],
];

export type ParsedUrl = { ok: true; url: string; host: string; service: LinkService; serviceName: string } | { ok: false; error: string };

/** Accetta solo http(s). Aggiunge https:// se manca. Rifiuta javascript:, data: e indirizzi senza dominio. */
export function parseLink(raw: string): ParsedUrl {
  const t = raw.trim();
  if (!t) return { ok: false, error: 'Incolla un indirizzo.' };
  if (/^[a-z][a-z0-9+.-]*:/i.test(t) && !/^https?:\/\//i.test(t)) return { ok: false, error: 'Sono accettati solo indirizzi web che iniziano con https://.' };
  let u: URL;
  try { u = new URL(/^https?:\/\//i.test(t) ? t : `https://${t}`); } catch { return { ok: false, error: 'Questo non sembra un indirizzo web. Esempio: https://drive.google.com/…' }; }
  if (!u.hostname.includes('.') || /\s/.test(t)) return { ok: false, error: 'Questo non sembra un indirizzo web. Esempio: https://drive.google.com/…' };
  const host = u.hostname.replace(/^www\./, '');
  const k = KNOWN.find(([re]) => re.test(host));
  return { ok: true, url: u.toString(), host, service: k?.[1] ?? 'sito', serviceName: k?.[2] ?? host };
}
export const hostOf = (url: string) => { const p = parseLink(url); return p.ok ? p.host : url; };
export const serviceNameOf = (url: string) => { const p = parseLink(url); return p.ok ? p.serviceName : ''; };

/** I servizi dove il permesso NON passa da ORA!: va concesso anche lì. */
export const EXTERNAL_PERMISSIONS: LinkService[] = ['archivio', 'modulo', 'chat'];

export function linksIn(viewerId: string, spaceId: string, all: LinkItem[]): LinkItem[] {
  return all.filter((l) => (l.homeScope.id === spaceId || l.grants.some((g) => g.subject.id === spaceId && g.subject.type !== 'person'))
    && can(dir, viewerId, l, 'lettura'));
}
