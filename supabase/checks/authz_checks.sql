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
select pg_temp.ok(authz.join_option(:'giulia', 'g-grafica')->>'kind' = 'richiedi', 'ruolo minimo: Giulia (iscritta) deve chiedere');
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

select set_config('request.jwt.claim.sub', :'giulia', false);
select pg_temp.fails($$select public.join_group('g-grafica')$$, 'Giulia non può entrare direttamente nel Gruppo Grafica');
select pg_temp.ok(public.request_join('g-grafica')->>'kind' = 'in_attesa', 'Giulia chiede di entrare: richiesta in attesa');
select pg_temp.ok(public.leave_group('g-grafica')->>'kind' = 'richiedi', 'Giulia ritira la richiesta');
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

reset role;
set role anon;
select set_config('request.jwt.claim.sub', '', false);
select pg_temp.fails($$select count(*) from public.objects$$, 'anon: nessun accesso alle tabelle');
reset role;
\echo 'Tutti i controlli superati'
