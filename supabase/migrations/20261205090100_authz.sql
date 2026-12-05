-- ORA! Workspace — motore di autorizzazione centralizzato (B-20)
-- Stesse regole del prototipo (prototype/src/auth/engine.ts), ma qui sono vincolanti.
--  * default deny: senza concessione nessun accesso;
--  * additività: vince il diritto più alto tra le concessioni applicabili;
--  * nessuna eredità dall'alto: i discendenti valgono solo se la concessione o la regola lo dichiara;
--  * revoca dinamica: tutto è calcolato a ogni richiesta, nessuna copia di diritti o membership.
-- Lo schema authz NON va esposto dall'API (non aggiungerlo agli "Exposed schemas" di Supabase).

create function authz.org_descendants(p_org text) returns setof text
language sql stable set search_path = '' as $$
  with recursive d(id) as (
    select id from public.orgs where parent_id = p_org
    union all
    select o.id from public.orgs o join d on o.parent_id = d.id
  )
  select id from d;
$$;

create function authz.org_ancestors(p_org text) returns setof text
language sql stable set search_path = '' as $$
  with recursive a(id, parent_id) as (
    select id, parent_id from public.orgs where id = p_org
    union all
    select o.id, o.parent_id from public.orgs o join a on o.id = a.parent_id
  )
  select id from a where id <> p_org;
$$;

/**
 * Membership effettive: dirette attive + DERIVATE da regole automatiche.
 * Le derivate si concatenano fino a 3 passi (nazionale → locale → sottogruppo).
 * Una membership diretta sospesa o in attesa sul gruppo prevale sulla regola.
 */
create function authz.effective_memberships(p_person uuid)
returns table (scope_type public.scope_type, scope_id text, role public.member_role, derived_rule uuid, derived_source text)
language sql stable security definer set search_path = '' as $$
  with recursive eff(scope_type, scope_id, role, derived_rule, derived_source, depth) as (
    select m.scope_type, m.scope_id, m.role, null::uuid, null::text, 0
    from public.memberships m
    where m.person_id = p_person and m.status = 'attiva'
    union
    select 'group'::public.scope_type, r.group_id, r.role, r.id, e.scope_id, e.depth + 1
    from eff e
    join public.join_rules r
      on r.effect = 'automatico'
     and (r.min_role is null or e.role >= r.min_role)
     and r.from_type = e.scope_type
     and (r.from_id = e.scope_id
          or (r.include_descendants and r.from_id in (select authz.org_ancestors(e.scope_id))))
    where e.depth < 3
      and not exists (
        select 1 from public.memberships x
        where x.person_id = p_person and x.scope_type = 'group' and x.scope_id = r.group_id)
  )
  select distinct on (eff.scope_type, eff.scope_id)
    eff.scope_type, eff.scope_id, eff.role, eff.derived_rule, eff.derived_source
  from eff
  order by eff.scope_type, eff.scope_id, eff.depth;
$$;

/** Spazio (tra le membership effettive) che soddisfa una regola, o null. */
create function authz.rule_source(p_person uuid, p_rule uuid) returns text
language sql stable security definer set search_path = '' as $$
  select e.scope_id
  from public.join_rules r
  join authz.effective_memberships(p_person) e
    on e.scope_type = r.from_type
   and (r.min_role is null or e.role >= r.min_role)
   and (e.scope_id = r.from_id
        or (r.include_descendants and r.from_id in (select authz.org_ancestors(e.scope_id))))
  where r.id = p_rule
  limit 1;
$$;

create function authz.is_member(p_person uuid, p_type public.scope_type, p_id text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from authz.effective_memberships(p_person) e where e.scope_type = p_type and e.scope_id = p_id);
$$;

/** Coordinamento solo per membership DIRETTE: una regola automatica non rende mai coordinatori. */
create function authz.is_coordinator(p_person uuid, p_type public.scope_type, p_id text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.memberships m
    where m.person_id = p_person and m.scope_type = p_type and m.scope_id = p_id
      and m.status = 'attiva' and m.role >= 'coordinatore');
$$;

create function authz.effective_right(p_person uuid, p_object text) returns public.access_right
language sql stable security definer set search_path = '' as $$
  with me as (select * from authz.effective_memberships(p_person))
  select case
    when p_person is null then null
    when exists (select 1 from public.objects o where o.id = p_object and o.owner_id = p_person) then 'gestione'::public.access_right
    else (
      select max(g.access)
      from public.grants g
      where g.object_id = p_object
        and (
          (g.subject_type = 'person' and g.subject_id = p_person::text)
          or (g.subject_type = 'group' and exists (select 1 from me where me.scope_type = 'group' and me.scope_id = g.subject_id))
          or (g.subject_type = 'org' and exists (
                select 1 from me where me.scope_type = 'org'
                  and (me.scope_id = g.subject_id
                       or (g.include_descendants and g.subject_id in (select authz.org_ancestors(me.scope_id))))))
        ))
  end;
$$;

create function authz.can(p_person uuid, p_object text, p_right public.access_right) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(authz.effective_right(p_person, p_object) >= p_right, false);
$$;

/**
 * Cosa può fare una persona per entrare in un gruppo.
 * kind: membro | sospeso | in_attesa | entra | richiedi | invito | non_trovato
 */
create function authz.join_option(p_person uuid, p_group text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  g public.groups;
  d public.memberships;
  m record;
  r public.join_rules;
  src text;
begin
  select * into g from public.groups where id = p_group;
  if not found or p_person is null then return jsonb_build_object('kind', 'non_trovato'); end if;

  select * into d from public.memberships
  where person_id = p_person and scope_type = 'group' and scope_id = p_group;
  if found and d.status = 'sospesa' then return jsonb_build_object('kind', 'sospeso'); end if;
  if found and d.status = 'in_attesa' then return jsonb_build_object('kind', 'in_attesa'); end if;

  select * into m from authz.effective_memberships(p_person) e where e.scope_type = 'group' and e.scope_id = p_group;
  if found then
    return jsonb_build_object('kind', 'membro', 'role', m.role, 'rule_id', m.derived_rule, 'source_id', m.derived_source);
  end if;

  for r in select * from public.join_rules where group_id = p_group and effect = 'diretto' order by created_at, id loop
    src := authz.rule_source(p_person, r.id);
    if src is not null then
      return jsonb_build_object('kind', 'entra', 'rule_id', r.id, 'source_id', src, 'role', r.role);
    end if;
  end loop;

  if g.join_mode = 'aperto' then return jsonb_build_object('kind', 'entra', 'role', 'collaboratore'); end if;
  return jsonb_build_object('kind', case g.join_mode when 'su_richiesta' then 'richiedi' else 'invito' end);
end $$;

/** Chi può gestire un contenuto: chi lo possiede o ha il diritto di gestione. */
create function authz.can_manage_object(p_person uuid, p_object text) returns boolean
language sql stable security definer set search_path = '' as $$
  select authz.can(p_person, p_object, 'gestione');
$$;

revoke all on all functions in schema authz from public;
