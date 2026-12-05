-- Inviti ai gruppi. Un invito è una riga di membership con stato 'invitato': non concede nulla
-- finché la persona non accetta, compare una volta sola e si chiude da solo se nel frattempo entra per regola.

alter table public.memberships
  add column invited_by uuid references public.people (id) on delete set null,
  add column invited_at timestamptz,
  add column invite_note text check (invite_note is null or char_length(invite_note) <= 280),
  add constraint memberships_invite_fields check (status <> 'invitato' or (invited_by is not null and invited_at is not null and scope_type = 'group'));

-- Un invito non blocca le regole automatiche (le altre righe dirette sì).
create or replace function authz.effective_memberships(p_person uuid)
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
        where x.person_id = p_person and x.scope_type = 'group' and x.scope_id = r.group_id and x.status <> 'invitato')
  )
  select distinct on (eff.scope_type, eff.scope_id)
    eff.scope_type, eff.scope_id, eff.role, eff.derived_rule, eff.derived_source
  from eff
  order by eff.scope_type, eff.scope_id, eff.depth;
$$;

create or replace function authz.join_option(p_person uuid, p_group text) returns jsonb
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

  if d.status = 'invitato' then
    return jsonb_build_object('kind', 'invitato', 'by', d.invited_by, 'at', d.invited_at, 'note', d.invite_note, 'role', d.role);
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

/**
 * Chi coordina DIRETTAMENTE il gruppo invita chi può già vedere (spazio in comune), se non ne fa parte
 * e non ha pratiche aperte. Una richiesta in attesa si accetta, non si invita: niente doppie notifiche.
 * Restituisce 'ok' o il motivo del rifiuto.
 */
create function authz.can_invite(p_inviter uuid, p_person uuid, p_group text) returns text
language plpgsql stable security definer set search_path = '' as $$
declare d public.memberships;
begin
  if p_inviter is null or p_inviter = p_person then return 'se_stesso'; end if;
  if not exists (select 1 from public.memberships where person_id = p_inviter and scope_type = 'group' and scope_id = p_group
                 and status = 'attiva' and role = 'coordinatore') then return 'non_coordini'; end if;
  select * into d from public.memberships where person_id = p_person and scope_type = 'group' and scope_id = p_group;
  if found and d.status = 'invitato' then return 'gia_invitato'; end if;
  if found and d.status = 'in_attesa' then return 'ha_chiesto'; end if;
  if found and d.status = 'sospesa' then return 'sospeso'; end if;
  if authz.is_member(p_person, 'group', p_group) then return 'gia_membro'; end if;
  if not authz.can_see_profile(p_inviter, p_person) then return 'non_visibile'; end if;
  return 'ok';
end $$;
revoke all on function authz.can_invite(uuid, uuid, text) from public;
grant execute on function authz.can_invite(uuid, uuid, text) to authenticated;

create function public.invite_to_group(p_person uuid, p_group text, p_note text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare why text := authz.can_invite(auth.uid(), p_person, p_group);
begin
  if why <> 'ok' then raise exception 'Invito non consentito (%)', why using errcode = '42501'; end if;
  insert into public.memberships (person_id, scope_type, scope_id, role, status, invited_by, invited_at, invite_note)
  values (p_person, 'group', p_group, 'collaboratore', 'invitato', auth.uid(), now(), nullif(btrim(p_note), ''));
end $$;

/** Ritira un invito: solo chi coordina il gruppo, solo se è ancora aperto. */
create function public.withdraw_invite(p_person uuid, p_group text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not authz.is_coordinator(auth.uid(), 'group', p_group) then
    raise exception 'Solo chi coordina il gruppo ritira gli inviti' using errcode = '42501';
  end if;
  delete from public.memberships where person_id = p_person and scope_type = 'group' and scope_id = p_group and status = 'invitato';
  if not found then raise exception 'Nessun invito aperto' using errcode = 'P0002'; end if;
end $$;

/** Accetta o rifiuta un invito ricevuto. Rifiutare cancella la riga: chi ha invitato vede solo che non è più aperto. */
create function public.respond_invite(p_group text, p_accept boolean) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if p_accept then
    update public.memberships set status = 'attiva'
    where person_id = me and scope_type = 'group' and scope_id = p_group and status = 'invitato';
  else
    delete from public.memberships where person_id = me and scope_type = 'group' and scope_id = p_group and status = 'invitato';
  end if;
  if not found then raise exception 'Nessun invito aperto' using errcode = 'P0002'; end if;
  return authz.join_option(me, p_group);
end $$;

/** Inviti aperti per l'Inbox: esclude quelli resi superflui da una regola automatica. */
create function public.my_invites() returns table (group_id text, invited_by uuid, invited_at timestamptz, note text, role public.member_role)
language sql stable security definer set search_path = '' as $$
  select m.scope_id, m.invited_by, m.invited_at, m.invite_note, m.role
  from public.memberships m
  where m.person_id = auth.uid() and m.status = 'invitato'
    and not authz.is_member(auth.uid(), 'group', m.scope_id)
  order by m.invited_at desc;
$$;

revoke all on function public.invite_to_group(uuid, text, text), public.withdraw_invite(uuid, text), public.respond_invite(text, boolean), public.my_invites() from public;
grant execute on function public.invite_to_group(uuid, text, text), public.withdraw_invite(uuid, text), public.respond_invite(text, boolean), public.my_invites() to authenticated;
