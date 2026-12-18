-- ORA! Workspace — schema PROPOSTO, NON APPLICATO.
-- Da eseguire solo su un'istanza dedicata, dopo approvazione esplicita.
-- Non crea estensioni, non tocca schemi di altri prodotti, non modifica
-- impostazioni globali (auth, storage): tutto vive nello schema "ora".
-- Verificato in locale su PostgreSQL 16 con supabase/proposal/test_rls.sql.

begin;

create schema if not exists ora;
revoke all on schema ora from public;
grant usage on schema ora to authenticated;

-- ---------- Tipi ----------
create type ora.space_kind as enum ('territorio', 'gruppo', 'progetto');
create type ora.territory_level as enum ('nazionale', 'regionale', 'provinciale', 'comunale', 'circolo');
create type ora.role as enum ('iscritto', 'collaboratore', 'coordinatore', 'amministratore');
-- L'ordine conta: ogni livello include i precedenti.
create type ora.access as enum ('vede', 'commenta', 'modifica', 'gestisce');
create type ora.item_kind as enum ('avviso', 'evento', 'attivita', 'richiesta', 'documento', 'decisione');

-- ---------- Persone e struttura ----------
-- Profilo minimo: niente dati sensibili, niente telefono o indirizzo.
create table ora.people (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null check (length(display_name) between 1 and 120),
  created_at timestamptz not null default now()
);

create table ora.spaces (
  id uuid primary key default gen_random_uuid(),
  kind ora.space_kind not null,
  level ora.territory_level,
  parent_id uuid references ora.spaces (id) on delete restrict,
  name text not null,
  description text not null default '',
  check ((kind = 'territorio') = (level is not null))
);

-- Tabella di chiusura: (antenato, discendente) inclusa la coppia (x, x).
-- Evita l'estensione ltree, che andrebbe installata a livello di istanza.
create table ora.space_closure (
  ancestor uuid not null references ora.spaces (id) on delete cascade,
  descendant uuid not null references ora.spaces (id) on delete cascade,
  primary key (ancestor, descendant)
);
create index on ora.space_closure (descendant);

create function ora.tg_space_closure() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into ora.space_closure (ancestor, descendant) values (new.id, new.id);
  if new.parent_id is not null then
    insert into ora.space_closure (ancestor, descendant)
    select c.ancestor, new.id from ora.space_closure c where c.descendant = new.parent_id;
  end if;
  return new;
end $$;
create trigger space_closure after insert on ora.spaces for each row execute function ora.tg_space_closure();
-- Lo spostamento di uno spazio nella gerarchia è un'operazione amministrativa
-- da fare con una funzione dedicata (fuori dallo scopo di questa proposta).
create function ora.tg_space_no_reparent() returns trigger language plpgsql set search_path = '' as $$
begin
  if new.parent_id is distinct from old.parent_id then
    raise exception 'Per spostare uno spazio usare ora.move_space()';
  end if;
  return new;
end $$;
create trigger space_no_reparent before update on ora.spaces for each row execute function ora.tg_space_no_reparent();

create table ora.memberships (
  person_id uuid not null references ora.people (id) on delete cascade,
  space_id uuid not null references ora.spaces (id) on delete cascade,
  role ora.role not null default 'iscritto',
  created_at timestamptz not null default now(),
  primary key (person_id, space_id)
);
create index on ora.memberships (space_id);

-- ---------- Contenuti: un oggetto, più contesti ----------
create table ora.items (
  id uuid primary key default gen_random_uuid(),
  kind ora.item_kind not null,
  title text not null check (length(title) between 1 and 200),
  body text not null default '',
  author_id uuid not null references ora.people (id),
  home_space_id uuid not null references ora.spaces (id),
  starts_at timestamptz,
  ends_at timestamptz,
  due_at timestamptz,
  status text,
  created_at timestamptz not null default now(),
  search tsvector generated always as (to_tsvector('italian', title || ' ' || body)) stored
);
create index on ora.items using gin (search);
create index on ora.items (home_space_id);

create table ora.item_grants (
  item_id uuid not null references ora.items (id) on delete cascade,
  space_id uuid references ora.spaces (id) on delete cascade,
  person_id uuid references ora.people (id) on delete cascade,
  access ora.access not null,
  include_descendants boolean not null default false,
  check ((space_id is null) <> (person_id is null)),
  check (not include_descendants or space_id is not null)
);
create unique index on ora.item_grants (item_id, space_id) where space_id is not null;
create unique index on ora.item_grants (item_id, person_id) where person_id is not null;
create index on ora.item_grants (space_id);
create index on ora.item_grants (person_id);

create table ora.item_assignees (
  item_id uuid not null references ora.items (id) on delete cascade,
  person_id uuid not null references ora.people (id) on delete cascade,
  role text not null check (role in ('assegnatario', 'approvatore')),
  primary key (item_id, person_id, role)
);

create table ora.messages (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references ora.items (id) on delete cascade,
  author_id uuid not null references ora.people (id),
  body text not null check (length(body) between 1 and 10000),
  created_at timestamptz not null default now()
);
create index on ora.messages (item_id, created_at);

-- Registro append-only delle operazioni amministrative.
create table ora.audit_log (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  actor_id uuid,
  space_id uuid,
  action text not null,
  detail jsonb not null default '{}'
);

-- ---------- Motore di autorizzazione ----------
-- Unico punto di verità, usato da TUTTE le policy (contenuti, messaggi,
-- allegati, ricerca, notifiche). Default deny: nessuna riga → null.
-- Essere amministratore di uno spazio superiore NON dà accesso ai contenuti.
create function ora.item_access(p_item uuid, p_user uuid) returns ora.access
language sql stable security definer set search_path = '' as $$
  select max(a) from (
    select 'gestisce'::ora.access as a from ora.items i where i.id = p_item and i.author_id = p_user
    union all
    select g.access from ora.item_grants g where g.item_id = p_item and g.person_id = p_user
    union all
    select g.access from ora.item_grants g
      join ora.memberships m on m.person_id = p_user and m.space_id = g.space_id
      where g.item_id = p_item and not g.include_descendants
    union all
    select g.access from ora.item_grants g
      join ora.space_closure c on c.ancestor = g.space_id
      join ora.memberships m on m.person_id = p_user and m.space_id = c.descendant
      where g.item_id = p_item and g.include_descendants
    union all
    select 'commenta'::ora.access from ora.item_assignees x where x.item_id = p_item and x.person_id = p_user
  ) s
$$;
revoke all on function ora.item_access(uuid, uuid) from public;
grant execute on function ora.item_access(uuid, uuid) to authenticated;

create function ora.is_admin_of(p_space uuid, p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from ora.space_closure c
    join ora.memberships m on m.space_id = c.ancestor and m.person_id = p_user and m.role = 'amministratore'
    where c.descendant = p_space
  )
$$;
revoke all on function ora.is_admin_of(uuid, uuid) from public;
grant execute on function ora.is_admin_of(uuid, uuid) to authenticated;

create function ora.is_member(p_space uuid, p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from ora.memberships where space_id = p_space and person_id = p_user)
$$;
revoke all on function ora.is_member(uuid, uuid) from public;
grant execute on function ora.is_member(uuid, uuid) to authenticated;

-- ---------- Row Level Security ----------
alter table ora.people enable row level security;
alter table ora.spaces enable row level security;
alter table ora.space_closure enable row level security;
alter table ora.memberships enable row level security;
alter table ora.items enable row level security;
alter table ora.item_grants enable row level security;
alter table ora.item_assignees enable row level security;
alter table ora.messages enable row level security;
alter table ora.audit_log enable row level security;

-- Nessun accesso anonimo, mai.
revoke all on all tables in schema ora from anon, public;
grant select on ora.people, ora.spaces, ora.space_closure, ora.memberships, ora.items, ora.item_grants, ora.item_assignees, ora.messages, ora.audit_log to authenticated;
grant insert, update, delete on ora.items, ora.item_grants, ora.item_assignees, ora.messages, ora.memberships to authenticated;
grant update (display_name) on ora.people to authenticated;

-- La struttura (nomi degli spazi) è visibile agli iscritti; i contenuti no.
create policy spaces_read on ora.spaces for select to authenticated using (true);
create policy closure_read on ora.space_closure for select to authenticated using (true);

-- Minimizzazione: vedo il mio profilo e quello di chi condivide uno spazio con me.
create policy people_read on ora.people for select to authenticated using (
  id = (select auth.uid())
  or exists (
    select 1 from ora.memberships a join ora.memberships b on a.space_id = b.space_id
    where a.person_id = (select auth.uid()) and b.person_id = people.id
  )
);
create policy people_update_self on ora.people for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy memberships_read on ora.memberships for select to authenticated using (
  ora.is_member(space_id, (select auth.uid())) or role = 'coordinatore' or ora.is_admin_of(space_id, (select auth.uid()))
);
create policy memberships_admin_write on ora.memberships for all to authenticated
  using (ora.is_admin_of(space_id, (select auth.uid())))
  with check (ora.is_admin_of(space_id, (select auth.uid())) and person_id <> (select auth.uid()));

create policy items_read on ora.items for select to authenticated using (ora.item_access(id, (select auth.uid())) is not null);
create policy items_insert on ora.items for insert to authenticated with check (
  author_id = (select auth.uid()) and ora.is_member(home_space_id, (select auth.uid()))
);
create policy items_update on ora.items for update to authenticated
  using (ora.item_access(id, (select auth.uid())) >= 'modifica')
  with check (ora.item_access(id, (select auth.uid())) >= 'modifica');
create policy items_delete on ora.items for delete to authenticated using (ora.item_access(id, (select auth.uid())) = 'gestisce');

-- Chi vede un contenuto vede anche a chi è condiviso (trasparenza).
create policy grants_read on ora.item_grants for select to authenticated using (ora.item_access(item_id, (select auth.uid())) is not null);
-- Solo chi "gestisce" decide i destinatari; non si può concedere "gestisce" ad altri
-- se non lo si possiede (garantito dal livello richiesto).
create policy grants_write on ora.item_grants for all to authenticated
  using (ora.item_access(item_id, (select auth.uid())) = 'gestisce')
  with check (ora.item_access(item_id, (select auth.uid())) = 'gestisce');

create policy assignees_read on ora.item_assignees for select to authenticated using (ora.item_access(item_id, (select auth.uid())) is not null);
create policy assignees_write on ora.item_assignees for all to authenticated
  using (ora.item_access(item_id, (select auth.uid())) >= 'modifica')
  with check (ora.item_access(item_id, (select auth.uid())) >= 'modifica');

create policy messages_read on ora.messages for select to authenticated using (ora.item_access(item_id, (select auth.uid())) is not null);
create policy messages_insert on ora.messages for insert to authenticated with check (
  author_id = (select auth.uid()) and ora.item_access(item_id, (select auth.uid())) >= 'commenta'
);

create policy audit_read on ora.audit_log for select to authenticated using (ora.is_admin_of(space_id, (select auth.uid())));
-- Nessuna policy di scrittura: si scrive solo dai trigger (security definer).

create function ora.tg_audit_membership() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into ora.audit_log (actor_id, space_id, action, detail)
  values (
    auth.uid(),
    coalesce(new.space_id, old.space_id),
    case tg_op when 'INSERT' then 'membership.add' when 'UPDATE' then 'membership.role' else 'membership.revoke' end,
    jsonb_build_object('person', coalesce(new.person_id, old.person_id), 'old_role', old.role, 'new_role', new.role)
  );
  return coalesce(new, old);
end $$;
create trigger audit_membership after insert or update or delete on ora.memberships for each row execute function ora.tg_audit_membership();

create function ora.tg_audit_grants() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into ora.audit_log (actor_id, space_id, action, detail)
  select auth.uid(), i.home_space_id, 'grant.' || lower(tg_op),
         jsonb_build_object('item', i.id, 'space', coalesce(new.space_id, old.space_id), 'person', coalesce(new.person_id, old.person_id), 'access', coalesce(new.access, old.access))
  from ora.items i where i.id = coalesce(new.item_id, old.item_id);
  return coalesce(new, old);
end $$;
create trigger audit_grants after insert or update or delete on ora.item_grants for each row execute function ora.tg_audit_grants();

-- ---------- Ricerca ----------
-- security invoker: la ricerca gira con i permessi di chi cerca, quindi
-- passa per items_read. Nessun conteggio o titolo non autorizzato trapela.
create function ora.search(q text) returns setof ora.items
language sql stable security invoker set search_path = '' as $$
  select * from ora.items where search @@ websearch_to_tsquery('italian', q) order by created_at desc limit 50
$$;
grant execute on function ora.search(text) to authenticated;

-- ---------- Analytics aggregate con soglia ----------
-- Solo conteggi per spazio; sotto 5 persone il dato è nullo.
create function ora.space_stats(p_space uuid) returns table (members bigint, open_tasks bigint, done_tasks bigint)
language sql stable security definer set search_path = '' as $$
  with allowed as (
    select 1 from ora.space_closure c
    join ora.memberships m on m.space_id = c.ancestor and m.person_id = auth.uid() and m.role in ('coordinatore', 'amministratore')
    where c.descendant = p_space
  ), scope as (
    select descendant as id from ora.space_closure where ancestor = p_space
  ), n as (
    select count(distinct person_id) as members from ora.memberships where space_id in (select id from scope)
  )
  select
    case when n.members >= 5 then n.members end,
    case when n.members >= 5 then (select count(*) from ora.items where kind = 'attivita' and coalesce(status, '') <> 'fatto' and home_space_id in (select id from scope)) end,
    case when n.members >= 5 then (select count(*) from ora.items where kind = 'attivita' and status = 'fatto' and home_space_id in (select id from scope)) end
  from n where exists (select 1 from allowed)
$$;
revoke all on function ora.space_stats(uuid) from public;
grant execute on function ora.space_stats(uuid) to authenticated;

commit;

-- ---------- Allegati (Storage) ----------
-- Le policy su storage.objects sono a livello di ISTANZA: in un progetto
-- condiviso interferirebbero con gli altri prodotti. Vanno create SOLO
-- nell'istanza dedicata. Bozza:
--
-- create policy ora_files_read on storage.objects for select to authenticated
--   using (bucket_id = 'ora-files'
--          and ora.item_access((storage.foldername(name))[1]::uuid, auth.uid()) is not null);
