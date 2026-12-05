-- ORA! Workspace — RPC per ingresso nei gruppi, sottogruppi e modelli di accesso (B-20)
-- Tutte SECURITY DEFINER: verificano i permessi qui dentro, con auth.uid(), e mai con parametri del client.

create function public.my_memberships()
returns table (scope_type public.scope_type, scope_id text, role public.member_role, derived_rule uuid, derived_source text)
language sql stable security definer set search_path = '' as $$
  select * from authz.effective_memberships((select auth.uid()));
$$;

create function public.my_join_option(p_group text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select authz.join_option((select auth.uid()), p_group);
$$;

create function public.join_group(p_group text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  opt jsonb := authz.join_option(me, p_group);
begin
  if opt->>'kind' <> 'entra' then
    raise exception 'Ingresso non consentito (%)', opt->>'kind' using errcode = '42501';
  end if;
  insert into public.memberships (person_id, scope_type, scope_id, role, status)
  values (me, 'group', p_group, (opt->>'role')::public.member_role, 'attiva');
  return authz.join_option(me, p_group);
end $$;

create function public.request_join(p_group text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  opt jsonb := authz.join_option(me, p_group);
begin
  if opt->>'kind' <> 'richiedi' then
    raise exception 'Richiesta non consentita (%)', opt->>'kind' using errcode = '42501';
  end if;
  insert into public.memberships (person_id, scope_type, scope_id, role, status)
  values (me, 'group', p_group, 'collaboratore', 'in_attesa');
  return authz.join_option(me, p_group);
end $$;

/** Esce da un gruppo o ritira una richiesta. Una sospensione non si cancella uscendo. */
create function public.leave_group(p_group text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  d public.memberships;
begin
  select * into d from public.memberships where person_id = me and scope_type = 'group' and scope_id = p_group;
  if not found then
    raise exception 'Nessuna membership diretta da lasciare (le membership automatiche dipendono dallo spazio di origine)' using errcode = 'P0002';
  end if;
  if d.status = 'sospesa' then
    raise exception 'Una partecipazione sospesa non si può cancellare uscendo' using errcode = '42501';
  end if;
  if d.role >= 'coordinatore' and not exists (
    select 1 from public.memberships x where x.scope_type = 'group' and x.scope_id = p_group
      and x.person_id <> me and x.status = 'attiva' and x.role >= 'coordinatore') then
    raise exception 'Sei l’unica persona che coordina: nomina qualcun altro prima di uscire' using errcode = '42501';
  end if;
  delete from public.memberships where person_id = me and scope_type = 'group' and scope_id = p_group;
  return authz.join_option(me, p_group);
end $$;

create function public.decide_join_request(p_person uuid, p_group text, p_accept boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not authz.is_coordinator(auth.uid(), 'group', p_group) then
    raise exception 'Solo chi coordina il gruppo decide le richieste' using errcode = '42501';
  end if;
  if p_accept then
    update public.memberships set status = 'attiva'
    where person_id = p_person and scope_type = 'group' and scope_id = p_group and status = 'in_attesa';
  else
    delete from public.memberships
    where person_id = p_person and scope_type = 'group' and scope_id = p_group and status = 'in_attesa';
  end if;
  if not found then raise exception 'Nessuna richiesta in attesa' using errcode = 'P0002'; end if;
end $$;

create function public.create_subgroup(p_parent text, p_name text, p_mode public.join_mode, p_fast_from_parent boolean default true)
returns text
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  p public.groups;
  new_id text;
begin
  if not authz.is_coordinator(me, 'group', p_parent) then
    raise exception 'Solo chi coordina il gruppo crea sottogruppi' using errcode = '42501';
  end if;
  if length(trim(p_name)) < 3 then
    raise exception 'Nome troppo corto' using errcode = '22023';
  end if;
  select * into p from public.groups where id = p_parent;
  new_id := 'g-' || substr(md5(random()::text || clock_timestamp()::text), 1, 10);
  -- Il trigger di nidificazione rifiuta la profondità 3.
  insert into public.groups (id, name, kind, host_org_id, parent_group_id, join_mode)
  values (new_id, trim(p_name), 'gruppo', p.host_org_id, p_parent, p_mode);
  insert into public.memberships (person_id, scope_type, scope_id, role) values (me, 'group', new_id, 'coordinatore');
  if p_fast_from_parent then
    insert into public.join_rules (group_id, from_type, from_id, effect, role, created_by)
    values (new_id, 'group', p_parent, 'diretto', 'collaboratore', me);
  end if;
  return new_id;
end $$;

/**
 * Applica un modello di accesso a un gruppo. Mai abbassare un diritto esistente.
 * Serve: coordinare lo spazio proprietario del modello e poter gestire ogni risorsa.
 * Restituisce le righe cambiate, per l'anteprima e l'annullamento lato client.
 */
create function public.apply_access_template(p_template text, p_group text, p_dry_run boolean default false)
returns table (object_id text, before public.access_right, after public.access_right, outcome text)
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  t public.access_templates;
begin
  select * into t from public.access_templates where id = p_template;
  if not found or not authz.is_coordinator(me, t.owner_scope_type, t.owner_scope_id) then
    raise exception 'Modello non disponibile' using errcode = '42501';
  end if;
  if not exists (select 1 from public.groups where id = p_group) then
    raise exception 'Gruppo inesistente' using errcode = 'P0002';
  end if;
  if exists (select 1 from public.access_template_items i where i.template_id = p_template
             and not authz.can_manage_object(me, i.object_id)) then
    raise exception 'Non puoi gestire tutte le risorse del modello' using errcode = '42501';
  end if;

  return query
  select i.object_id, g.access,
         greatest(coalesce(g.access, i.access), i.access),
         case when g.access is null then 'nuovo' when g.access >= i.access then 'presente' else 'aumenta' end
  from public.access_template_items i
  left join public.grants g on g.object_id = i.object_id and g.subject_type = 'group' and g.subject_id = p_group
  where i.template_id = p_template
  order by i.object_id;

  if not p_dry_run then
    insert into public.grants as g (object_id, subject_type, subject_id, access)
    select i.object_id, 'group', p_group, i.access from public.access_template_items i where i.template_id = p_template
    on conflict on constraint grants_object_id_subject_type_subject_id_key do update set access = greatest(g.access, excluded.access);
  end if;
end $$;

revoke all on function
  public.my_memberships(), public.my_join_option(text), public.join_group(text), public.request_join(text),
  public.leave_group(text), public.decide_join_request(uuid, text, boolean),
  public.create_subgroup(text, text, public.join_mode, boolean), public.apply_access_template(text, text, boolean)
from public, anon;
grant execute on function
  public.my_memberships(), public.my_join_option(text), public.join_group(text), public.request_join(text),
  public.leave_group(text), public.decide_join_request(uuid, text, boolean),
  public.create_subgroup(text, text, public.join_mode, boolean), public.apply_access_template(text, text, boolean)
to authenticated;
