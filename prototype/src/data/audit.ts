/**
 * Registro delle modifiche ai permessi (B-28). Dati SINTETICI.
 * In produzione lo scrivono solo i trigger del database (public.access_log): nessuno lo modifica o lo cancella.
 * Qui ogni azione del prototipo aggiunge una riga in memoria.
 */
export type AuditKind = 'condivisione' | 'membership' | 'regola' | 'contenuto' | 'collegamento';

export interface AuditEntry {
  id: string;
  at: string;
  /** null = sistema (regole automatiche, dati iniziali). */
  actorId: string | null;
  kind: AuditKind;
  /** Spazi coinvolti: la riga la legge solo chi coordina almeno uno di questi. */
  scopeIds: string[];
  objectId?: string;
  /** Persona interessata, se la modifica riguarda qualcuno in particolare. */
  personId?: string;
  /** Destinatari (spazi o persone) le cui concessioni sono cambiate: servono a dire «chi l'ha dato e quando». */
  subjects?: string[];
  /** Frase che segue il nome di chi ha agito, es. «ha dato commento a Circolo NoLo». */
  text: string;
}

/** Il registro parte da qui: le concessioni più vecchie risultano «presenti all’avvio del registro». */
export const AUDIT_START = '2026-11-10T00:00';

export const auditSeed: AuditEntry[] = [
  { id: 'a01', at: '2026-11-10T09:15', actorId: 'p-luca', kind: 'regola', scopeIds: ['g-grafica', 'g-grafica-naz'], text: 'ha aggiunto una regola a Gruppo Grafica: chi è in Rete Grafica nazionale entra automaticamente, come collaboratore/trice' },
  { id: 'a02', at: '2026-11-10T09:18', actorId: 'p-luca', kind: 'regola', scopeIds: ['g-grafica', 'circ-navigli'], text: 'ha aggiunto una regola a Gruppo Grafica: chi è almeno volontario/a in Circolo Navigli entra con un tocco' },
  { id: 'a03', subjects: ['prov-mi'], at: '2026-11-12T11:00', actorId: 'p-sara', kind: 'condivisione', scopeIds: ['prov-mi'], objectId: 'ev-formazione', text: 'ha condiviso «Formazione per chi inizia» con ORA! Milano Provincia e i livelli sotto (commento)' },
  { id: 'a04', subjects: ['g-grafica'], at: '2026-11-15T17:30', actorId: 'p-luca', kind: 'condivisione', scopeIds: ['circ-navigli', 'g-grafica'], objectId: 'doc-kit', text: 'ha dato «modifica» a Gruppo Grafica su «Kit grafico del circolo»' },
  { id: 'a05', subjects: ['circ-nolo'], at: '2026-11-20T10:05', actorId: 'p-davide', kind: 'condivisione', scopeIds: ['g-ambiente', 'circ-nolo'], objectId: 'ev-pulizia', text: 'ha condiviso «Pulizia del parco Trotter» con Circolo NoLo (commento)' },
  { id: 'a06', subjects: ['circ-navigli'], at: '2026-11-21T08:40', actorId: 'p-davide', kind: 'condivisione', scopeIds: ['g-ambiente', 'circ-navigli'], objectId: 'ev-pulizia', text: 'ha condiviso «Pulizia del parco Trotter» con Circolo Navigli (lettura)' },
  { id: 'a07', subjects: ['p-marco'], at: '2026-11-28T19:10', actorId: 'p-luca', kind: 'condivisione', scopeIds: ['circ-navigli'], objectId: 'ev-direttivo', personId: 'p-marco', text: 'ha invitato personalmente Marco Bellini a «Direttivo del Circolo Navigli» (commento)' },
  { id: 'a08', subjects: ['p-luca'], at: '2026-11-30T12:00', actorId: 'p-sara', kind: 'condivisione', scopeIds: ['prov-mi'], objectId: 'ev-coord-prov', personId: 'p-luca', text: 'ha invitato personalmente Luca Moretti a «Coordinamento provinciale» (commento)' },
  { id: 'a09', subjects: ['p-sara'], at: '2026-12-01T16:20', actorId: 'p-luca', kind: 'condivisione', scopeIds: ['circ-navigli'], objectId: 'doc-sala', personId: 'p-sara', text: 'ha dato «gestione» a Sara Conti su «Richiesta sala civica per l’assemblea»' },
  { id: 'a10', at: '2026-12-02T09:00', actorId: null, kind: 'membership', scopeIds: ['g-grafica', 'g-grafica-naz'], personId: 'p-sara', text: 'Sara Conti è entrata automaticamente in Gruppo Grafica, tramite Rete Grafica nazionale' },
  { id: 'a11', at: '2026-12-03T14:30', actorId: 'p-irene', kind: 'membership', scopeIds: ['g-grafica'], personId: 'p-irene', text: 'ha chiesto di entrare in Gruppo Grafica' },
  { id: 'a12', at: '2026-12-04T08:40', actorId: 'p-luca', kind: 'membership', scopeIds: ['g-grafica'], personId: 'p-giulia', text: 'ha invitato Giulia Ferri in Gruppo Grafica' },
];
