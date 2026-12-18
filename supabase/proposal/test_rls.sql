-- Test delle policy su PostgreSQL locale (NON su Supabase).
-- Simula i ruoli e auth.uid() di Supabase, applica 0001_schema.sql e verifica
-- gli accessi incrociati tra persone, organizzazioni e gruppi.
-- Uso:  psql -v ON_ERROR_STOP=1 -f test_rls.sql   (da questa cartella)

\set QUIET on
drop schema if exists ora cascade;
drop schema if exists auth cascade;
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
end $$;
create schema auth;
create table auth.users (id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
grant usage on schema auth to authenticated, anon;
grant execute on function auth.uid() to authenticated, anon;

\i 0001_schema.sql
\o /dev/null

-- Dati sintetici: stessi personaggi della demo
insert into auth.users values
 ('00000000-0000-0000-0000-00000000000a'), ('00000000-0000-0000-0000-00000000000b'),
 ('00000000-0000-0000-0000-00000000000c'), ('00000000-0000-0000-0000-00000000000d');
insert into ora.people values
 ('00000000-0000-0000-0000-00000000000a', 'Giulia'), ('00000000-0000-0000-0000-00000000000b', 'Marco'),
 ('00000000-0000-0000-0000-00000000000c', 'Sara'),   ('00000000-0000-0000-0000-00000000000d', 'Luca');
insert into ora.spaces (id, kind, level, parent_id, name) values
 ('10000000-0000-0000-0000-000000000001', 'territorio', 'nazionale', null, 'Italia'),
 ('10000000-0000-0000-0000-000000000002', 'territorio', 'regionale', '10000000-0000-0000-0000-000000000001', 'Veneto'),
 ('10000000-0000-0000-0000-000000000003', 'territorio', 'comunale', '10000000-0000-0000-0000-000000000002', 'Venezia'),
 ('10000000-0000-0000-0000-000000000004', 'territorio', 'circolo', '10000000-0000-0000-0000-000000000003', 'Lido'),
 ('10000000-0000-0000-0000-000000000005', 'gruppo', null, '10000000-0000-0000-0000-000000000002', 'Grafica'),
 ('10000000-0000-0000-0000-000000000006', 'territorio', 'regionale', '10000000-0000-0000-0000-000000000001', 'Lombardia');
insert into ora.memberships values
 ('00000000-0000-0000-0000-00000000000a', '10000000-0000-0000-0000-000000000004', 'iscritto'),
 ('00000000-0000-0000-0000-00000000000b', '10000000-0000-0000-0000-000000000005', 'collaboratore'),
 ('00000000-0000-0000-0000-00000000000b', '10000000-0000-0000-0000-000000000003', 'collaboratore'),
 ('00000000-0000-0000-0000-00000000000c', '10000000-0000-0000-0000-000000000002', 'coordinatore'),
 ('00000000-0000-0000-0000-00000000000d', '10000000-0000-0000-0000-000000000002', 'amministratore');
-- 1) Avviso al Veneto CON discendenti, 2) bozza riservata solo a Sara (persona),
-- 3) attività del gruppo Grafica, 4) avviso alla Lombardia
insert into ora.items (id, kind, title, author_id, home_space_id) values
 ('20000000-0000-0000-0000-000000000001', 'avviso', 'Avviso regionale', '00000000-0000-0000-0000-00000000000c', '10000000-0000-0000-0000-000000000002'),
 ('20000000-0000-0000-0000-000000000002', 'documento', 'Bilancio riservato', '00000000-0000-0000-0000-00000000000c', '10000000-0000-0000-0000-000000000002'),
 ('20000000-0000-0000-0000-000000000003', 'attivita', 'Locandina', '00000000-0000-0000-0000-00000000000c', '10000000-0000-0000-0000-000000000005'),
 ('20000000-0000-0000-0000-000000000004', 'avviso', 'Avviso lombardo', '00000000-0000-0000-0000-00000000000d', '10000000-0000-0000-0000-000000000006');
insert into ora.item_grants (item_id, space_id, person_id, access, include_descendants) values
 ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000002', null, 'vede', true),
 ('20000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000005', null, 'modifica', false),
 ('20000000-0000-0000-0000-000000000004', '10000000-0000-0000-0000-000000000006', null, 'vede', false);
insert into ora.messages (item_id, author_id, body) values
 ('20000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-00000000000c', 'Nota riservata');
grant all on schema auth to authenticated;

create function pg_temp.expect(label text, ok boolean) returns void language plpgsql as $$
begin
  if not ok then raise exception 'FALLITO: %', label; end if;
  raise notice 'ok  %', label;
end $$;

create function pg_temp.as_user(u text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', u, false);
  execute 'set role authenticated';
end $$;

-- ---- Giulia (iscritta al circolo Lido) ----
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
select pg_temp.expect('Giulia vede l''avviso regionale grazie ai discendenti', exists (select 1 from ora.items where title = 'Avviso regionale'));
select pg_temp.expect('Giulia NON vede il bilancio riservato', not exists (select 1 from ora.items where title = 'Bilancio riservato'));
select pg_temp.expect('Giulia NON vede i messaggi del bilancio', (select count(*) from ora.messages) = 0);
select pg_temp.expect('Giulia NON vede l''attività del gruppo Grafica', not exists (select 1 from ora.items where title = 'Locandina'));
select pg_temp.expect('Giulia NON vede contenuti di un''altra regione', not exists (select 1 from ora.items where title = 'Avviso lombardo'));
select pg_temp.expect('La ricerca di Giulia non trova il bilancio', (select count(*) from ora.search('bilancio')) = 0);
do $$ begin
  insert into ora.messages (item_id, author_id, body) values ('20000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', 'ciao');
  raise exception 'FALLITO: Giulia ha commentato un contenuto in sola lettura';
exception when insufficient_privilege then raise notice 'ok  Giulia non può commentare ciò che può solo vedere';
end $$;
do $$ begin
  insert into ora.items (kind, title, author_id, home_space_id) values ('avviso', 'Intruso', '00000000-0000-0000-0000-00000000000a', '10000000-0000-0000-0000-000000000005');
  raise exception 'FALLITO: Giulia ha pubblicato in un gruppo di cui non fa parte';
exception when insufficient_privilege then raise notice 'ok  Giulia non può pubblicare in uno spazio di cui non fa parte';
end $$;
do $$ begin
  insert into ora.items (kind, title, author_id, home_space_id) values ('avviso', 'Falso autore', '00000000-0000-0000-0000-00000000000c', '10000000-0000-0000-0000-000000000004');
  raise exception 'FALLITO: Giulia ha pubblicato a nome di Sara';
exception when insufficient_privilege then raise notice 'ok  Non si può pubblicare a nome di un''altra persona';
end $$;
reset role;

-- ---- Marco (collaboratore Grafica) ----
select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
select pg_temp.expect('Marco vede e può modificare la Locandina', ora.item_access('20000000-0000-0000-0000-000000000003', auth.uid()) = 'modifica');
update ora.items set status = 'in_corso' where title = 'Locandina';
select pg_temp.expect('La modifica di Marco è salvata', (select status from ora.items where title = 'Locandina') = 'in_corso');
do $$ declare n int; begin
  delete from ora.item_grants where item_id = '20000000-0000-0000-0000-000000000003';
  get diagnostics n = row_count;
  perform pg_temp.expect('Marco NON può cambiare i destinatari (serve gestisce)', n = 0);
end $$;
select pg_temp.expect('Marco NON vede il registro', (select count(*) from ora.audit_log) = 0);
reset role;

-- ---- Luca (amministratore del Veneto) ----
select pg_temp.as_user('00000000-0000-0000-0000-00000000000d');
select pg_temp.expect('L''amministratore NON vede il bilancio senza concessione esplicita', not exists (select 1 from ora.items where title = 'Bilancio riservato'));
update ora.memberships set role = 'coordinatore' where person_id = '00000000-0000-0000-0000-00000000000b' and space_id = '10000000-0000-0000-0000-000000000005';
select pg_temp.expect('L''amministratore cambia un ruolo in un gruppo sottostante', (select role from ora.memberships where person_id = '00000000-0000-0000-0000-00000000000b' and space_id = '10000000-0000-0000-0000-000000000005') = 'coordinatore');
delete from ora.memberships where person_id = '00000000-0000-0000-0000-00000000000b' and space_id = '10000000-0000-0000-0000-000000000005';
select pg_temp.expect('Il registro contiene cambio ruolo e revoca', (select count(*) from ora.audit_log where action in ('membership.role', 'membership.revoke')) = 2);
do $$ begin
  delete from ora.audit_log;
  raise exception 'FALLITO: il registro è stato cancellato';
exception when insufficient_privilege then raise notice 'ok  Le righe del registro non si possono cancellare';
end $$;
reset role;

-- ---- Revoca immediata ----
select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
select pg_temp.expect('Dopo la revoca Marco non vede più la Locandina', not exists (select 1 from ora.items where title = 'Locandina'));
reset role;

-- ---- Sara: aggregati con soglia ----
select pg_temp.as_user('00000000-0000-0000-0000-00000000000c');
select pg_temp.expect('Sara vede il bilancio (concessione alla persona non necessaria: è l''autrice)', exists (select 1 from ora.items where title = 'Bilancio riservato'));
select pg_temp.expect('Statistiche sotto soglia (meno di 5 persone): valori nulli', (select members from ora.space_stats('10000000-0000-0000-0000-000000000002')) is null);
reset role;

-- ---- Anonimo ----
set role anon;
do $$ begin
  perform 1 from ora.items;
  raise exception 'FALLITO: anonimo legge i contenuti';
exception when insufficient_privilege then raise notice 'ok  Nessun accesso anonimo';
end $$;
reset role;

\o
\echo 'Tutte le verifiche RLS superate.'
