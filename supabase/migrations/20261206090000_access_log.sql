-- «Chi ha accesso e perché» (B-28).
-- 1. Registro IMMUTABILE delle modifiche ai permessi, scritto solo da trigger:
--    concessioni, membership, regole di ingresso, modalità di ingresso, creazione ed eliminazione di contenuti.
--    Nessuno lo modifica o lo cancella, nemmeno chi coordina. Lo legge solo chi coordina uno degli spazi coinvolti.
-- 2. Spiegazioni su richiesta: perché una persona ha (o non ha) accesso a un contenuto o a uno spazio,
--    solo per chi coordina lo spazio o gestisce il contenuto.

create table public.access_log (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  -- null = operazione di sistema (seed, migrazioni, regole automatiche).
  actor uuid references public.people (id) on delete set null,
  action text not null,
  object_id text,
  -- Spazi coinvolti, come 'org:<id>' o 'group:<id>': determinano chi può leggere la riga.
  scope_keys text[] not null default '{}',
  before jsonb,
  after jsonb
);
create index access_log_scopes_idx on public.access_log using gin (scope_keys);
create index access_log_object_idx on public.access_log (object_id, at desc);

-- Immutabilità anche per chi possiede la tabella: niente UPDATE né DELETE, nemmeno per errore.
create function authz.access_log_immutable() returns trigger
language plpgsql set search_path = '' as $$
begin
  raise exception 'Il registro degli accessi non si modifica né si cancella' using errcode = '42501';
end $$;
create trigger access_log_no_change before update or delete on public.access_log
  for each row execute function authz.access_log_immutable();
create trigger access_log_no_truncate before truncate on public.access_log
  for each statement execute function authz.access_log_immutable();

create function authz.scope_key(p_type text, p_id text) returns text
language sql immutable set search_path = '' as $$ select p_type || ':' || p_id $$;

/** Spazi interessati da una concessione: lo spazio del contenuto e, se è uno spazio, il destinatario. */
create function authz.grant_scope_keys(p_object text, p_subject_type text, p_subject_id text) returns text[]
language sql stable security definer set search_path = '' as $$
  select array_remove(array[
    (select authz.scope_key(o.home_scope_type::text, o.home_scope_id) from public.objects o where o.id = p_object),
    case when p_subject_type in ('org', 'group') then authz.scope_key(p_subject_type, p_subject_id) end
  ], null);
$$;

create function authz.log_access_change() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  r jsonb := to_jsonb(coalesce(new, old));
  keys text[];
  act text := lower(tg_table_name) || '.' || lower(tg_op);
begin
  if tg_table_name = 'grants' then
    keys := authz.grant_scope_keys(r->>'object_id', r->>'subject_type', r->>'subject_id');
  elsif tg_table_name = 'memberships' then
    keys := array[authz.scope_key(r->>'scope_type', r->>'scope_id')];
  elsif tg_table_name = 'join_rules' then
    keys := array[authz.scope_key('group', r->>'group_id'), authz.scope_key(r->>'from_type', r->>'from_id')];
  elsif tg_table_name = 'groups' then
    keys := array[authz.scope_key('group', r->>'id')];
  elsif tg_table_name = 'objects' then
    keys := array[authz.scope_key(r->>'home_scope_type', r->>'home_scope_id')];
  end if;
  insert into public.access_log (actor, action, object_id, scope_keys, before, after)
  values (
    (select p.id from public.people p where p.id = auth.uid()),
    act,
    case when tg_table_name = 'grants' then r->>'object_id' when tg_table_name = 'objects' then r->>'id' end,
    keys,
    case when tg_op <> 'INSERT' then to_jsonb(old) end,
    case when tg_op <> 'DELETE' then to_jsonb(new) end
  );
  return null;
end $$;

create trigger grants_log after insert or update or delete on public.grants
  for each row execute function authz.log_access_change();
create trigger memberships_log after insert or update or delete on public.memberships
  for each row execute function authz.log_access_change();
create trigger join_rules_log after insert or update or delete on public.join_rules
  for each row execute function authz.log_access_change();
create trigger groups_mode_log after update of join_mode on public.groups
  for each row when (old.join_mode is distinct from new.join_mode) execute function authz.log_access_change();
create trigger objects_log after insert or delete on public.objects
  for each row execute function authz.log_access_change();

/** Chi coordina DIRETTAMENTE almeno uno degli spazi indicati. */
create function authz.coordinates_any(p_person uuid, p_keys text[]) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.memberships m
    where m.person_id = p_person and m.status = 'attiva' and m.role >= 'coordinatore'
      and authz.scope_key(m.scope_type::text, m.scope_id) = any (p_keys));
$$;

alter table public.access_log enable row level security;
revoke all on public.access_log from anon, authenticated;
grant select on public.access_log to authenticated;
create policy access_log_read on public.access_log for select to authenticated
  using (authz.coordinates_any((select auth.uid()), scope_keys));

/**
 * Perché una persona ha (o non ha) accesso a un contenuto.
 * La chiede solo chi coordina lo spazio del contenuto o lo gestisce: la risposta non esce dal perimetro.
 */
create function public.explain_access(p_person uuid, p_object text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  o public.objects;
begin
  select * into o from public.objects where id = p_object;
  if o.id is null or not (authz.can_manage_object(me, p_object)
      or authz.is_coordinator(me, o.home_scope_type, o.home_scope_id)) then
    -- Stessa risposta per «non esiste» e «non autorizzato».
    raise exception 'Contenuto non disponibile' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'right', authz.effective_right(p_person, p_object),
    'owner', o.owner_id = p_person,
    'via', coalesce((
      select jsonb_agg(jsonb_build_object('subject_type', g.subject_type, 'subject_id', g.subject_id,
                                          'include_descendants', g.include_descendants, 'access', g.access))
      from public.grants g
      where g.object_id = p_object and (
        (g.subject_type = 'person' and g.subject_id = p_person::text)
        or exists (select 1 from authz.effective_memberships(p_person) e
          where (g.subject_type = 'group' and e.scope_type = 'group' and e.scope_id = g.subject_id)
             or (g.subject_type = 'org' and e.scope_type = 'org' and (e.scope_id = g.subject_id
                 or (g.include_descendants and e.scope_id in (select authz.org_descendants(g.subject_id))))))
      )), '[]'::jsonb)
  );
end $$;

/** Perché una persona fa (o non fa) parte di uno spazio: diretta, per regola, in attesa, invitata, sospesa. Solo per chi coordina. */
create function public.explain_membership(p_person uuid, p_scope_type public.scope_type, p_scope_id text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  d public.memberships;
  e record;
begin
  if not authz.is_coordinator(me, p_scope_type, p_scope_id) then
    raise exception 'Solo chi coordina lo spazio' using errcode = '42501';
  end if;
  select * into d from public.memberships where person_id = p_person and scope_type = p_scope_type and scope_id = p_scope_id;
  select * into e from authz.effective_memberships(p_person) x where x.scope_type = p_scope_type and x.scope_id = p_scope_id limit 1;
  return jsonb_build_object(
    'direct_status', d.status,
    'direct_role', d.role,
    'effective_role', e.role,
    'derived_rule', e.derived_rule,
    'derived_source', e.derived_source
  );
end $$;

revoke all on function authz.access_log_immutable(), authz.scope_key(text, text), authz.grant_scope_keys(text, text, text),
  authz.log_access_change(), authz.coordinates_any(uuid, text[]) from public;
grant execute on function authz.scope_key(text, text), authz.coordinates_any(uuid, text[]) to authenticated;
revoke all on function public.explain_access(uuid, text), public.explain_membership(uuid, public.scope_type, text) from public;
grant execute on function public.explain_access(uuid, text), public.explain_membership(uuid, public.scope_type, text) to authenticated;
