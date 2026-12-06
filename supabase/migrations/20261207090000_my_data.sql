-- I miei dati (B-29): copia dei dati personali, cancellazione con periodo di ripensamento, anonimizzazione.
--  - public.my_data_export(): i dati DELLA persona (profilo, appartenenze, contenuti creati, azioni sui permessi),
--    senza i dati di altre persone (art. 15, par. 4 GDPR): un accesso personale altrui diventa «un'altra persona».
--  - public.request_account_deletion() / cancel_account_deletion(): 30 giorni per ripensarci.
--    Chi coordina uno spazio da solo deve prima passare il coordinamento.
--  - authz.perform_account_deletion(): eseguita da un job pianificato con il ruolo di servizio, MAI dal client.
--    I contenuti condivisi passano a chi coordina lo spazio, le bozze private si cancellano,
--    il registro resta con l'autore anonimo.

create table public.deletion_requests (
  person_id uuid primary key references public.people (id) on delete cascade,
  requested_at timestamptz not null default now(),
  scheduled_for timestamptz not null default now() + interval '30 days'
);
alter table public.deletion_requests enable row level security;
revoke all on public.deletion_requests from anon, authenticated;
grant select on public.deletion_requests to authenticated;
create policy deletion_requests_own on public.deletion_requests for select to authenticated
  using (person_id = (select auth.uid()));

-- Unica eccezione all'immutabilità del registro: togliere l'autore (actor → null) quando l'account è cancellato.
-- Nient'altro può cambiare nella riga.
create or replace function authz.access_log_immutable() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and old.actor is not null and new.actor is null
     and (to_jsonb(new) - 'actor') = (to_jsonb(old) - 'actor') then
    return new;
  end if;
  raise exception 'Il registro degli accessi non si modifica né si cancella' using errcode = '42501';
end $$;

-- Il passaggio di proprietà di un contenuto è una modifica ai permessi: va nel registro.
create trigger objects_owner_log after update of owner_id on public.objects
  for each row when (old.owner_id is distinct from new.owner_id) execute function authz.log_access_change();

/** Spazi che la persona coordina da sola: bloccano la cancellazione finché non c'è un'altra persona che coordina. */
create function authz.sole_coordinator_scopes(p_person uuid) returns text[]
language sql stable security definer set search_path = '' as $$
  select coalesce(array_agg(m.scope_id order by m.scope_id), '{}')
  from public.memberships m
  where m.person_id = p_person and m.status = 'attiva' and m.role >= 'coordinatore'
    and not exists (
      select 1 from public.memberships o
      where o.scope_type = m.scope_type and o.scope_id = m.scope_id and o.person_id <> p_person
        and o.status = 'attiva' and o.role >= 'coordinatore');
$$;

create function public.my_data_export() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'Accesso richiesto' using errcode = '42501'; end if;
  return jsonb_build_object(
    'generato_il', now(),
    'nota', 'Contiene i tuoi dati. I nomi delle altre persone sono omessi.',
    'profilo', (select to_jsonb(p) - 'id' from public.people p where p.id = me)
               || coalesce((select to_jsonb(f) - 'person_id' from public.profiles f where f.person_id = me), '{}'::jsonb),
    'appartenenze', coalesce((
      select jsonb_agg(jsonb_build_object('spazio', m.scope_id, 'tipo', m.scope_type, 'ruolo', m.role, 'stato', m.status,
                                          'dal', m.created_at, 'invito_ricevuto_il', m.invited_at, 'messaggio_invito', m.invite_note)
                       order by m.created_at)
      from public.memberships m where m.person_id = me), '[]'),
    'contenuti_creati', coalesce((
      select jsonb_agg(jsonb_build_object('id', o.id, 'tipo', o.kind, 'titolo', o.title, 'spazio', o.home_scope_id, 'indirizzo', o.url,
        'condiviso_con', coalesce((
          select jsonb_agg(jsonb_build_object(
            'destinatario', case when g.subject_type = 'person' and g.subject_id <> me::text then 'un''altra persona' else g.subject_id end,
            'tipo', g.subject_type, 'livelli_sotto', g.include_descendants, 'diritto', g.access))
          from public.grants g where g.object_id = o.id), '[]')) order by o.id)
      from public.objects o where o.owner_id = me), '[]'),
    -- Solo cosa hai fatto e quando: i dettagli prima/dopo possono contenere dati di altre persone.
    'azioni_sui_permessi', coalesce((
      select jsonb_agg(jsonb_build_object('il', l.at, 'azione', l.action, 'contenuto', l.object_id) order by l.at)
      from public.access_log l where l.actor = me), '[]'),
    'cancellazione', (select jsonb_build_object('richiesta_il', d.requested_at, 'programmata_per', d.scheduled_for)
                      from public.deletion_requests d where d.person_id = me)
  );
end $$;

create function public.request_account_deletion() returns timestamptz
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  blockers text[] := authz.sole_coordinator_scopes(me);
  at timestamptz;
begin
  if me is null then raise exception 'Accesso richiesto' using errcode = '42501'; end if;
  if cardinality(blockers) > 0 then
    raise exception 'Prima passa il coordinamento di: %', array_to_string(blockers, ', ') using errcode = 'P0001';
  end if;
  insert into public.deletion_requests (person_id) values (me)
  on conflict (person_id) do nothing;
  select scheduled_for into at from public.deletion_requests where person_id = me;
  return at;
end $$;

create function public.cancel_account_deletion() returns void
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.deletion_requests where person_id = auth.uid();
  if not found then raise exception 'Nessuna cancellazione in sospeso' using errcode = 'P0002'; end if;
end $$;

/**
 * Esegue una cancellazione scaduta. Solo per il job pianificato (ruolo di servizio): non è concessa ai client.
 * Ordine: controlli → contenuti (passaggio o cancellazione) → accessi personali → account.
 * La cancellazione di auth.users elimina a cascata persona, profilo, appartenenze e richiesta;
 * nel registro l'autore diventa null (unica modifica ammessa).
 */
create function authz.perform_account_deletion(p_person uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  req public.deletion_requests;
  o record;
  heir uuid;
  moved int := 0;
  removed int := 0;
begin
  select * into req from public.deletion_requests where person_id = p_person;
  if req.person_id is null or req.scheduled_for > now() then
    raise exception 'Nessuna cancellazione scaduta per questa persona' using errcode = 'P0002';
  end if;
  if cardinality(authz.sole_coordinator_scopes(p_person)) > 0 then
    raise exception 'Coordina ancora da sola uno spazio: cancellazione sospesa' using errcode = 'P0001';
  end if;

  for o in select * from public.objects where owner_id = p_person loop
    if not exists (select 1 from public.grants g where g.object_id = o.id
                   and not (g.subject_type = 'person' and g.subject_id = p_person::text)) then
      delete from public.objects where id = o.id;          -- bozza privata
      removed := removed + 1;
    else
      select m.person_id into heir from public.memberships m
      where m.scope_type = o.home_scope_type and m.scope_id = o.home_scope_id and m.person_id <> p_person
        and m.status = 'attiva' and m.role >= 'coordinatore'
      order by m.created_at limit 1;
      if heir is null then
        raise exception 'Nessuno coordina lo spazio di «%»: serve una decisione', o.title using errcode = 'P0001';
      end if;
      update public.objects set owner_id = heir where id = o.id;
      moved := moved + 1;
    end if;
  end loop;

  delete from public.grants where subject_type = 'person' and subject_id = p_person::text;
  -- Un invito ha bisogno di chi l'ha mandato: quelli ancora aperti si ritirano.
  delete from public.memberships where invited_by = p_person and status = 'invitato';
  delete from auth.users where id = p_person;
  return jsonb_build_object('contenuti_passati', moved, 'bozze_cancellate', removed);
end $$;

revoke all on function authz.sole_coordinator_scopes(uuid), authz.perform_account_deletion(uuid) from public;
grant execute on function authz.sole_coordinator_scopes(uuid) to authenticated;
revoke all on function public.my_data_export(), public.request_account_deletion(), public.cancel_account_deletion() from public;
grant execute on function public.my_data_export(), public.request_account_deletion(), public.cancel_account_deletion() to authenticated;
