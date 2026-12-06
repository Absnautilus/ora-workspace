/**
 * DATI SINTETICI. Nomi, organizzazioni e numeri sono inventati.
 * Nessun dato reale di persone iscritte deve mai entrare in questo file.
 */
import type { DirectMessage } from './directMessages';
import type { Directory, LinkItem, Profile, SharedObject } from '../auth/types';

/** "Adesso" fisso, per rendere il prototipo riproducibile. */
export const NOW = new Date('2026-12-04T09:00:00');

export const directory: Directory = {
  orgs: [
    { id: 'naz', name: 'ORA! Nazionale', level: 'nazionale', parentId: null, members: 4800 },
    { id: 'reg-lom', name: 'ORA! Lombardia', level: 'regionale', parentId: 'naz', members: 900 },
    { id: 'prov-mi', name: 'ORA! Milano Provincia', level: 'provinciale', parentId: 'reg-lom', members: 120 },
    { id: 'com-mi', name: 'ORA! Comune di Milano', level: 'comunale', parentId: 'prov-mi', members: 60 },
    { id: 'circ-navigli', name: 'Circolo Navigli', level: 'circolo', parentId: 'com-mi', members: 42 },
    { id: 'circ-nolo', name: 'Circolo NoLo', level: 'circolo', parentId: 'com-mi', members: 37 },
    { id: 'prov-bg', name: 'ORA! Bergamo Provincia', level: 'provinciale', parentId: 'reg-lom', members: 75 },
    { id: 'reg-pie', name: 'ORA! Piemonte', level: 'regionale', parentId: 'naz', members: 610 },
    { id: 'prov-to', name: 'ORA! Torino Provincia', level: 'provinciale', parentId: 'reg-pie', members: 140 },
    { id: 'circ-sansalvario', name: 'Circolo San Salvario', level: 'circolo', parentId: 'prov-to', members: 29 },
  ],
  groups: [
    {
      id: 'g-ambiente', name: 'Gruppo Ambiente', kind: 'gruppo', hostOrgId: 'prov-mi', members: 18,
      policy: { mode: 'su_richiesta', rules: [
        { id: 'r-amb-prov', from: { type: 'org', id: 'prov-mi', includeDescendants: true }, minRole: 'volontario', effect: 'diretto', role: 'collaboratore' },
      ] },
    },
    { id: 'g-comunicazione', name: 'Gruppo Comunicazione', kind: 'gruppo', hostOrgId: 'reg-lom', members: 11, policy: { mode: 'su_invito', rules: [] } },
    { id: 'pr-scuole', name: 'Progetto Scuole Aperte', kind: 'progetto', hostOrgId: 'com-mi', members: 9, policy: { mode: 'aperto', rules: [] } },
    // Rete nazionale dei grafici: le persone che ne fanno parte entrano automaticamente nei gruppi grafica locali che lo prevedono.
    { id: 'g-grafica-naz', name: 'Rete Grafica nazionale', kind: 'gruppo', hostOrgId: 'naz', members: 14, policy: { mode: 'su_richiesta', rules: [] } },
    // Gruppo locale: nidificato nel Circolo Navigli, aperto anche a persone di altri circoli e del nazionale.
    {
      id: 'g-grafica', name: 'Gruppo Grafica', kind: 'gruppo', hostOrgId: 'circ-navigli', members: 5,
      policy: { mode: 'su_richiesta', rules: [
        { id: 'r-graf-naz', from: { type: 'group', id: 'g-grafica-naz' }, effect: 'automatico', role: 'collaboratore' },
        { id: 'r-graf-circ', from: { type: 'org', id: 'circ-navigli', includeDescendants: false }, minRole: 'volontario', effect: 'diretto', role: 'collaboratore' },
      ] },
    },
    // Sottogruppo (profondità 2): chi è nel gruppo genitore entra con un tocco; gli altri solo su invito.
    {
      id: 'g-grafica-social', name: 'Grafica · Social', kind: 'gruppo', hostOrgId: 'circ-navigli', parentGroupId: 'g-grafica', members: 3,
      policy: { mode: 'su_invito', rules: [
        { id: 'r-social-parent', from: { type: 'group', id: 'g-grafica' }, effect: 'diretto', role: 'collaboratore' },
      ] },
    },
  ],
  people: [
    { id: 'p-giulia', name: 'Giulia Ferri', initials: 'GF' },
    { id: 'p-marco', name: 'Marco Bellini', initials: 'MB' },
    { id: 'p-sara', name: 'Sara Conti', initials: 'SC' },
    { id: 'p-luca', name: 'Luca Moretti', initials: 'LM' },
    { id: 'p-anna', name: 'Anna Galli', initials: 'AG' },
    { id: 'p-davide', name: 'Davide Rinaldi', initials: 'DR' },
    { id: 'p-elena', name: 'Elena Fabbri', initials: 'EF' },
    { id: 'p-paolo', name: 'Paolo Serra', initials: 'PS' },
    { id: 'p-irene', name: 'Irene Valli', initials: 'IV' },
  ],
  memberships: [
    { personId: 'p-giulia', scope: { type: 'org', id: 'circ-navigli' }, role: 'iscritto', status: 'attiva' },
    // Invito aperto: Luca, che coordina il Gruppo Grafica, ha invitato Giulia (fotografa). Non concede nulla finché non accetta.
    { personId: 'p-giulia', scope: { type: 'group', id: 'g-grafica' }, role: 'collaboratore', status: 'invitato',
      invite: { by: 'p-luca', at: '2026-12-04T08:40', note: 'Ci servono foto per la locandina dell’assemblea: ti va di darci una mano?' } },

    { personId: 'p-marco', scope: { type: 'org', id: 'circ-navigli' }, role: 'volontario', status: 'attiva' },
    { personId: 'p-marco', scope: { type: 'group', id: 'g-ambiente' }, role: 'collaboratore', status: 'attiva' },
    { personId: 'p-marco', scope: { type: 'group', id: 'pr-scuole' }, role: 'collaboratore', status: 'attiva' },
    { personId: 'p-marco', scope: { type: 'group', id: 'g-grafica' }, role: 'collaboratore', status: 'attiva' },

    { personId: 'p-sara', scope: { type: 'org', id: 'prov-mi' }, role: 'coordinatore', status: 'attiva' },
    { personId: 'p-sara', scope: { type: 'org', id: 'circ-nolo' }, role: 'iscritto', status: 'attiva' },
    { personId: 'p-sara', scope: { type: 'group', id: 'g-comunicazione' }, role: 'collaboratore', status: 'attiva' },
    // Membership sospesa: non deve concedere nulla (revoca dinamica).
    { personId: 'p-sara', scope: { type: 'group', id: 'g-ambiente' }, role: 'collaboratore', status: 'sospesa' },

    { personId: 'p-luca', scope: { type: 'org', id: 'circ-navigli' }, role: 'coordinatore', status: 'attiva' },
    { personId: 'p-luca', scope: { type: 'group', id: 'g-grafica' }, role: 'coordinatore', status: 'attiva' },
    // Davide è del Circolo NoLo: accede alle risorse del gruppo, non a quelle riservate del Circolo Navigli.
    { personId: 'p-davide', scope: { type: 'group', id: 'g-grafica' }, role: 'collaboratore', status: 'attiva' },
    { personId: 'p-davide', scope: { type: 'group', id: 'g-grafica-social' }, role: 'coordinatore', status: 'attiva' },
    // Sara fa parte della Rete Grafica nazionale: entra AUTOMATICAMENTE nel Gruppo Grafica del Circolo Navigli.
    { personId: 'p-sara', scope: { type: 'group', id: 'g-grafica-naz' }, role: 'collaboratore', status: 'attiva' },
    // Richiesta in attesa per il Gruppo Grafica (la gestisce Luca).
    { personId: 'p-irene', scope: { type: 'org', id: 'circ-nolo' }, role: 'iscritto', status: 'attiva' },
    { personId: 'p-irene', scope: { type: 'group', id: 'g-grafica' }, role: 'collaboratore', status: 'in_attesa' },
    { personId: 'p-anna', scope: { type: 'org', id: 'reg-lom' }, role: 'coordinatore', status: 'attiva' },
    { personId: 'p-anna', scope: { type: 'group', id: 'g-comunicazione' }, role: 'coordinatore', status: 'attiva' },
    { personId: 'p-davide', scope: { type: 'org', id: 'circ-nolo' }, role: 'volontario', status: 'attiva' },
    { personId: 'p-davide', scope: { type: 'group', id: 'g-ambiente' }, role: 'coordinatore', status: 'attiva' },
    { personId: 'p-elena', scope: { type: 'group', id: 'pr-scuole' }, role: 'coordinatore', status: 'attiva' },
    { personId: 'p-elena', scope: { type: 'org', id: 'circ-sansalvario' }, role: 'iscritto', status: 'attiva' },
    { personId: 'p-paolo', scope: { type: 'org', id: 'prov-mi' }, role: 'volontario', status: 'in_attesa' },
    { personId: 'p-irene', scope: { type: 'org', id: 'prov-mi' }, role: 'iscritto', status: 'in_attesa' },
  ],
};

const o = (x: SharedObject) => x;

export const objects: SharedObject[] = [
  o({
    id: 'ev-pulizia', kind: 'evento', title: 'Pulizia del parco Trotter', ownerId: 'p-davide',
    homeScope: { type: 'group', id: 'g-ambiente' },
    grants: [
      { subject: { type: 'group', id: 'g-ambiente' }, right: 'modifica' },
      { subject: { type: 'org', id: 'circ-nolo', includeDescendants: false }, right: 'commento' },
      { subject: { type: 'org', id: 'circ-navigli', includeDescendants: false }, right: 'lettura' },
    ],
  }),
  o({
    id: 'ev-formazione', kind: 'evento', title: 'Formazione per chi inizia', ownerId: 'p-sara',
    homeScope: { type: 'org', id: 'prov-mi' },
    grants: [{ subject: { type: 'org', id: 'prov-mi', includeDescendants: true }, right: 'commento' }],
  }),
  o({
    id: 'ev-assemblea', kind: 'evento', title: 'Assemblea di circolo di dicembre', ownerId: 'p-luca',
    homeScope: { type: 'org', id: 'circ-navigli' },
    grants: [{ subject: { type: 'org', id: 'circ-navigli', includeDescendants: false }, right: 'commento' }],
  }),
  o({
    id: 'ev-coord-prov', kind: 'evento', title: 'Coordinamento provinciale', ownerId: 'p-sara',
    homeScope: { type: 'org', id: 'prov-mi' },
    grants: [
      { subject: { type: 'org', id: 'prov-mi', includeDescendants: false }, right: 'commento' },
      { subject: { type: 'person', id: 'p-luca' }, right: 'commento' },
    ],
  }),
  o({
    id: 'ev-regionale', kind: 'evento', title: 'Conferenza regionale d’inverno', ownerId: 'p-anna',
    homeScope: { type: 'org', id: 'reg-lom' },
    grants: [{ subject: { type: 'org', id: 'reg-lom', includeDescendants: true }, right: 'lettura' }],
  }),
  o({
    // Riservato: chi coordina livelli superiori NON lo vede (nessuna eredità dall'alto).
    id: 'ev-direttivo', kind: 'evento', title: 'Direttivo del Circolo Navigli', ownerId: 'p-luca',
    homeScope: { type: 'org', id: 'circ-navigli' },
    grants: [{ subject: { type: 'person', id: 'p-marco' }, right: 'commento' }],
  }),
  o({
    id: 'ev-torino', kind: 'evento', title: 'Incontro di quartiere a San Salvario', ownerId: 'p-elena',
    homeScope: { type: 'org', id: 'circ-sansalvario' },
    grants: [{ subject: { type: 'org', id: 'circ-sansalvario', includeDescendants: false }, right: 'commento' }],
  }),
  o({
    id: 'at-volantini', kind: 'attivita', title: 'Preparare i volantini per la pulizia del parco', ownerId: 'p-davide',
    homeScope: { type: 'group', id: 'g-ambiente' },
    grants: [{ subject: { type: 'group', id: 'g-ambiente' }, right: 'modifica' }],
  }),
  o({
    id: 'at-mappa', kind: 'attivita', title: 'Mappare le scuole del Municipio 2', ownerId: 'p-elena',
    homeScope: { type: 'group', id: 'pr-scuole' },
    grants: [
      { subject: { type: 'group', id: 'pr-scuole' }, right: 'modifica' },
      { subject: { type: 'org', id: 'circ-nolo', includeDescendants: false }, right: 'lettura' },
    ],
  }),
  o({
    id: 'at-report', kind: 'attivita', title: 'Rivedere la bozza del report trimestrale', ownerId: 'p-anna',
    homeScope: { type: 'group', id: 'g-comunicazione' },
    grants: [
      { subject: { type: 'group', id: 'g-comunicazione' }, right: 'commento' },
      { subject: { type: 'person', id: 'p-sara' }, right: 'modifica' },
    ],
  }),
  o({
    id: 'doc-sala', kind: 'documento', title: 'Richiesta sala civica per l’assemblea', ownerId: 'p-luca',
    homeScope: { type: 'org', id: 'circ-navigli' },
    grants: [
      { subject: { type: 'person', id: 'p-sara' }, right: 'gestione' },
      { subject: { type: 'org', id: 'circ-navigli', includeDescendants: false }, right: 'lettura' },
    ],
  }),
  o({
    id: 'doc-guida', kind: 'documento', title: 'Guida per chi inizia', ownerId: 'p-anna',
    homeScope: { type: 'org', id: 'naz' },
    grants: [{ subject: { type: 'org', id: 'naz', includeDescendants: true }, right: 'lettura' }],
  }),
  o({
    id: 'ds-benvenuto', kind: 'discussione', title: 'Benvenuto nel Circolo Navigli', ownerId: 'p-luca',
    homeScope: { type: 'org', id: 'circ-navigli' },
    grants: [{ subject: { type: 'org', id: 'circ-navigli', includeDescendants: false }, right: 'commento' }],
  }),
  o({
    // Era condiviso con il Gruppo Ambiente: la membership sospesa di Sara lo rende invisibile.
    id: 'doc-ambiente-budget', kind: 'documento', title: 'Budget del Gruppo Ambiente', ownerId: 'p-davide',
    homeScope: { type: 'group', id: 'g-ambiente' },
    grants: [{ subject: { type: 'group', id: 'g-ambiente' }, right: 'commento' }],
  }),
  o({
    // Risorsa del circolo condivisa ESPLICITAMENTE con il suo gruppo locale (nessuna eredità implicita).
    id: 'doc-kit', kind: 'documento', title: 'Kit grafico del circolo', ownerId: 'p-luca',
    homeScope: { type: 'org', id: 'circ-navigli' },
    grants: [
      { subject: { type: 'org', id: 'circ-navigli', includeDescendants: false }, right: 'lettura' },
      { subject: { type: 'group', id: 'g-grafica' }, right: 'modifica' },
    ],
  }),
  o({
    id: 'at-locandina', kind: 'attivita', title: 'Locandina per l’assemblea di dicembre', ownerId: 'p-luca',
    homeScope: { type: 'group', id: 'g-grafica' },
    grants: [{ subject: { type: 'group', id: 'g-grafica' }, right: 'modifica' }],
  }),
];

export const objectMap = new Map(objects.map((x) => [x.id, x]));

export interface EventInfo { objectId: string; start: string; end: string; place: string; }
export const events: EventInfo[] = [
  { objectId: 'ev-pulizia', start: '2026-12-06T10:00', end: '2026-12-06T12:30', place: 'Parco Trotter, ingresso via Padova' },
  { objectId: 'ev-formazione', start: '2026-12-09T19:00', end: '2026-12-09T20:30', place: 'Online' },
  { objectId: 'ev-assemblea', start: '2026-12-10T18:30', end: '2026-12-10T20:30', place: 'Sala civica, via Fittizia 12' },
  { objectId: 'ev-coord-prov', start: '2026-12-04T18:00', end: '2026-12-04T19:30', place: 'Sede provinciale' },
  { objectId: 'ev-regionale', start: '2026-12-13T10:00', end: '2026-12-13T17:00', place: 'Centro congressi (sede fittizia)' },
  { objectId: 'ev-direttivo', start: '2026-12-05T18:00', end: '2026-12-05T19:00', place: 'Sede del circolo' },
  { objectId: 'ev-torino', start: '2026-12-07T18:00', end: '2026-12-07T19:30', place: 'Sede del circolo' },
];

export type TaskStatus = 'da_fare' | 'in_corso' | 'in_revisione' | 'fatto';
export interface TaskInfo { objectId: string; assigneeId: string; due: string; status: TaskStatus; }
export const tasks: TaskInfo[] = [
  { objectId: 'at-volantini', assigneeId: 'p-marco', due: '2026-12-05', status: 'in_corso' },
  { objectId: 'at-mappa', assigneeId: 'p-marco', due: '2026-12-12', status: 'da_fare' },
  { objectId: 'at-report', assigneeId: 'p-sara', due: '2026-12-04', status: 'in_revisione' },
  { objectId: 'at-locandina', assigneeId: 'p-marco', due: '2026-12-08', status: 'da_fare' },
];

export type InboxKind = 'menzione' | 'richiesta' | 'messaggio' | 'aggiornamento' | 'invito' | 'assegnazione';
export interface InboxEntry {
  id: string; objectId: string; recipientId: string; fromId: string;
  kind: InboxKind; text: string; at: string;
}
export const inbox: InboxEntry[] = [
  { id: 'i1', objectId: 'ds-benvenuto', recipientId: 'p-giulia', fromId: 'p-luca', kind: 'menzione', text: '@Giulia benvenuta! Qui trovi le prossime attività del circolo.', at: '2026-12-03T17:40' },
  { id: 'i2', objectId: 'ev-formazione', recipientId: 'p-giulia', fromId: 'p-sara', kind: 'invito', text: 'Sei invitata alla formazione per chi inizia.', at: '2026-12-02T10:00' },
  { id: 'i3', objectId: 'doc-guida', recipientId: 'p-giulia', fromId: 'p-anna', kind: 'aggiornamento', text: 'La guida è stata aggiornata.', at: '2026-12-01T09:00' },

  { id: 'i4', objectId: 'at-volantini', recipientId: 'p-marco', fromId: 'p-davide', kind: 'messaggio', text: 'Ho caricato il logo nella cartella.', at: '2026-12-04T08:10' },
  { id: 'i5', objectId: 'at-volantini', recipientId: 'p-marco', fromId: 'p-davide', kind: 'messaggio', text: 'Ce la fai per domani mattina?', at: '2026-12-04T08:12' },
  { id: 'i6', objectId: 'ev-pulizia', recipientId: 'p-marco', fromId: 'p-davide', kind: 'aggiornamento', text: 'Punto di ritrovo spostato all’ingresso di via Padova.', at: '2026-12-03T21:00' },
  { id: 'i7', objectId: 'at-mappa', recipientId: 'p-marco', fromId: 'p-elena', kind: 'assegnazione', text: 'Ti ho assegnato la mappatura delle scuole.', at: '2026-12-02T15:30' },
  // Stesso evento notificato da due contesti: deve comparire una sola volta.
  { id: 'i8', objectId: 'ev-pulizia', recipientId: 'p-marco', fromId: 'p-luca', kind: 'aggiornamento', text: 'Il Circolo Navigli partecipa alla pulizia del parco.', at: '2026-12-03T21:05' },

  { id: 'i9', objectId: 'doc-sala', recipientId: 'p-sara', fromId: 'p-luca', kind: 'richiesta', text: 'Serve la tua approvazione per prenotare la sala civica.', at: '2026-12-03T19:20' },
  { id: 'i10', objectId: 'at-report', recipientId: 'p-sara', fromId: 'p-anna', kind: 'menzione', text: '@Sara puoi chiudere la revisione entro oggi?', at: '2026-12-04T07:50' },
  { id: 'i11', objectId: 'ev-coord-prov', recipientId: 'p-sara', fromId: 'p-luca', kind: 'messaggio', text: 'Aggiungo all’ordine del giorno la sala civica.', at: '2026-12-03T22:15' },
  // Notifica residua su un oggetto non più accessibile: va filtrata.
  { id: 'i12', objectId: 'doc-ambiente-budget', recipientId: 'p-sara', fromId: 'p-davide', kind: 'aggiornamento', text: 'Budget aggiornato.', at: '2026-12-04T08:30' },
];

export interface Message { objectId: string; authorId: string; text: string; at: string; }
export const messages: Message[] = [
  { objectId: 'ds-benvenuto', authorId: 'p-luca', text: '@Giulia benvenuta! Qui trovi le prossime attività del circolo.', at: '2026-12-03T17:40' },
  { objectId: 'ds-benvenuto', authorId: 'p-marco', text: 'Ciao Giulia! Sabato siamo al parco Trotter, se ti va.', at: '2026-12-03T18:02' },
  { objectId: 'at-volantini', authorId: 'p-davide', text: 'Ho caricato il logo nella cartella.', at: '2026-12-04T08:10' },
  { objectId: 'at-volantini', authorId: 'p-davide', text: 'Ce la fai per domani mattina?', at: '2026-12-04T08:12' },
  { objectId: 'ev-pulizia', authorId: 'p-davide', text: 'Punto di ritrovo spostato all’ingresso di via Padova.', at: '2026-12-03T21:00' },
  { objectId: 'ev-coord-prov', authorId: 'p-luca', text: 'Aggiungo all’ordine del giorno la sala civica.', at: '2026-12-03T22:15' },
  { objectId: 'at-report', authorId: 'p-anna', text: '@Sara puoi chiudere la revisione entro oggi?', at: '2026-12-04T07:50' },
  { objectId: 'doc-sala', authorId: 'p-luca', text: 'Serve la tua approvazione per prenotare la sala civica.', at: '2026-12-03T19:20' },
];

export const descriptions: Record<string, string> = {
  'ev-pulizia': 'Mattinata di pulizia con il Gruppo Ambiente e i circoli del quartiere. Guanti e sacchi forniti.',
  'ev-formazione': 'Un’ora e mezza per conoscere come funziona l’organizzazione e come partecipare.',
  'ev-assemblea': 'Ordine del giorno: bilancio dell’anno, calendario di gennaio, proposte delle persone iscritte.',
  'ev-coord-prov': 'Riunione mensile di coordinamento con i circoli della provincia.',
  'ev-regionale': 'Giornata di lavoro aperta a tutta la rete lombarda.',
  'ev-direttivo': 'Riunione riservata del direttivo.',
  'ev-torino': 'Incontro aperto con il quartiere.',
  'at-volantini': 'Formato A5, fronte e retro. Stampa entro venerdì.',
  'at-mappa': 'Raccogliere indirizzi e referenti delle scuole che aderiscono.',
  'at-report': 'Revisione finale prima dell’invio ai circoli.',
  'doc-sala': 'Richiesta di utilizzo della sala civica per l’assemblea del 10 dicembre, 18:30–20:30.',
  'doc-guida': 'Come orientarsi: spazi, ruoli, calendario, a chi chiedere aiuto.',
  'ds-benvenuto': 'Spazio di presentazione per chi si è appena iscritto.',
  'doc-ambiente-budget': 'Documento interno del gruppo.',
  'doc-kit': 'Logo, colori, caratteri e modelli per locandine e social del Circolo Navigli.',
  'at-locandina': 'Formato A3 e versione quadrata per i social. Usare il kit grafico del circolo.',
};

/** Modelli di accesso: pacchetti di risorse da collegare a un gruppo in un passo. */
export interface AccessTemplate {
  id: string; name: string; description: string;
  /** Spazio che possiede le risorse: solo chi lo coordina può applicare il modello. */
  ownerScopeId: string;
  items: { objectId: string; right: 'lettura' | 'commento' | 'modifica' }[];
}
export const accessTemplates: AccessTemplate[] = [
  {
    id: 'tpl-comunicazione', name: 'Comunicazione del circolo', ownerScopeId: 'circ-navigli',
    description: 'Per chi cura grafica e social: kit grafico, assemblea, sala e canale di benvenuto.',
    items: [
      { objectId: 'doc-kit', right: 'modifica' },
      { objectId: 'ev-assemblea', right: 'lettura' },
      { objectId: 'doc-sala', right: 'lettura' },
      { objectId: 'ds-benvenuto', right: 'lettura' },
    ],
  },
  {
    id: 'tpl-eventi', name: 'Eventi pubblici del circolo', ownerScopeId: 'circ-navigli',
    description: 'Solo gli eventi aperti, per poterli commentare e promuovere.',
    items: [{ objectId: 'ev-assemblea', right: 'commento' }],
  },
];

export const favoritesByPerson: Record<string, string[]> = {
  'p-luca': ['g-grafica', 'circ-navigli'],
  'p-giulia': [],
  'p-marco': ['ev-pulizia', 'g-ambiente'],
  'p-sara': ['prov-mi', 'doc-sala'],
};

/** Analytics aggregate per circolo/comune. Celle < 5 vanno soppresse. */
export interface AggregateRow { orgId: string; nuoveIscrizioni: number; partecipazioneEventi: number; onboardingCompletati: number; }
export const aggregates: AggregateRow[] = [
  { orgId: 'com-mi', nuoveIscrizioni: 6, partecipazioneEventi: 38, onboardingCompletati: 5 },
  { orgId: 'circ-navigli', nuoveIscrizioni: 9, partecipazioneEventi: 54, onboardingCompletati: 7 },
  { orgId: 'circ-nolo', nuoveIscrizioni: 3, partecipazioneEventi: 41, onboardingCompletati: 2 },
];
export const SUPPRESSION_THRESHOLD = 5;

/**
 * Collegamenti esterni: indirizzi INVENTATI (identificativi con «esempio»), mai account o cartelle reali.
 * Nel prototipo non si aprono: un avviso dice dove porterebbero.
 */
export const links: LinkItem[] = [
  {
    id: 'ln-drive-navigli', service: 'archivio', title: 'Cartella condivisa del circolo', ownerId: 'p-luca',
    url: 'https://drive.google.com/drive/folders/esempio-circolo-navigli',
    note: 'Verbali, volantini e foto degli eventi.',
    homeScope: { type: 'org', id: 'circ-navigli' },
    grants: [{ subject: { type: 'org', id: 'circ-navigli', includeDescendants: false }, right: 'lettura' }],
  },
  {
    id: 'ln-ig-navigli', service: 'social', title: 'Instagram del circolo', ownerId: 'p-luca',
    url: 'https://www.instagram.com/esempio.circolo.navigli',
    homeScope: { type: 'org', id: 'circ-navigli' },
    grants: [{ subject: { type: 'org', id: 'naz', includeDescendants: true }, right: 'lettura' }],
  },
  {
    id: 'ln-fb-navigli', service: 'social', title: 'Pagina Facebook del circolo', ownerId: 'p-luca',
    url: 'https://www.facebook.com/esempio.circolo.navigli',
    homeScope: { type: 'org', id: 'circ-navigli' },
    grants: [{ subject: { type: 'org', id: 'naz', includeDescendants: true }, right: 'lettura' }],
  },
  {
    id: 'ln-meet-navigli', service: 'riunione', title: 'Stanza del direttivo', ownerId: 'p-luca',
    url: 'https://meet.jit.si/esempio-direttivo-navigli',
    note: 'Solo per chi coordina: il link resta lo stesso per tutte le riunioni.',
    homeScope: { type: 'org', id: 'circ-navigli' },
    grants: [{ subject: { type: 'person', id: 'p-luca' }, right: 'gestione' }],
  },
  // Lo stesso link compare in DUE spazi: un oggetto, due concessioni, nessuna copia.
  {
    id: 'ln-figma-grafica', service: 'archivio', title: 'File di lavoro della grafica', ownerId: 'p-davide',
    url: 'https://www.figma.com/file/esempio-grafica-navigli',
    note: 'Modelli per locandine e post. Chiedi l’accesso in modifica a Davide.',
    homeScope: { type: 'group', id: 'g-grafica' },
    grants: [
      { subject: { type: 'group', id: 'g-grafica' }, right: 'lettura' },
      { subject: { type: 'group', id: 'g-grafica-social' }, right: 'lettura' },
    ],
  },
  {
    id: 'ln-chat-grafica', service: 'chat', title: 'Gruppo Telegram della grafica', ownerId: 'p-luca',
    url: 'https://t.me/esempio_grafica_navigli',
    homeScope: { type: 'group', id: 'g-grafica' },
    grants: [{ subject: { type: 'group', id: 'g-grafica' }, right: 'lettura' }],
  },
  {
    id: 'ln-form-ambiente', service: 'modulo', title: 'Iscrizione alla pulizia del parco', ownerId: 'p-davide',
    url: 'https://forms.gle/esempio-pulizia-parco',
    homeScope: { type: 'group', id: 'g-ambiente' },
    grants: [
      { subject: { type: 'group', id: 'g-ambiente' }, right: 'lettura' },
      { subject: { type: 'org', id: 'prov-mi', includeDescendants: true }, right: 'lettura' },
    ],
  },
  {
    id: 'ln-sito-naz', service: 'sito', title: 'Sito nazionale', ownerId: 'p-anna',
    url: 'https://www.example.org/ora-nazionale',
    homeScope: { type: 'org', id: 'naz' },
    grants: [{ subject: { type: 'org', id: 'naz', includeDescendants: true }, right: 'lettura' }],
  },
];

/**
 * Profili: tutti i campi oltre al nome sono facoltativi. Nessun campo su orientamenti,
 * appartenenze esterne o dati sensibili; le competenze servono solo a collaborare.
 */
const vis = (v: Partial<Profile['visibility']> = {}): Profile['visibility'] =>
  ({ bio: 'spazi', skills: 'spazi', availability: 'spazi', phone: 'coordinatori', links: 'spazi', ...v });

export const profiles: Profile[] = [
  { personId: 'p-giulia', displayName: 'Giulia Ferri', skills: ['Fotografia'], availability: ['Weekend'], contactPref: 'ora', links: [], visibility: vis() },
  {
    personId: 'p-marco', displayName: 'Marco Bellini', pronouns: 'lui',
    bio: 'Volontario da due anni. Mi piace organizzare le giornate sul territorio e preparare i materiali.',
    skills: ['Grafica', 'Logistica', 'Organizzazione eventi'], availability: ['Sere feriali', 'Weekend'],
    phone: '+39 000 000 0001', contactPref: 'ora',
    links: [{ id: 'pl1', url: 'https://www.example.org/portfolio-marco', label: 'Portfolio' }],
    visibility: vis(),
  },
  {
    personId: 'p-sara', displayName: 'Sara Conti', pronouns: 'lei',
    bio: 'Coordino la provincia. Per le urgenze scrivimi qui, rispondo in giornata.',
    skills: ['Formazione', 'Scrittura', 'Grafica'], availability: ['Sere feriali'],
    contactPref: 'ora', links: [], visibility: vis({ availability: 'coordinatori' }),
  },
  {
    personId: 'p-luca', displayName: 'Luca Moretti', pronouns: 'lui',
    bio: 'Coordino il Circolo Navigli e il gruppo grafica.', skills: ['Grafica', 'Fotografia'], availability: ['Weekend'],
    phone: '+39 000 000 0004', contactPref: 'telefono', links: [], visibility: vis({ phone: 'spazi' }),
  },
  {
    personId: 'p-davide', displayName: 'Davide Rinaldi',
    bio: 'Grafico, curo i social del gruppo. Arrivo dal Circolo NoLo.', skills: ['Grafica', 'Social media', 'Video'], availability: ['Occasionalmente'],
    contactPref: 'ora', messagesFrom: 'coordinatori', links: [{ id: 'pl2', url: 'https://www.example.org/davide-lavori', label: 'Lavori' }], visibility: vis({ links: 'solo_io' }),
  },
  {
    // Ha chiesto di entrare nel Gruppo Grafica: chi lo coordina vede il profilo per decidere.
    personId: 'p-irene', displayName: 'Irene Valli', pronouns: 'lei',
    bio: 'Studio comunicazione visiva. Vorrei dare una mano con le locandine del quartiere.', skills: ['Grafica', 'Fotografia'], availability: ['Weekend'],
    contactPref: 'ora', messagesFrom: 'coordinatori', links: [{ id: 'pl3', url: 'https://www.behance.net/esempio-irene', label: 'Portfolio' }], visibility: vis({ bio: 'coordinatori', skills: 'coordinatori', links: 'coordinatori' }),
  },
];

/** Conversazioni dirette sintetiche (B-30): due persone per conversazione, solo tra chi condivide uno spazio. */
export const directMessages: DirectMessage[] = [
  { id: 'dm1', fromId: 'p-sara', toId: 'p-luca', text: 'Ciao Luca, mi mandi quante persone del circolo vengono alla conferenza regionale?', at: '2026-12-03T18:40' },
  { id: 'dm2', fromId: 'p-luca', toId: 'p-sara', text: 'Te lo confermo domani dopo il direttivo.', at: '2026-12-03T19:05' },
  { id: 'dm3', fromId: 'p-luca', toId: 'p-marco', text: 'Ciao Marco, sabato riesci a portare il banchetto al parco Trotter? Io arrivo verso le 10.', at: '2026-12-04T08:30' },
];
