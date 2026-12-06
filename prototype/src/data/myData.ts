/**
 * I miei dati (B-29): esportazione e impatto della cancellazione.
 * Funzioni pure, uguali a quelle del server (public.my_data_export, authz.deletion_blockers).
 * Principio: la copia contiene i dati DELLA persona, non quelli degli altri (art. 15, par. 4 GDPR).
 */
import type { Directory, Grant, LinkItem, Profile, SharedObject } from '../auth/types';
import type { AuditEntry } from './audit';

export const COOLING_OFF_DAYS = 30;
export const ANON_NAME = 'Persona che ha lasciato ORA!';

interface Msg { objectId: string; authorId: string; text: string; at: string }

export interface ExportInput {
  dir: Directory;
  personId: string;
  profile?: Profile;
  objects: SharedObject[];
  links: LinkItem[];
  messages: Msg[];
  rsvp: Record<string, string | undefined>;
  favorites: string[];
  audit: AuditEntry[];
  generatedAt: string;
  /** Messaggi diretti (B-30): nella copia vanno solo quelli scritti dalla persona, senza il nome di chi li ha ricevuti. */
  dms?: { fromId: string; toId: string; text: string; at: string }[];
}

const scopeLabel = (dir: Directory, id: string) => dir.orgs.find((o) => o.id === id)?.name ?? dir.groups.find((g) => g.id === id)?.name ?? id;

/** Destinatario di una concessione senza nomi di altre persone. */
function grantOut(dir: Directory, me: string, g: Grant) {
  if (g.subject.type === 'person') return { destinatario: g.subject.id === me ? 'tu' : 'un’altra persona (accesso personale)', diritto: g.right };
  return {
    destinatario: scopeLabel(dir, g.subject.id) + (g.subject.type === 'org' && g.subject.includeDescendants ? ' e i livelli sotto' : ''),
    diritto: g.right,
  };
}

export function buildExport(x: ExportInput) {
  const { dir, personId: me } = x;
  const person = dir.people.find((p) => p.id === me)!;
  const own = <T extends { ownerId: string }>(l: T[]) => l.filter((o) => o.ownerId === me);
  const titleOf = (id: string) => x.objects.find((o) => o.id === id)?.title ?? 'contenuto non più disponibile';
  return {
    informazioni: {
      generato_il: x.generatedAt,
      formato: 'ORA! esportazione dati personali, versione 1',
      nota: 'Contiene i tuoi dati. I nomi delle altre persone sono omessi per tutelare i loro diritti.',
    },
    profilo: {
      nome: person.name,
      ...(x.profile ? {
        pronomi: x.profile.pronouns ?? null,
        presentazione: x.profile.bio ?? null,
        competenze: x.profile.skills,
        disponibilita: x.profile.availability,
        telefono: x.profile.phone ?? null,
        contatto_preferito: x.profile.contactPref,
        collegamenti: x.profile.links,
        visibilita: x.profile.visibility,
      } : {}),
    },
    appartenenze: dir.memberships.filter((m) => m.personId === me).map((m) => ({
      spazio: scopeLabel(dir, m.scope.id),
      tipo: m.scope.type === 'org' ? 'organizzazione' : 'gruppo o progetto',
      ruolo: m.role,
      stato: m.status,
      ...(m.invite ? { invito: { ricevuto_il: m.invite.at, messaggio: m.invite.note ?? null } } : {}),
    })),
    contenuti_creati: own(x.objects).map((o) => ({
      tipo: o.kind, titolo: o.title, spazio: scopeLabel(dir, o.homeScope.id), condiviso_con: o.grants.map((g) => grantOut(dir, me, g)),
    })),
    collegamenti_aggiunti: own(x.links).map((l) => ({
      titolo: l.title, indirizzo: l.url, nota: l.note ?? null, spazio: scopeLabel(dir, l.homeScope.id), condiviso_con: l.grants.map((g) => grantOut(dir, me, g)),
    })),
    messaggi_scritti: x.messages.filter((m) => m.authorId === me).map((m) => ({ in: titleOf(m.objectId), testo: m.text, il: m.at })),
    risposte_agli_eventi: Object.entries(x.rsvp).filter(([, v]) => v).map(([id, v]) => ({ evento: titleOf(id), risposta: v })),
    messaggi_diretti_scritti: (() => {
      const mine = (x.dms ?? []).filter((m) => m.fromId === me).sort((a, b) => a.at.localeCompare(b.at));
      const order = [...new Set(mine.map((m) => m.toId))];
      return mine.map((m) => ({ conversazione: `Conversazione ${order.indexOf(m.toId) + 1}`, testo: m.text, il: m.at }));
    })(),
    preferiti: x.favorites.map((id) => x.objects.find((o) => o.id === id)?.title ?? scopeLabel(dir, id)),
    // Solo le azioni compiute da te: le righe scritte da altri restano a chi coordina gli spazi.
    azioni_sui_permessi: x.audit.filter((e) => e.actorId === me).map((e) => ({ il: e.at, azione: e.text })),
  };
}

export type MyExport = ReturnType<typeof buildExport>;

/** Riepilogo per l'interfaccia: quante cose ci sono in ogni sezione. */
export function exportCounts(e: MyExport) {
  return {
    appartenenze: e.appartenenze.length,
    contenuti: e.contenuti_creati.length + e.collegamenti_aggiunti.length,
    messaggi: e.messaggi_scritti.length,
    diretti: e.messaggi_diretti_scritti.length,
    risposte: e.risposte_agli_eventi.length,
    preferiti: e.preferiti.length,
    azioni: e.azioni_sui_permessi.length,
  };
}

/** Pagina leggibile, senza script né risorse esterne. */
export function exportHtml(e: MyExport): string {
  const esc = (s: unknown) => String(s ?? '—').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
  const table = (rows: Record<string, unknown>[]) => rows.length === 0 ? '<p>Nessun dato.</p>'
    : `<table><thead><tr>${Object.keys(rows[0]).map((k) => `<th scope="col">${esc(k.replace(/_/g, ' '))}</th>`).join('')}</tr></thead><tbody>${
      rows.map((r) => `<tr>${Object.values(r).map((v) => `<td>${esc(typeof v === 'object' && v !== null ? JSON.stringify(v) : v)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
  const sec = (t: string, body: string) => `<section><h2>${esc(t)}</h2>${body}</section>`;
  const prof = Object.entries(e.profilo).map(([k, v]) => `<dt>${esc(k.replace(/_/g, ' '))}</dt><dd>${esc(Array.isArray(v) ? v.join(', ') : typeof v === 'object' && v !== null ? JSON.stringify(v) : v)}</dd>`).join('');
  return `<!DOCTYPE html><html lang="it"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>I tuoi dati — ORA!</title>
<style>body{font:16px/1.5 system-ui,sans-serif;max-width:60rem;margin:2rem auto;padding:0 1rem;color:#242620}table{border-collapse:collapse;width:100%;margin:.5rem 0 1.5rem}th,td{border:1px solid #ccc;padding:.4rem;text-align:left;vertical-align:top}dt{font-weight:700}dd{margin:0 0 .5rem}</style></head><body>
<h1>I tuoi dati in ORA!</h1><p>Generato il ${esc(e.informazioni.generato_il)}. ${esc(e.informazioni.nota)}</p>
${sec('Profilo', `<dl>${prof}</dl>`)}
${sec('Appartenenze', table(e.appartenenze))}
${sec('Contenuti creati', table(e.contenuti_creati))}
${sec('Collegamenti aggiunti', table(e.collegamenti_aggiunti))}
${sec('Messaggi scritti', table(e.messaggi_scritti))}
${sec('Messaggi diretti scritti', table(e.messaggi_diretti_scritti))}
${sec('Risposte agli eventi', table(e.risposte_agli_eventi))}
${sec('Preferiti', table(e.preferiti.map((p) => ({ preferito: p }))))}
${sec('Azioni sui permessi', table(e.azioni_sui_permessi))}
</body></html>`;
}

export interface DeletionImpact {
  /** Spazi che la persona coordina da sola: la cancellazione aspetta un passaggio di consegne. */
  soleCoordinator: string[];
  /** Contenuti visibili solo a lei: si cancellano. */
  privateItems: { id: string; title: string }[];
  /** Contenuti condivisi: restano, passano a chi coordina lo spazio in cui sono nati. */
  transferred: { id: string; title: string; toScope: string; to: string[] }[];
  messages: number;
  memberships: number;
}

const coordinatorsOf = (dir: Directory, scopeId: string, except: string) =>
  dir.memberships.filter((m) => m.scope.id === scopeId && m.status === 'attiva' && m.role === 'coordinatore' && m.personId !== except).map((m) => m.personId);

export function deletionImpact(dir: Directory, personId: string, items: (SharedObject | LinkItem)[], messages: Msg[]): DeletionImpact {
  const coordinated = dir.memberships.filter((m) => m.personId === personId && m.status === 'attiva' && m.role === 'coordinatore').map((m) => m.scope.id);
  const own = items.filter((o) => o.ownerId === personId);
  return {
    soleCoordinator: coordinated.filter((s) => coordinatorsOf(dir, s, personId).length === 0),
    privateItems: own.filter((o) => o.grants.every((g) => g.subject.type === 'person' && g.subject.id === personId)).map((o) => ({ id: o.id, title: o.title })),
    transferred: own.filter((o) => o.grants.some((g) => !(g.subject.type === 'person' && g.subject.id === personId)))
      .map((o) => ({ id: o.id, title: o.title, toScope: o.homeScope.id, to: coordinatorsOf(dir, o.homeScope.id, personId) })),
    messages: messages.filter((m) => m.authorId === personId).length,
    memberships: dir.memberships.filter((m) => m.personId === personId).length,
  };
}

export const addDays = (iso: string, days: number) => {
  const d = new Date(iso);
  d.setDate(d.getDate() + days);
  return d.toISOString();
};
