-- DATI SINTETICI per sviluppo e test locali. Mai applicare in produzione.
-- Rispecchiano prototype/src/data/fixtures.ts. Nessun dato reale di persone iscritte.

insert into auth.users (id) values
  ('00000000-0000-4000-8000-000000000001'), ('00000000-0000-4000-8000-000000000002'),
  ('00000000-0000-4000-8000-000000000003'), ('00000000-0000-4000-8000-000000000004'),
  ('00000000-0000-4000-8000-000000000005'), ('00000000-0000-4000-8000-000000000006'),
  ('00000000-0000-4000-8000-000000000007'), ('00000000-0000-4000-8000-000000000008'),
  ('00000000-0000-4000-8000-000000000009');

insert into public.people (id, display_name) values
  ('00000000-0000-4000-8000-000000000001', 'Giulia Ferri'),
  ('00000000-0000-4000-8000-000000000002', 'Marco Bellini'),
  ('00000000-0000-4000-8000-000000000003', 'Sara Conti'),
  ('00000000-0000-4000-8000-000000000004', 'Luca Moretti'),
  ('00000000-0000-4000-8000-000000000005', 'Anna Galli'),
  ('00000000-0000-4000-8000-000000000006', 'Davide Rinaldi'),
  ('00000000-0000-4000-8000-000000000007', 'Elena Fabbri'),
  ('00000000-0000-4000-8000-000000000008', 'Paolo Serra'),
  ('00000000-0000-4000-8000-000000000009', 'Irene Valli');

insert into public.orgs (id, name, level, parent_id) values
  ('naz', 'ORA! Nazionale', 'nazionale', null),
  ('reg-lom', 'ORA! Lombardia', 'regionale', 'naz'),
  ('prov-mi', 'ORA! Milano Provincia', 'provinciale', 'reg-lom'),
  ('com-mi', 'ORA! Comune di Milano', 'comunale', 'prov-mi'),
  ('circ-navigli', 'Circolo Navigli', 'circolo', 'com-mi'),
  ('circ-nolo', 'Circolo NoLo', 'circolo', 'com-mi'),
  ('prov-bg', 'ORA! Bergamo Provincia', 'provinciale', 'reg-lom'),
  ('reg-pie', 'ORA! Piemonte', 'regionale', 'naz'),
  ('prov-to', 'ORA! Torino Provincia', 'provinciale', 'reg-pie'),
  ('circ-sansalvario', 'Circolo San Salvario', 'circolo', 'prov-to');

insert into public.groups (id, name, kind, host_org_id, parent_group_id, join_mode) values
  ('g-ambiente', 'Gruppo Ambiente', 'gruppo', 'prov-mi', null, 'su_richiesta'),
  ('g-comunicazione', 'Gruppo Comunicazione', 'gruppo', 'reg-lom', null, 'su_invito'),
  ('pr-scuole', 'Progetto Scuole Aperte', 'progetto', 'com-mi', null, 'aperto'),
  ('g-grafica-naz', 'Rete Grafica nazionale', 'gruppo', 'naz', null, 'su_richiesta'),
  ('g-grafica', 'Gruppo Grafica', 'gruppo', 'circ-navigli', null, 'su_richiesta'),
  ('g-grafica-social', 'Grafica · Social', 'gruppo', 'circ-navigli', 'g-grafica', 'su_invito');

insert into public.join_rules (id, group_id, from_type, from_id, include_descendants, min_role, effect, role) values
  ('10000000-0000-4000-8000-000000000001', 'g-ambiente', 'org', 'prov-mi', true, 'volontario', 'diretto', 'collaboratore'),
  ('10000000-0000-4000-8000-000000000002', 'g-grafica', 'group', 'g-grafica-naz', false, null, 'automatico', 'collaboratore'),
  ('10000000-0000-4000-8000-000000000003', 'g-grafica', 'org', 'circ-navigli', false, 'volontario', 'diretto', 'collaboratore'),
  ('10000000-0000-4000-8000-000000000004', 'g-grafica-social', 'group', 'g-grafica', false, null, 'diretto', 'collaboratore');

insert into public.memberships (person_id, scope_type, scope_id, role, status) values
  ('00000000-0000-4000-8000-000000000001', 'org', 'circ-navigli', 'iscritto', 'attiva'),
  ('00000000-0000-4000-8000-000000000002', 'org', 'circ-navigli', 'volontario', 'attiva'),
  ('00000000-0000-4000-8000-000000000002', 'group', 'g-ambiente', 'collaboratore', 'attiva'),
  ('00000000-0000-4000-8000-000000000002', 'group', 'pr-scuole', 'collaboratore', 'attiva'),
  ('00000000-0000-4000-8000-000000000002', 'group', 'g-grafica', 'collaboratore', 'attiva'),
  ('00000000-0000-4000-8000-000000000003', 'org', 'prov-mi', 'coordinatore', 'attiva'),
  ('00000000-0000-4000-8000-000000000003', 'org', 'circ-nolo', 'iscritto', 'attiva'),
  ('00000000-0000-4000-8000-000000000003', 'group', 'g-comunicazione', 'collaboratore', 'attiva'),
  ('00000000-0000-4000-8000-000000000003', 'group', 'g-ambiente', 'collaboratore', 'sospesa'),
  ('00000000-0000-4000-8000-000000000003', 'group', 'g-grafica-naz', 'collaboratore', 'attiva'),
  ('00000000-0000-4000-8000-000000000004', 'org', 'circ-navigli', 'coordinatore', 'attiva'),
  ('00000000-0000-4000-8000-000000000004', 'group', 'g-grafica', 'coordinatore', 'attiva'),
  ('00000000-0000-4000-8000-000000000005', 'org', 'reg-lom', 'coordinatore', 'attiva'),
  ('00000000-0000-4000-8000-000000000005', 'group', 'g-comunicazione', 'coordinatore', 'attiva'),
  ('00000000-0000-4000-8000-000000000006', 'org', 'circ-nolo', 'volontario', 'attiva'),
  ('00000000-0000-4000-8000-000000000006', 'group', 'g-ambiente', 'coordinatore', 'attiva'),
  ('00000000-0000-4000-8000-000000000006', 'group', 'g-grafica', 'collaboratore', 'attiva'),
  ('00000000-0000-4000-8000-000000000006', 'group', 'g-grafica-social', 'coordinatore', 'attiva'),
  ('00000000-0000-4000-8000-000000000007', 'group', 'pr-scuole', 'coordinatore', 'attiva'),
  ('00000000-0000-4000-8000-000000000007', 'org', 'circ-sansalvario', 'iscritto', 'attiva'),
  ('00000000-0000-4000-8000-000000000008', 'org', 'prov-mi', 'volontario', 'in_attesa'),
  ('00000000-0000-4000-8000-000000000009', 'org', 'prov-mi', 'iscritto', 'in_attesa'),
  ('00000000-0000-4000-8000-000000000009', 'org', 'circ-nolo', 'iscritto', 'attiva'),
  ('00000000-0000-4000-8000-000000000009', 'group', 'g-grafica', 'collaboratore', 'in_attesa');

insert into public.objects (id, kind, title, owner_id, home_scope_type, home_scope_id) values
  ('ev-direttivo', 'evento', 'Direttivo del Circolo Navigli', '00000000-0000-4000-8000-000000000004', 'org', 'circ-navigli'),
  ('ev-assemblea', 'evento', 'Assemblea di circolo di dicembre', '00000000-0000-4000-8000-000000000004', 'org', 'circ-navigli'),
  ('doc-sala', 'documento', 'Richiesta sala civica per l’assemblea', '00000000-0000-4000-8000-000000000004', 'org', 'circ-navigli'),
  ('ds-benvenuto', 'discussione', 'Benvenuto nel Circolo Navigli', '00000000-0000-4000-8000-000000000004', 'org', 'circ-navigli'),
  ('doc-guida', 'documento', 'Guida per chi inizia', '00000000-0000-4000-8000-000000000005', 'org', 'naz'),
  ('doc-ambiente-budget', 'documento', 'Budget del Gruppo Ambiente', '00000000-0000-4000-8000-000000000006', 'group', 'g-ambiente'),
  ('doc-kit', 'documento', 'Kit grafico del circolo', '00000000-0000-4000-8000-000000000004', 'org', 'circ-navigli'),
  ('at-locandina', 'attivita', 'Locandina per l’assemblea di dicembre', '00000000-0000-4000-8000-000000000004', 'group', 'g-grafica'),
  ('at-social', 'attivita', 'Calendario dei post di dicembre', '00000000-0000-4000-8000-000000000006', 'group', 'g-grafica-social');

insert into public.grants (object_id, subject_type, subject_id, include_descendants, access) values
  ('ev-direttivo', 'person', '00000000-0000-4000-8000-000000000002', false, 'commento'),
  ('ev-assemblea', 'org', 'circ-navigli', false, 'commento'),
  ('doc-sala', 'person', '00000000-0000-4000-8000-000000000003', false, 'gestione'),
  ('doc-sala', 'org', 'circ-navigli', false, 'lettura'),
  ('ds-benvenuto', 'org', 'circ-navigli', false, 'commento'),
  ('doc-guida', 'org', 'naz', true, 'lettura'),
  ('doc-ambiente-budget', 'group', 'g-ambiente', false, 'commento'),
  ('doc-kit', 'org', 'circ-navigli', false, 'lettura'),
  ('doc-kit', 'group', 'g-grafica', false, 'modifica'),
  ('at-locandina', 'group', 'g-grafica', false, 'modifica'),
  ('at-social', 'group', 'g-grafica-social', false, 'modifica');

insert into public.access_templates (id, name, description, owner_scope_type, owner_scope_id) values
  ('tpl-comunicazione', 'Comunicazione del circolo', 'Kit grafico, assemblea, sala e canale di benvenuto.', 'org', 'circ-navigli'),
  ('tpl-eventi', 'Eventi pubblici del circolo', 'Solo gli eventi aperti, da commentare e promuovere.', 'org', 'circ-navigli');
insert into public.access_template_items (template_id, object_id, access) values
  ('tpl-comunicazione', 'doc-kit', 'modifica'),
  ('tpl-comunicazione', 'ev-assemblea', 'lettura'),
  ('tpl-comunicazione', 'doc-sala', 'lettura'),
  ('tpl-comunicazione', 'ds-benvenuto', 'lettura'),
  ('tpl-eventi', 'ev-assemblea', 'commento');

-- Collegamenti (indirizzi inventati) e profili sintetici.
insert into public.objects (id, kind, title, owner_id, home_scope_type, home_scope_id, url, link_service, note) values
  ('ln-drive-navigli', 'collegamento', 'Cartella condivisa del circolo', '00000000-0000-4000-8000-000000000004', 'org', 'circ-navigli', 'https://drive.google.com/drive/folders/esempio-circolo-navigli', 'archivio', 'Verbali, volantini e foto degli eventi.'),
  ('ln-meet-navigli', 'collegamento', 'Stanza del direttivo', '00000000-0000-4000-8000-000000000004', 'org', 'circ-navigli', 'https://meet.jit.si/esempio-direttivo-navigli', 'riunione', null),
  ('ln-figma-grafica', 'collegamento', 'File di lavoro della grafica', '00000000-0000-4000-8000-000000000006', 'group', 'g-grafica', 'https://www.figma.com/file/esempio-grafica-navigli', 'archivio', null);
insert into public.grants (object_id, subject_type, subject_id, include_descendants, access) values
  ('ln-drive-navigli', 'org', 'circ-navigli', false, 'lettura'),
  ('ln-figma-grafica', 'group', 'g-grafica', false, 'lettura'),
  ('ln-figma-grafica', 'group', 'g-grafica-social', false, 'lettura');

insert into public.profiles (person_id, pronouns, bio, skills, availability, phone, contact_pref, links, vis_phone, vis_links) values
  ('00000000-0000-4000-8000-000000000002', 'lui', 'Volontario da due anni.', '{Grafica,Logistica}', '{Weekend}', '+39 000 000 0001', 'ora', '[{"url":"https://www.example.org/portfolio-marco","label":"Portfolio"}]', 'coordinatori', 'spazi'),
  ('00000000-0000-4000-8000-000000000006', null, 'Grafico, curo i social del gruppo.', '{Grafica,Video}', '{}', null, 'ora', '[{"url":"https://www.example.org/davide-lavori","label":"Lavori"}]', 'coordinatori', 'solo_io');
insert into public.profiles (person_id, skills, availability) values
  ('00000000-0000-4000-8000-000000000001', '{Fotografia}', '{Weekend}'),
  ('00000000-0000-4000-8000-000000000003', '{Formazione,Grafica}', '{"Sere feriali"}');
insert into public.profiles (person_id, bio, skills, vis_bio, vis_skills) values
  ('00000000-0000-4000-8000-000000000009', 'Vorrei dare una mano con le locandine.', '{Grafica}', 'coordinatori', 'coordinatori');

-- Invito aperto: Luca invita Giulia nel Gruppo Grafica.
insert into public.memberships (person_id, scope_type, scope_id, role, status, invited_by, invited_at, invite_note) values
  ('00000000-0000-4000-8000-000000000001', 'group', 'g-grafica', 'collaboratore', 'invitato', '00000000-0000-4000-8000-000000000004', '2026-12-04T08:40:00Z', 'Ci servono foto per la locandina dell’assemblea: ti va di darci una mano?');


-- Conversazioni dirette (B-30), come nel prototipo. Davide e Irene ricevono messaggi solo da chi coordina i loro spazi.
update public.profiles set messages_from = 'coordinatori'
  where person_id in ('00000000-0000-4000-8000-000000000006', '00000000-0000-4000-8000-000000000009');
insert into public.conversations (id, person_a, person_b, started_by, created_at) values
  ('20000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-000000000004', '00000000-0000-4000-8000-000000000003', '2026-12-03T17:40:00Z'),
  ('20000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000004', '00000000-0000-4000-8000-000000000004', '2026-12-04T07:30:00Z');
insert into public.direct_messages (conversation_id, author, body, created_at) values
  ('20000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000003', 'Ciao Luca, mi mandi quante persone del circolo vengono alla conferenza regionale?', '2026-12-03T17:40:00Z'),
  ('20000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000004', 'Te lo confermo domani dopo il direttivo.', '2026-12-03T18:05:00Z'),
  ('20000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000004', 'Ciao Marco, sabato riesci a portare il banchetto al parco Trotter? Io arrivo verso le 10.', '2026-12-04T07:30:00Z');
