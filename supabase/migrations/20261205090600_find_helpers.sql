-- B-25 · Trova chi può aiutare.
-- Chi coordina cerca per competenza SOLO tra chi è attivo nei propri spazi (anche tramite regola),
-- e solo tra chi rende visibili le competenze a chi chiama. Niente spazi discendenti, niente ricerca
-- di rete, nessun risultato senza almeno una competenza: non è un elenco iscritti.
create function public.find_helpers(p_skills text[], p_availability text[] default '{}', p_scope text default null)
returns table (person_id uuid, display_name text, matched text[], availability text[], scopes text[])
language plpgsql stable security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
begin
  if me is null or coalesce(cardinality(p_skills), 0) = 0 then return; end if;
  if cardinality(p_skills) > 10 or coalesce(cardinality(p_availability), 0) > 6 then
    raise exception 'troppi filtri';
  end if;
  return query
  with mine as (
    select m.scope_type, m.scope_id from public.memberships m
    where m.person_id = me and m.status = 'attiva' and m.role = 'coordinatore'
      and (p_scope is null or m.scope_id = p_scope)
  ),
  cand as (
    select pr.person_id, pr.skills, pr.availability, pr.vis_skills, pr.vis_availability,
           array(select e.scope_id from authz.effective_memberships(pr.person_id) e
                 join mine on mine.scope_type = e.scope_type and mine.scope_id = e.scope_id
                 order by e.scope_id) as scopes
    from public.profiles pr
    where pr.person_id <> me
  ),
  vis as (
    select c.*,
      array(select s from unnest(c.skills) s where lower(s) in (select lower(x) from unnest(p_skills) x)) as hit,
      case when authz.profile_field_visible(me, c.person_id, c.vis_availability) then c.availability else '{}'::text[] end as avail
    from cand c
    where cardinality(c.scopes) > 0 and authz.profile_field_visible(me, c.person_id, c.vis_skills)
  )
  select v.person_id, pe.display_name, v.hit, v.avail, v.scopes
  from vis v join public.people pe on pe.id = v.person_id
  where cardinality(v.hit) > 0
    and (coalesce(cardinality(p_availability), 0) = 0 or v.avail && p_availability)
  order by cardinality(v.hit) desc, pe.display_name
  limit 50;
end $$;
revoke all on function public.find_helpers(text[], text[], text) from public;
grant execute on function public.find_helpers(text[], text[], text) to authenticated;
