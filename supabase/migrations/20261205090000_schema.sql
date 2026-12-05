-- ORA! Workspace — schema di base (B-20)
-- Territorio gerarchico, gruppi ospitati e sottogruppi, membership, regole di ingresso,
-- contenuti e concessioni. Solo struttura: nessun dato reale.

create type public.org_level as enum ('nazionale', 'regionale', 'provinciale', 'comunale', 'circolo');
-- L'ordine dei valori è significativo: i confronti (>=) seguono l'ordine di dichiarazione.
create type public.member_role as enum ('iscritto', 'volontario', 'collaboratore', 'coordinatore', 'amministratore');
create type public.membership_status as enum ('attiva', 'in_attesa', 'sospesa');
create type public.access_right as enum ('lettura', 'commento', 'modifica', 'gestione');
create type public.scope_type as enum ('org', 'group');
create type public.subject_type as enum ('org', 'group', 'person');
create type public.join_mode as enum ('aperto', 'su_richiesta', 'su_invito');
create type public.rule_effect as enum ('diretto', 'automatico');
create type public.group_kind as enum ('gruppo', 'progetto');
create type public.object_kind as enum ('evento', 'attivita', 'documento', 'discussione', 'progetto');

create table public.orgs (
  id text primary key,
  name text not null,
  level public.org_level not null,
  parent_id text references public.orgs (id),
  check (parent_id is null or parent_id <> id)
);
create index orgs_parent_idx on public.orgs (parent_id);

-- Profilo minimo: solo il nome visualizzato. Nessun dato politico o sensibile.
create table public.people (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null
);

create table public.groups (
  id text primary key,
  name text not null,
  kind public.group_kind not null default 'gruppo',
  host_org_id text not null references public.orgs (id),
  parent_group_id text references public.groups (id),
  join_mode public.join_mode not null default 'su_richiesta',
  check (parent_group_id is null or parent_group_id <> id)
);
create index groups_host_idx on public.groups (host_org_id);
create index groups_parent_idx on public.groups (parent_group_id);

create table public.memberships (
  person_id uuid not null references public.people (id) on delete cascade,
  scope_type public.scope_type not null,
  scope_id text not null,
  role public.member_role not null,
  status public.membership_status not null default 'attiva',
  created_at timestamptz not null default now(),
  primary key (person_id, scope_type, scope_id)
);
create index memberships_scope_idx on public.memberships (scope_type, scope_id, status);

-- Regola di ingresso: la decide chi coordina il gruppo che RICEVE le persone.
create table public.join_rules (
  id uuid primary key default gen_random_uuid(),
  group_id text not null references public.groups (id) on delete cascade,
  from_type public.scope_type not null,
  from_id text not null,
  include_descendants boolean not null default false,
  min_role public.member_role,
  effect public.rule_effect not null,
  role public.member_role not null default 'collaboratore',
  created_by uuid references public.people (id) on delete set null,
  created_at timestamptz not null default now(),
  check (role in ('volontario', 'collaboratore')),
  check (not include_descendants or from_type = 'org'),
  check (not (from_type = 'group' and from_id = group_id))
);
create index join_rules_group_idx on public.join_rules (group_id);
create index join_rules_from_idx on public.join_rules (from_type, from_id) where effect = 'automatico';

create table public.objects (
  id text primary key,
  kind public.object_kind not null,
  title text not null,
  owner_id uuid not null references public.people (id),
  home_scope_type public.scope_type not null,
  home_scope_id text not null
);

create table public.grants (
  id uuid primary key default gen_random_uuid(),
  object_id text not null references public.objects (id) on delete cascade,
  subject_type public.subject_type not null,
  subject_id text not null,
  include_descendants boolean not null default false,
  access public.access_right not null,
  unique (object_id, subject_type, subject_id),
  check (not include_descendants or subject_type = 'org')
);
create index grants_subject_idx on public.grants (subject_type, subject_id);

-- Modelli di accesso: pacchetti di risorse da collegare a un gruppo in un passo.
create table public.access_templates (
  id text primary key,
  name text not null,
  description text not null default '',
  owner_scope_type public.scope_type not null,
  owner_scope_id text not null
);
create table public.access_template_items (
  template_id text not null references public.access_templates (id) on delete cascade,
  object_id text not null references public.objects (id) on delete cascade,
  access public.access_right not null check (access <> 'gestione'),
  primary key (template_id, object_id)
);

-- ——— Integrità dei riferimenti polimorfici e della nidificazione ———
create schema if not exists authz;

create function authz.scope_exists(p_type text, p_id text) returns boolean
language sql stable security definer set search_path = '' as $$
  select case p_type
    when 'org' then exists (select 1 from public.orgs where id = p_id)
    when 'group' then exists (select 1 from public.groups where id = p_id)
    when 'person' then exists (select 1 from public.people where id::text = p_id)
    else false end;
$$;

-- SECURITY DEFINER: il controllo d'integrità deve vedere tutta la directory, a prescindere da chi scrive.
create function authz.check_scope_refs() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  t text; i text;
begin
  -- Un IF per tabella: PL/pgSQL risolve tutti i campi di NEW citati in un'espressione.
  if tg_table_name = 'memberships' then t := new.scope_type::text; i := new.scope_id; end if;
  if tg_table_name = 'join_rules' then t := new.from_type::text; i := new.from_id; end if;
  if tg_table_name = 'objects' then t := new.home_scope_type::text; i := new.home_scope_id; end if;
  if tg_table_name = 'grants' then t := new.subject_type::text; i := new.subject_id; end if;
  if tg_table_name = 'access_templates' then t := new.owner_scope_type::text; i := new.owner_scope_id; end if;
  if not authz.scope_exists(t, i) then
    raise exception 'Riferimento a uno spazio o persona inesistente in %: % %', tg_table_name, t, i using errcode = '23503';
  end if;
  return new;
end $$;

create trigger memberships_refs before insert or update on public.memberships for each row execute function authz.check_scope_refs();
create trigger join_rules_refs before insert or update on public.join_rules for each row execute function authz.check_scope_refs();
create trigger objects_refs before insert or update on public.objects for each row execute function authz.check_scope_refs();
create trigger grants_refs before insert or update on public.grants for each row execute function authz.check_scope_refs();
create trigger access_templates_refs before insert or update on public.access_templates for each row execute function authz.check_scope_refs();

-- Sottogruppi: profondità massima 2, stesso spazio ospitante del genitore.
create function authz.check_group_nesting() returns trigger
language plpgsql security definer set search_path = '' as $$
declare p record;
begin
  if new.parent_group_id is null then return new; end if;
  select * into p from public.groups where id = new.parent_group_id;
  if p.parent_group_id is not null then
    raise exception 'Profondità massima dei sottogruppi: 2' using errcode = '23514';
  end if;
  if exists (select 1 from public.groups where parent_group_id = new.id) then
    raise exception 'Un gruppo con sottogruppi non può diventare sottogruppo' using errcode = '23514';
  end if;
  if new.host_org_id <> p.host_org_id then
    raise exception 'Un sottogruppo ha lo stesso spazio ospitante del genitore' using errcode = '23514';
  end if;
  return new;
end $$;
create trigger groups_nesting before insert or update on public.groups for each row execute function authz.check_group_nesting();
