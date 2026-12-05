-- Collegamenti esterni e profili personali.

-- ———————————————————————— Collegamenti ————————————————————————
-- Un collegamento è un contenuto come gli altri (stessa tabella, stesse concessioni, stesse RLS):
-- per mostrarlo in un altro spazio si aggiunge una concessione, non una copia.
create type public.link_service as enum ('archivio', 'social', 'riunione', 'modulo', 'chat', 'sito');

alter table public.objects
  add column url text,
  add column link_service public.link_service,
  add column note text,
  add constraint objects_link_fields check ((kind = 'collegamento') = (url is not null and link_service is not null)),
  -- Solo indirizzi web: niente javascript:, data:, file:.
  add constraint objects_url_web check (url is null or url ~* '^https?://[^/\s]+\.[^/\s]+(/\S*)?$'),
  add constraint objects_note_len check (note is null or char_length(note) <= 140);

-- Lo stesso indirizzo non viene duplicato nello stesso spazio d'origine.
create unique index objects_link_unique on public.objects (home_scope_type, home_scope_id, lower(url)) where url is not null;

-- ———————————————————————— Profili ————————————————————————
create type public.profile_audience as enum ('spazi', 'coordinatori', 'solo_io');
create type public.contact_pref as enum ('ora', 'email', 'telefono');

-- Solo il nome (in people) è necessario. Nessun campo su opinioni, appartenenze esterne o salute.
create table public.profiles (
  person_id uuid primary key references public.people (id) on delete cascade,
  pronouns text check (pronouns is null or char_length(pronouns) <= 20),
  bio text check (bio is null or char_length(bio) <= 280),
  skills text[] not null default '{}' check (cardinality(skills) <= 20),
  availability text[] not null default '{}' check (cardinality(availability) <= 6),
  phone text check (phone is null or phone ~ '^\+?[0-9 ]{6,20}$'),
  contact_pref public.contact_pref not null default 'ora',
  links jsonb not null default '[]' check (jsonb_typeof(links) = 'array' and jsonb_array_length(links) <= 5),
  vis_bio public.profile_audience not null default 'spazi',
  vis_skills public.profile_audience not null default 'spazi',
  vis_availability public.profile_audience not null default 'spazi',
  vis_phone public.profile_audience not null default 'coordinatori',
  vis_links public.profile_audience not null default 'spazi',
  updated_at timestamptz not null default now()
);

-- I collegamenti del profilo: ogni elemento {url, label} con indirizzo web.
create function authz.check_profile_links() returns trigger
language plpgsql security definer set search_path = '' as $$
declare l jsonb;
begin
  for l in select * from jsonb_array_elements(new.links) loop
    if jsonb_typeof(l) <> 'object' or coalesce(l->>'url', '') !~* '^https?://[^/\s]+\.[^/\s]+(/\S*)?$'
       or char_length(coalesce(l->>'label', '')) > 30 then
      raise exception 'collegamento del profilo non valido: %', l;
    end if;
  end loop;
  new.updated_at := now();
  return new;
end $$;
create trigger profiles_links before insert or update on public.profiles
  for each row execute function authz.check_profile_links();

/**
 * Chi vede un campo del profilo (stessa regola del prototipo):
 *  - la persona stessa, sempre;
 *  - 'spazi': chi condivide con lei almeno uno spazio attivo (membership dirette o da regola);
 *  - 'coordinatori': chi coordina direttamente uno dei suoi spazi, o uno spazio in cui ha chiesto di entrare.
 * Nessuna visibilità per eredità dall'alto.
 */
create function authz.profile_field_visible(p_viewer uuid, p_owner uuid, p_audience public.profile_audience) returns boolean
language sql stable security definer set search_path = '' as $$
  select case
    when p_viewer is null then false
    when p_viewer = p_owner then true
    when p_audience = 'solo_io' then false
    when p_audience = 'coordinatori' then exists (
      select 1 from public.memberships c
      where c.person_id = p_viewer and c.status = 'attiva' and c.role = 'coordinatore'
        and (exists (select 1 from authz.effective_memberships(p_owner) o where o.scope_type = c.scope_type and o.scope_id = c.scope_id)
          or exists (select 1 from public.memberships r where r.person_id = p_owner and r.status = 'in_attesa' and r.scope_type = c.scope_type and r.scope_id = c.scope_id)))
    else exists (
      select 1 from authz.effective_memberships(p_owner) o
      join authz.effective_memberships(p_viewer) v on v.scope_type = o.scope_type and v.scope_id = o.scope_id)
  end;
$$;

create function authz.can_see_profile(p_viewer uuid, p_owner uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select authz.profile_field_visible(p_viewer, p_owner, 'spazi') or authz.profile_field_visible(p_viewer, p_owner, 'coordinatori');
$$;

revoke all on function authz.check_profile_links(), authz.profile_field_visible(uuid, uuid, public.profile_audience), authz.can_see_profile(uuid, uuid) from public;
grant execute on function authz.profile_field_visible(uuid, uuid, public.profile_audience), authz.can_see_profile(uuid, uuid) to authenticated;

-- ———————————————————————— RLS ————————————————————————
alter table public.profiles enable row level security;
revoke all on public.profiles from anon, authenticated;
-- La tabella la legge e la scrive solo la persona stessa; gli altri passano da profile_of(), che filtra i campi.
grant select, insert, update, delete on public.profiles to authenticated;
create policy profiles_own on public.profiles for all to authenticated
  using (person_id = (select auth.uid())) with check (person_id = (select auth.uid()));

-- Anche il nome non è più visibile a tutti: solo a sé e a chi può vedere il profilo.
drop policy people_read on public.people;
create policy people_read on public.people for select to authenticated
  using (id = (select auth.uid()) or authz.can_see_profile((select auth.uid()), id));
grant update (display_name) on public.people to authenticated;
create policy people_update_self on public.people for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()) and char_length(btrim(display_name)) >= 2);

-- ———————————————————————— RPC ————————————————————————
/** Il profilo di una persona come lo vede chi chiama: i campi non consentiti non escono dal database. */
create function public.profile_of(p_person uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  p public.profiles;
  name text;
begin
  if not authz.can_see_profile(me, p_person) then return null; end if;
  select display_name into name from public.people where id = p_person;
  select * into p from public.profiles where person_id = p_person;
  return jsonb_strip_nulls(jsonb_build_object(
    'person_id', p_person,
    'display_name', name,
    'pronouns', p.pronouns,
    'contact_pref', coalesce(p.contact_pref, 'ora'),
    'bio', case when authz.profile_field_visible(me, p_person, coalesce(p.vis_bio, 'spazi')) then p.bio end,
    'skills', case when authz.profile_field_visible(me, p_person, coalesce(p.vis_skills, 'spazi')) then to_jsonb(p.skills) end,
    'availability', case when authz.profile_field_visible(me, p_person, coalesce(p.vis_availability, 'spazi')) then to_jsonb(p.availability) end,
    'phone', case when authz.profile_field_visible(me, p_person, coalesce(p.vis_phone, 'coordinatori')) then p.phone end,
    'links', case when authz.profile_field_visible(me, p_person, coalesce(p.vis_links, 'spazi')) then p.links end
  ));
end $$;
revoke all on function public.profile_of(uuid) from public;
grant execute on function public.profile_of(uuid) to authenticated;
