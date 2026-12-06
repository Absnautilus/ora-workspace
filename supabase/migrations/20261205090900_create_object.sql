-- Creazione di contenuti (B-17).
-- La regola «chi può creare cosa e dove» vive qui, non nel frontend:
--  - si crea solo in uno spazio di cui si fa parte (anche tramite regola automatica);
--  - con il ruolo minimo per il tipo (stessa tabella del prototipo: CREATE_MIN_ROLE);
--  - il pubblico iniziale è lo spazio, i suoi discendenti solo se richiesti, oppure nessuno (bozza).
-- Nessun default «tutta la rete»: la rete si raggiunge solo con una concessione esplicita, dopo.

create function authz.min_role_to_create(p_kind public.object_kind) returns public.member_role
language sql immutable set search_path = '' as $$
  select (case p_kind
    when 'discussione' then 'iscritto'
    when 'collegamento' then 'iscritto'
    when 'documento' then 'volontario'
    when 'attivita' then 'volontario'
    when 'evento' then 'collaboratore'
    else 'coordinatore' end)::public.member_role;
$$;

create function authz.can_create(p_person uuid, p_type public.scope_type, p_id text, p_kind public.object_kind) returns boolean
language sql stable security definer set search_path = '' as $$
  select p_person is not null and exists (
    select 1 from authz.effective_memberships(p_person) e
    where e.scope_type = p_type and e.scope_id = p_id and e.role >= authz.min_role_to_create(p_kind));
$$;

revoke all on function authz.min_role_to_create(public.object_kind), authz.can_create(uuid, public.scope_type, text, public.object_kind) from public;
grant execute on function authz.min_role_to_create(public.object_kind), authz.can_create(uuid, public.scope_type, text, public.object_kind) to authenticated;

-- La policy di inserimento passa da «ne fai parte» a «ne fai parte con il ruolo giusto per quel tipo».
drop policy objects_insert on public.objects;
create policy objects_insert on public.objects for insert to authenticated
  with check (owner_id = (select auth.uid()) and authz.can_create((select auth.uid()), home_scope_type, home_scope_id, kind));

/**
 * Crea un contenuto e le sue concessioni iniziali in una sola transazione.
 * SECURITY INVOKER: valgono le policy RLS di chi chiama (objects_insert, grants_write).
 * p_audience: 'spazio' | 'discendenti' | 'privato'. p_assignee: per le attività, una persona dello spazio.
 */
create function public.create_object(
  p_kind public.object_kind, p_title text, p_scope_type public.scope_type, p_scope_id text,
  p_audience text default 'spazio', p_assignee uuid default null
) returns text
language plpgsql security invoker set search_path = '' as $$
declare
  me uuid := auth.uid();
  new_id text := p_kind::text || '-' || replace(gen_random_uuid()::text, '-', '');
  base public.access_right := case p_kind when 'documento' then 'lettura' else 'commento' end;
begin
  if p_kind not in ('evento', 'attivita', 'documento', 'discussione') then
    raise exception 'Tipo non creabile da qui: %', p_kind using errcode = '22023';
  end if;
  if length(btrim(coalesce(p_title, ''))) < 3 or length(p_title) > 120 then
    raise exception 'Titolo tra 3 e 120 caratteri' using errcode = '22023';
  end if;
  if p_audience not in ('spazio', 'discendenti', 'privato') then
    raise exception 'Pubblico non valido: %', p_audience using errcode = '22023';
  end if;
  if p_audience = 'discendenti' and p_scope_type <> 'org' then
    raise exception 'Solo un''organizzazione ha livelli sotto' using errcode = '22023';
  end if;
  if not authz.can_create(me, p_scope_type, p_scope_id, p_kind) then
    raise exception 'Non puoi creare questo tipo di contenuto in questo spazio' using errcode = '42501';
  end if;
  if p_assignee is not null and (p_kind <> 'attivita' or not authz.is_member(p_assignee, p_scope_type, p_scope_id)) then
    raise exception 'Si assegna solo un''attività, e solo a una persona dello spazio' using errcode = '42501';
  end if;

  insert into public.objects (id, kind, title, owner_id, home_scope_type, home_scope_id)
  values (new_id, p_kind, btrim(p_title), me, p_scope_type, p_scope_id);

  if p_audience <> 'privato' then
    insert into public.grants (object_id, subject_type, subject_id, include_descendants, access)
    values (new_id, p_scope_type::text::public.subject_type, p_scope_id, p_audience = 'discendenti', base);
  end if;
  if p_assignee is not null and p_assignee <> me then
    insert into public.grants (object_id, subject_type, subject_id, access)
    values (new_id, 'person', p_assignee::text, 'modifica');
  end if;
  return new_id;
end $$;

revoke all on function public.create_object(public.object_kind, text, public.scope_type, text, text, uuid) from public;
grant execute on function public.create_object(public.object_kind, text, public.scope_type, text, text, uuid) to authenticated;
