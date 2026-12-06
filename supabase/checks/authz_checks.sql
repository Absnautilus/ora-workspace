-- Controlli del motore di autorizzazione e delle RLS su dati sintetici.
-- Eseguire con checks/run-local.sh (Postgres locale) — ogni controllo stampa ✓ o interrompe con ✗.
\set ON_ERROR_STOP on
\set QUIET on
\o /dev/null
\set giulia '00000000-0000-4000-8000-000000000001'
\set marco  '00000000-0000-4000-8000-000000000002'
\set sara   '00000000-0000-4000-8000-000000000003'
\set luca   '00000000-0000-4000-8000-000000000004'
\set anna   '00000000-0000-4000-8000-000000000005'
\set davide '00000000-0000-4000-8000-000000000006'
\set irene  '00000000-0000-4000-8000-000000000009'

create function pg_temp.ok(cond boolean, msg text) returns void language plpgsql as $$
begin
  if not coalesce(cond, false) then raise exception '✗ %', msg; end if;
  raise notice '✓ %', msg;
end $$;
create function pg_temp.fails(stmt text, msg text) returns void language plpgsql as $$
begin
  begin
    execute stmt;
  exception when others then
    raise notice '✓ % (rifiutato: %)', msg, sqlerrm;
    return;
  end;
  raise exception '✗ % — eseguito senza errori', msg;
end $$;
grant execute on function pg_temp.ok(boolean, text), pg_temp.fails(text, text) to authenticated, anon;

\echo '— Motore (funzioni authz)'
select pg_temp.ok(not authz.can(:'sara', 'ev-direttivo', 'lettura'), 'nessuna eredità dall’alto: la provincia non vede il direttivo del circolo');
select pg_temp.ok(authz.can(:'marco', 'ev-direttivo', 'commento'), 'invito personale: Marco commenta il direttivo');
select pg_temp.ok(authz.can(:'giulia', 'doc-guida', 'lettura'), 'concessione con discendenti: la guida nazionale arriva al circolo');
select pg_temp.ok(not authz.can(:'sara', 'doc-ambiente-budget', 'lettura'), 'membership sospesa: nessun accesso al budget del Gruppo Ambiente');
select pg_temp.ok(authz.effective_right(:'davide', 'doc-kit') = 'modifica', 'gruppo locale: un membro da un altro circolo modifica il kit');
select pg_temp.ok(not authz.can(:'davide', 'ds-benvenuto', 'lettura'), 'lo stesso membro non vede i contenuti riservati del circolo');
select pg_temp.ok(authz.effective_right(:'giulia', 'doc-kit') = 'lettura', 'chi è nel circolo legge il kit');
select pg_temp.ok(not authz.can(:'giulia', 'at-locandina', 'lettura'), '… ma non vede il lavoro interno del gruppo');
select pg_temp.ok(not authz.can(:'anna', 'at-locandina', 'lettura'), 'la coordinatrice regionale non eredita l’accesso al gruppo locale');
select pg_temp.ok((select derived_source from authz.effective_memberships(:'sara') where scope_id = 'g-grafica') = 'g-grafica-naz', 'regola automatica: Sara è nel Gruppo Grafica tramite la rete nazionale');
select pg_temp.ok(authz.can(:'sara', 'at-locandina', 'modifica'), '… e lavora sulla locandina');
select pg_temp.ok(not authz.can(:'marco', 'at-social', 'lettura'), 'il gruppo genitore non vede il lavoro del sottogruppo');
begin;
delete from public.memberships where person_id = :'giulia' and status = 'invitato';
select pg_temp.ok(authz.join_option(:'giulia', 'g-grafica')->>'kind' = 'richiedi', 'ruolo minimo: Giulia (iscritta), senza invito, deve chiedere');
rollback;
select pg_temp.ok(authz.join_option(:'marco', 'g-grafica-social')->>'kind' = 'entra', 'sottogruppo: chi è nel genitore entra con un tocco');
select pg_temp.ok(authz.join_option(:'giulia', 'g-grafica-social')->>'kind' = 'invito', 'sottogruppo: gli altri solo su invito');
select pg_temp.ok(authz.join_option(:'sara', 'g-ambiente')->>'kind' = 'sospeso', 'la sospensione prevale sulla regola di ingresso diretto');
select pg_temp.ok(authz.join_option(:'marco', 'pr-scuole')->>'kind' = 'membro', 'membro diretto riconosciuto');

begin;
update public.memberships set status = 'sospesa' where person_id = :'sara' and scope_id = 'g-grafica-naz';
select pg_temp.ok(not authz.is_member(:'sara', 'group', 'g-grafica'), 'revoca a cascata: sospesa la rete nazionale, cade il gruppo locale');
select pg_temp.ok(not authz.can(:'sara', 'at-locandina', 'lettura'), '… e l’accesso alla locandina');
rollback;

begin;
insert into public.memberships values (:'sara', 'group', 'g-grafica', 'collaboratore', 'sospesa');
select pg_temp.ok(not authz.can(:'sara', 'at-locandina', 'lettura'), 'una sospensione diretta prevale sulla regola automatica');
rollback;

begin;
update public.memberships set role = 'volontario' where person_id = :'giulia' and scope_id = 'circ-navigli';
delete from public.memberships where person_id = :'giulia' and status = 'invitato';
select pg_temp.ok(authz.join_option(:'giulia', 'g-grafica')->>'source_id' = 'circ-navigli', 'diventata volontaria, Giulia entra con un tocco');
rollback;

select pg_temp.fails($$insert into public.groups (id, name, host_org_id, parent_group_id) values ('g-x', 'Troppo profondo', 'circ-navigli', 'g-grafica-social')$$, 'profondità massima 2 per i sottogruppi');

\echo '— RLS come utenti autenticati'
set role authenticated;

select set_config('request.jwt.claim.sub', :'sara', false);
select pg_temp.ok((select count(*) from public.objects where id = 'ev-direttivo') = 0, 'RLS: Sara non vede il direttivo');
select pg_temp.ok((select count(*) from public.objects where id = 'at-locandina') = 1, 'RLS: Sara vede la locandina (ingresso automatico)');
select pg_temp.ok((select count(*) from public.memberships where person_id = :'davide') = 0, 'RLS: non si vedono le membership altrui');
select pg_temp.fails($$update public.groups set host_org_id = 'naz' where id = 'g-grafica'$$, 'nessuno cambia lo spazio ospitante di un gruppo');

select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000007', false);
select pg_temp.fails($$select public.join_group('g-grafica')$$, 'Elena (altro circolo) non può entrare direttamente nel Gruppo Grafica');
select pg_temp.ok(public.request_join('g-grafica')->>'kind' = 'in_attesa', 'Elena chiede di entrare: richiesta in attesa');
select pg_temp.ok(public.leave_group('g-grafica')->>'kind' = 'richiedi', 'Elena ritira la richiesta');
select set_config('request.jwt.claim.sub', :'giulia', false);
select pg_temp.fails($$insert into public.memberships values ('00000000-0000-4000-8000-000000000001', 'group', 'g-grafica', 'coordinatore', 'attiva')$$, 'nessuna auto-iscrizione scrivendo direttamente nella tabella');
select pg_temp.fails($$insert into public.grants (object_id, subject_type, subject_id, access) values ('doc-kit', 'person', '00000000-0000-4000-8000-000000000001', 'gestione')$$, 'nessuna auto-concessione di diritti');

select set_config('request.jwt.claim.sub', :'marco', false);
select pg_temp.ok(public.join_group('g-grafica-social')->>'kind' = 'membro', 'Marco entra con un tocco nel sottogruppo');
select pg_temp.ok((select count(*) from public.objects where id = 'at-social') = 1, '… e ne vede subito il lavoro');
select pg_temp.ok(public.leave_group('g-grafica-social')->>'kind' = 'entra', 'Marco esce: torna «entra con un tocco»');
select pg_temp.fails($$insert into public.join_rules (group_id, from_type, from_id, effect, created_by) values ('g-grafica', 'org', 'naz', 'automatico', '00000000-0000-4000-8000-000000000002')$$, 'chi non coordina non aggiunge regole');
select pg_temp.fails($$select * from public.apply_access_template('tpl-comunicazione', 'g-grafica')$$, 'chi non coordina lo spazio proprietario non applica modelli');
select pg_temp.fails($$select public.decide_join_request('00000000-0000-4000-8000-000000000009', 'g-grafica', true)$$, 'chi non coordina non decide le richieste');

select set_config('request.jwt.claim.sub', :'sara', false);
select pg_temp.fails($$select public.leave_group('g-ambiente')$$, 'una sospensione non si cancella uscendo');
select pg_temp.fails($$select public.leave_group('g-grafica')$$, 'una membership automatica non si lascia: dipende dallo spazio di origine');

select set_config('request.jwt.claim.sub', :'luca', false);
begin;
select pg_temp.ok((select count(*) from public.apply_access_template('tpl-comunicazione', 'g-grafica', true) where outcome = 'nuovo') = 3, 'anteprima del modello: 3 accessi nuovi, 1 già presente');
select pg_temp.ok((select count(*) from public.apply_access_template('tpl-comunicazione', 'g-grafica')) = 4, 'Luca applica il modello');
select pg_temp.ok((select access from public.grants where object_id = 'doc-kit' and subject_id = 'g-grafica') = 'modifica', 'un diritto più alto non viene abbassato');
select set_config('request.jwt.claim.sub', :'davide', false);
select pg_temp.ok((select count(*) from public.objects where id = 'ds-benvenuto') = 1, 'dopo il modello, Davide vede il canale di benvenuto');
rollback;

select set_config('request.jwt.claim.sub', :'luca', false);
begin;
insert into public.join_rules (group_id, from_type, from_id, include_descendants, effect, created_by)
values ('g-grafica', 'org', 'com-mi', true, 'diretto', :'luca');
select pg_temp.ok(true, 'chi coordina il gruppo aggiunge una regola');
update public.groups set join_mode = 'aperto' where id = 'g-grafica';
select pg_temp.ok((select join_mode from public.groups where id = 'g-grafica') = 'aperto', 'chi coordina cambia la modalità di ingresso');
select public.decide_join_request('00000000-0000-4000-8000-000000000009', 'g-grafica', true);
select pg_temp.ok((select status from public.memberships where person_id = '00000000-0000-4000-8000-000000000009' and scope_id = 'g-grafica') = 'attiva', 'Luca accetta la richiesta di Irene');
select pg_temp.ok(public.create_subgroup('g-grafica', 'Grafica · Stampa', 'su_invito') like 'g-%', 'Luca crea un sottogruppo e ne diventa coordinatore');
rollback;

\echo '— Collegamenti e profili'
reset role;
select pg_temp.ok(not authz.can(:'davide', 'ln-drive-navigli', 'lettura'), 'collegamenti: la cartella del circolo non arriva al gruppo ospitato');
select pg_temp.ok(authz.can(:'davide', 'ln-figma-grafica', 'lettura') and (select count(*) from public.objects where url like '%esempio-grafica-navigli') = 1, 'collegamenti: un oggetto, due spazi, nessuna copia');
select pg_temp.fails($$insert into public.objects (id, kind, title, owner_id, home_scope_type, home_scope_id, url, link_service) values ('ln-x', 'collegamento', 'x', '00000000-0000-4000-8000-000000000004', 'org', 'circ-navigli', 'javascript:alert(1)', 'sito')$$, 'collegamenti: solo indirizzi web');
select pg_temp.fails($$insert into public.objects (id, kind, title, owner_id, home_scope_type, home_scope_id, url, link_service) values ('ln-y', 'collegamento', 'x', '00000000-0000-4000-8000-000000000004', 'org', 'circ-navigli', 'https://DRIVE.google.com/drive/folders/esempio-circolo-navigli', 'archivio')$$, 'collegamenti: nessun duplicato nello stesso spazio');
select pg_temp.fails($$update public.profiles set links = '[{"url":"data:text/html,x","label":"x"}]' where person_id = '00000000-0000-4000-8000-000000000002'$$, 'profilo: collegamenti solo web');
select pg_temp.ok(not authz.can_see_profile(:'sara', :'giulia'), 'profilo: nessuna visibilità dall’alto (provincia → circolo)');
select pg_temp.ok(authz.profile_field_visible(:'luca', :'irene', 'coordinatori') and not authz.profile_field_visible(:'luca', :'irene', 'spazi'), 'profilo: chi chiede di entrare si mostra solo a chi coordina');
set role authenticated;
select set_config('request.jwt.claim.sub', :'giulia', false);
select pg_temp.ok((select count(*) from public.objects where id = 'ln-meet-navigli') = 0, 'RLS: la stanza del direttivo non si vede senza concessione');
select pg_temp.ok((select count(*) from public.profiles where person_id <> :'giulia') = 0, 'RLS: la tabella profili mostra solo il proprio');
select pg_temp.ok(public.profile_of(:'marco') ? 'bio' and not (public.profile_of(:'marco') ? 'phone'), 'profile_of: Giulia vede la presentazione di Marco, non il telefono');
select set_config('request.jwt.claim.sub', :'luca', false);
select pg_temp.ok(public.profile_of(:'marco') ? 'phone', 'profile_of: chi coordina il circolo vede il telefono');
select pg_temp.ok(not (public.profile_of(:'davide') ? 'links'), 'profile_of: «solo io» non esce dal database');
select pg_temp.ok(public.profile_of(:'irene') ? 'bio', 'profile_of: Luca vede la presentazione di chi chiede di entrare');
select set_config('request.jwt.claim.sub', :'sara', false);
select pg_temp.ok(public.profile_of(:'giulia') is null and (select count(*) from public.people where id = :'giulia') = 0, 'profile_of: chi non condivide spazi non vede nemmeno il nome');
with u as (update public.profiles set bio = 'x' where person_id = :'marco' returning 1) select pg_temp.ok(count(*) = 0, 'RLS: non si modifica il profilo di altri') from u;
with u as (update public.people set display_name = 'Altro nome' where id = :'luca' returning 1) select pg_temp.ok(count(*) = 0, 'RLS: non si cambia il nome di altri') from u;
\echo '— Trova chi può aiutare'
select set_config('request.jwt.claim.sub', :'luca', false);
select pg_temp.ok((select array_agg(person_id order by person_id) from public.find_helpers('{Grafica}')) = array[:'marco', :'sara', :'davide']::uuid[], 'chi coordina trova per competenza nei propri spazi, anche chi è entrato per regola');
select pg_temp.ok(not exists (select 1 from public.find_helpers('{Grafica}') where person_id = :'irene'), 'chi ha solo chiesto di entrare non compare');
select pg_temp.ok(not exists (select 1 from public.find_helpers('{}')), 'senza competenza nessun risultato');
select pg_temp.ok((select scopes from public.find_helpers('{Fotografia}') where person_id = :'giulia') = '{circ-navigli}', 'Giulia trovata nel circolo coordinato');
select pg_temp.ok(not exists (select 1 from public.find_helpers('{Grafica}', '{}', 'g-ambiente')), 'il filtro per spazio vale solo per spazi coordinati');
select set_config('request.jwt.claim.sub', :'marco', false);
update public.profiles set vis_skills = 'solo_io' where person_id = :'marco';
select set_config('request.jwt.claim.sub', :'luca', false);
select pg_temp.ok(not exists (select 1 from public.find_helpers('{Grafica}') where person_id = :'marco'), 'competenze visibili solo a sé: non trovabile');
select set_config('request.jwt.claim.sub', :'sara', false);
select pg_temp.ok(not exists (select 1 from public.find_helpers('{Fotografia}') where person_id = :'giulia'), 'nessuna ricerca dall’alto: la provincia non cerca nei circoli');
select set_config('request.jwt.claim.sub', :'marco', false);
select pg_temp.ok(not exists (select 1 from public.find_helpers('{Grafica}')), 'chi non coordina non trova nessuno');
\echo '— Inviti'
select set_config('request.jwt.claim.sub', :'giulia', false);
select pg_temp.ok((select count(*) from public.my_invites()) = 1 and not authz.can(:'giulia', 'at-locandina', 'lettura'), 'un invito aperto compare una volta e non concede nulla');
select pg_temp.ok(public.my_join_option('g-grafica')->>'kind' = 'invitato' and (public.my_join_option('g-grafica')->>'by')::uuid = :'luca', 'my_join_option: «invitato», con chi ha invitato');
select pg_temp.fails($$select public.request_join('g-grafica')$$, 'chi è invitato non crea anche una richiesta');
select set_config('request.jwt.claim.sub', :'marco', false);
select pg_temp.fails($$select public.invite_to_group('00000000-0000-4000-8000-000000000001', 'g-grafica')$$, 'solo chi coordina il gruppo invita');
select set_config('request.jwt.claim.sub', :'luca', false);
select pg_temp.ok(authz.can_invite(:'luca', :'giulia', 'g-grafica') = 'gia_invitato' and authz.can_invite(:'luca', :'irene', 'g-grafica') = 'ha_chiesto' and authz.can_invite(:'luca', :'marco', 'g-grafica') = 'gia_membro', 'niente doppioni: già invitato, ha chiesto, già membro');
select pg_temp.ok((select count(*) from public.memberships where scope_id = 'g-grafica' and status = 'invitato') = 1, 'chi coordina vede gli inviti aperti del gruppo');
select public.withdraw_invite(:'giulia', 'g-grafica');
select public.invite_to_group(:'giulia', 'g-grafica', 'Di nuovo: ci dai una mano?');
select pg_temp.ok((select invite_note from public.memberships where person_id = :'giulia' and scope_id = 'g-grafica') = 'Di nuovo: ci dai una mano?', 'ritira e rinvia con un messaggio');
select set_config('request.jwt.claim.sub', :'giulia', false);
select public.respond_invite('g-grafica', true);
select pg_temp.ok(authz.can(:'giulia', 'at-locandina', 'lettura') and (select count(*) from public.my_invites()) = 0, 'accettato: la persona entra e l’invito sparisce');
select set_config('request.jwt.claim.sub', :'sara', false);
select pg_temp.fails($$select public.respond_invite('g-grafica', true)$$, 'non si accetta un invito che non si è ricevuto');
\echo '— Creazione di contenuti'
select set_config('request.jwt.claim.sub', :'giulia', false);
select pg_temp.fails($$select public.create_object('evento', 'Festa', 'org', 'circ-navigli')$$, 'crea: chi è iscritto non pubblica eventi nel circolo');
select pg_temp.fails($$insert into public.objects (id, kind, title, owner_id, home_scope_type, home_scope_id) values ('ev-x', 'evento', 'x', '00000000-0000-4000-8000-000000000001', 'org', 'circ-navigli')$$, 'crea: la stessa regola vale anche scrivendo direttamente in tabella');
select pg_temp.ok(public.create_object('discussione', 'Idee per la festa', 'org', 'circ-navigli') like 'discussione-%', 'crea: chi è iscritto apre una discussione nel circolo');
select pg_temp.ok(public.create_object('evento', 'Riunione grafica', 'group', 'g-grafica') like 'evento-%', 'crea: dopo aver accettato l’invito pubblica eventi nel gruppo');
select pg_temp.fails($$select public.create_object('discussione', 'Ciao', 'org', 'naz')$$, 'crea: nessuna creazione in spazi di cui non si fa parte');
select pg_temp.fails($$select public.create_object('documento', 'Doc', 'group', 'g-grafica', 'discendenti')$$, 'crea: «livelli sotto» solo per le organizzazioni');
select set_config('request.jwt.claim.sub', :'sara', false);
select set_config('ora.nuovo', public.create_object('evento', 'Coordinamento di gennaio', 'org', 'prov-mi'), false);
select pg_temp.ok((select include_descendants from public.grants where object_id = current_setting('ora.nuovo')) = false, 'crea: il pubblico di default è lo spazio, senza i livelli sotto');
reset role;
select pg_temp.ok(not authz.can(:'luca', current_setting('ora.nuovo'), 'lettura') and not authz.can(:'anna', current_setting('ora.nuovo'), 'lettura'), 'crea: né il circolo sotto né la regione sopra lo vedono');
set role authenticated;
select set_config('request.jwt.claim.sub', :'sara', false);
select set_config('ora.bozza', public.create_object('documento', 'Bozza di verbale', 'org', 'prov-mi', 'privato'), false);
select pg_temp.ok((select count(*) from public.grants where object_id = current_setting('ora.bozza')) = 0, 'crea: una bozza privata non ha concessioni');
select set_config('request.jwt.claim.sub', :'luca', false);
select pg_temp.fails($$select public.create_object('attivita', 'Volantini', 'org', 'circ-navigli', 'privato', '00000000-0000-4000-8000-000000000003')$$, 'crea: si assegna solo a chi fa parte dello spazio');
select set_config('ora.att', public.create_object('attivita', 'Volantini', 'org', 'circ-navigli', 'privato', :'marco'), false);
reset role;
select pg_temp.ok(authz.can(:'marco', current_setting('ora.att'), 'modifica') and not authz.can(:'giulia', current_setting('ora.att'), 'lettura'), 'crea: un’attività privata la vede e la modifica solo chi la riceve');
\echo '— Chi ha accesso e perché'
select pg_temp.fails($$delete from public.access_log$$, 'registro: non si cancella, nemmeno da chi possiede la tabella');
select pg_temp.fails($$update public.access_log set actor = null$$, 'registro: non si modifica');
set role authenticated;
select set_config('request.jwt.claim.sub', :'luca', false);
select pg_temp.ok(exists (select 1 from public.access_log where object_id = current_setting('ora.att') and action = 'grants.insert' and actor = :'luca'), 'registro: chi ha concesso cosa, con autore e data');
select pg_temp.ok((select count(*) from public.access_log where 'org:circ-navigli' = any (scope_keys)) > 0, 'registro: chi coordina il circolo lo consulta');
select pg_temp.fails($$update public.access_log set action = 'x'$$, 'registro: nessuna modifica via API');
select pg_temp.ok((public.explain_access(:'marco', current_setting('ora.att'))->>'right') = 'modifica' and jsonb_array_length(public.explain_access(:'marco', current_setting('ora.att'))->'via') = 1, 'spiegazione: accesso e concessione che lo dà');
select pg_temp.ok(public.explain_access(:'giulia', current_setting('ora.att'))->>'right' is null, 'spiegazione: anche il «non ha accesso» si spiega');
select pg_temp.ok(public.explain_membership(:'sara', 'group', 'g-grafica')->>'derived_source' is not null and public.explain_membership(:'sara', 'group', 'g-grafica')->>'direct_status' is null, 'spiegazione: membership automatica, con lo spazio di provenienza');
select set_config('request.jwt.claim.sub', :'giulia', false);
select pg_temp.ok((select count(*) from public.access_log) = 0, 'registro: chi non coordina non vede nulla');
select pg_temp.fails($$select public.explain_access('00000000-0000-4000-8000-000000000002', 'ds-benvenuto')$$, 'spiegazione: solo chi coordina o gestisce il contenuto');
select set_config('request.jwt.claim.sub', :'sara', false);
select pg_temp.ok((select count(*) from public.access_log where scope_keys = array['org:circ-navigli']) = 0, 'registro: nessuna lettura dall’alto (provincia → circolo)');
select pg_temp.fails($$select public.explain_membership('00000000-0000-4000-8000-000000000001', 'org', 'circ-navigli')$$, 'spiegazione: nessuna spiegazione dall’alto');
reset role;
set role authenticated;
\echo '— Conversazioni dirette'
create function pg_temp.err(stmt text) returns text language plpgsql as $$
begin execute stmt; return null; exception when others then return sqlerrm; end $$;
grant execute on function pg_temp.err(text) to authenticated;
set role authenticated;
select set_config('request.jwt.claim.sub', :'giulia', false);
select pg_temp.ok(public.send_direct_message(:'marco', 'Ciao Marco, sabato vengo anch''io!') is not null, 'si scrive a chi condivide uno spazio');
select pg_temp.fails($$select public.send_direct_message('00000000-0000-4000-8000-000000000007', 'ciao')$$, 'non si scrive a chi non si può vedere');
select pg_temp.fails($$select public.send_direct_message('00000000-0000-4000-8000-000000000002', '   ')$$, 'messaggio vuoto rifiutato');
select pg_temp.fails($$insert into public.direct_messages (conversation_id, author, body) select id, auth.uid(), 'x' from public.conversations limit 1$$, 'nessuna scrittura diretta nella tabella dei messaggi');
select pg_temp.ok((select count(*) from public.conversations) = 1 and (select count(*) from public.direct_messages) = 1, 'si leggono solo le proprie conversazioni');
select set_config('request.jwt.claim.sub', :'marco', false);
select pg_temp.fails($$select public.send_direct_message('00000000-0000-4000-8000-000000000006', 'ciao')$$, 'chi accetta solo i coordinatori: rifiutato chi non coordina');
select pg_temp.ok(authz.can_message(:'luca', :'davide') is null, '… accettato chi coordina uno dei suoi spazi');
select pg_temp.ok((select count(*) from public.conversations) = 2, 'Marco vede le conversazioni con Luca e con Giulia');
select public.block_person(:'giulia');
select pg_temp.ok((select count(*) from public.conversations) = 1 and not exists (select 1 from public.direct_messages where author = :'giulia'), 'chi blocchi sparisce dalle tue conversazioni');
select set_config('request.jwt.claim.sub', :'giulia', false);
select pg_temp.fails($$select public.send_direct_message('00000000-0000-4000-8000-000000000002', 'ci sei?')$$, 'chi è bloccato non può scrivere');
reset role;
begin;
insert into public.profiles (person_id, messages_from) values (:'luca', 'solo_io');
set role authenticated;
select pg_temp.ok(pg_temp.err($$select public.send_direct_message('00000000-0000-4000-8000-000000000002', 'x')$$)
                  = pg_temp.err($$select public.send_direct_message('00000000-0000-4000-8000-000000000004', 'x')$$), 'il blocco non si rivela: stesso rifiuto di chi non accetta messaggi');
reset role;
rollback;
set role authenticated;
select set_config('request.jwt.claim.sub', :'giulia', false);
select pg_temp.ok((select count(*) from public.blocks) = 0, 'chi è bloccato non vede i blocchi altrui');
select set_config('request.jwt.claim.sub', :'marco', false);
select public.unblock_person(:'giulia');
select pg_temp.ok((select count(*) from public.conversations) = 2, 'sblocco: la conversazione torna');
reset role;
-- Davide scrive a Marco: Marco ora può rispondergli, anche se Davide accetta solo i coordinatori.
set role authenticated;
select set_config('request.jwt.claim.sub', :'davide', false);
select public.send_direct_message(:'marco', 'Ti mando i file della locandina?');
select set_config('request.jwt.claim.sub', :'marco', false);
select pg_temp.ok(public.send_direct_message(:'davide', 'Sì, grazie!') is not null, 'a chi ti ha scritto rispondi sempre');
select pg_temp.ok(public.report_person(:'luca', 'spam', 'Prova di segnalazione', 5, true) > 0, 'segnalazione inviata');
select pg_temp.ok((select jsonb_array_length(excerpt) from public.reports) = 1 and (select reporter from public.reports) = :'marco', 'segnalazione: allega solo i messaggi della conversazione');
select pg_temp.ok(exists (select 1 from public.blocks where blocked = :'luca'), 'segnalazione: blocca anche, se scelto');
select set_config('request.jwt.claim.sub', :'luca', false);
select pg_temp.ok((select count(*) from public.reports) = 0, 'chi è segnalato non vede la segnalazione');
select pg_temp.fails($$select public.send_direct_message('00000000-0000-4000-8000-000000000002', 'ci sei?')$$, '… e non può più scrivere a chi l’ha segnalato');
reset role;
insert into public.moderators values (:'anna');
set role authenticated;
select set_config('request.jwt.claim.sub', :'anna', false);
select pg_temp.ok((select count(*) from public.reports) = 1 and (select count(*) from public.direct_messages) = 0, 'il gruppo di garanzia legge le segnalazioni, non le conversazioni');
reset role;
begin;
insert into public.conversations (started_by) select :'giulia' from generate_series(1, 20);
set role authenticated;
select set_config('request.jwt.claim.sub', :'giulia', false);
select pg_temp.fails($$select public.send_direct_message('00000000-0000-4000-8000-000000000004', 'ciao')$$, 'limite: al massimo 20 nuove conversazioni al giorno');
reset role;
rollback;
set role authenticated;
select set_config('request.jwt.claim.sub', :'giulia', false);
select pg_temp.ok(jsonb_array_length(public.my_data_export()->'messaggi_diretti_scritti') = 1 and position(:'marco' in (public.my_data_export()->'messaggi_diretti_scritti')::text) = 0, 'esportazione: i messaggi diretti scritti, senza il destinatario');
reset role;

\echo '— I miei dati'
set role authenticated;
select set_config('request.jwt.claim.sub', :'luca', false);
select pg_temp.ok(public.my_data_export()->'profilo'->>'display_name' = 'Luca Moretti' and jsonb_array_length(public.my_data_export()->'appartenenze') >= 2, 'esportazione: profilo e appartenenze');
select pg_temp.ok(position(:'sara' in (public.my_data_export()->'contenuti_creati')::text) = 0 and position('un''altra persona' in (public.my_data_export()->'contenuti_creati')::text) > 0, 'esportazione: gli accessi personali altrui sono anonimi');
select pg_temp.ok(jsonb_array_length(public.my_data_export()->'azioni_sui_permessi') > 0, 'esportazione: le proprie azioni sui permessi, senza i dettagli altrui');
select pg_temp.fails($$select public.request_account_deletion()$$, 'cancellazione: chi coordina da solo deve prima passare il coordinamento');
select set_config('request.jwt.claim.sub', :'giulia', false);
select pg_temp.ok(public.request_account_deletion() between now() + interval '29 days' and now() + interval '31 days', 'cancellazione: programmata tra 30 giorni');
select public.cancel_account_deletion();
select pg_temp.ok((select count(*) from public.deletion_requests) = 0, 'cancellazione: si annulla con un passo');
select public.request_account_deletion();
select pg_temp.fails($$select authz.perform_account_deletion('00000000-0000-4000-8000-000000000001')$$, 'cancellazione: il client non può eseguirla');
reset role;
select pg_temp.fails($$select authz.perform_account_deletion('00000000-0000-4000-8000-000000000001')$$, 'cancellazione: non prima della scadenza');
update public.deletion_requests set scheduled_for = now() - interval '1 minute' where person_id = :'giulia';
select set_config('ora.log_prima', (select count(*) from public.access_log)::text, false);
select set_config('ora.giulia_azioni', (select count(*) from public.access_log where actor = :'giulia')::text, false);
select pg_temp.ok((authz.perform_account_deletion(:'giulia')->>'contenuti_passati')::int = 2, 'cancellazione: i contenuti condivisi passano a chi coordina');
select pg_temp.ok(not exists (select 1 from public.people where id = :'giulia') and not exists (select 1 from public.objects where owner_id = :'giulia') and not exists (select 1 from public.memberships where person_id = :'giulia'), 'cancellazione: persona, profilo e appartenenze eliminati');
select pg_temp.ok((select count(*) from public.objects where id like 'discussione-%' and owner_id = :'luca') = 1, 'cancellazione: la discussione resta, ora a chi coordina il circolo');
select pg_temp.ok(current_setting('ora.giulia_azioni')::int > 0 and (select count(*) from public.access_log where actor = :'giulia') = 0 and (select count(*) from public.access_log) >= current_setting('ora.log_prima')::int, 'cancellazione: il registro resta, con l’autore anonimo');
select pg_temp.fails($$update public.access_log set action = 'x' where actor is null$$, 'registro: l’anonimizzazione non apre ad altre modifiche');
select pg_temp.ok(exists (select 1 from public.direct_messages where author is null and body like 'Ciao Marco%') and exists (select 1 from public.conversations where person_a is null and person_b = :'marco'), 'cancellazione: i messaggi diretti restano a chi li ha ricevuti, senza autore');
reset role;
set role anon;
select set_config('request.jwt.claim.sub', '', false);
select pg_temp.fails($$select count(*) from public.objects$$, 'anon: nessun accesso alle tabelle');
reset role;
\echo 'Tutti i controlli superati'
