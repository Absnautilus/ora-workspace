-- Conversazioni dirette (B-30): stesse regole del prototipo (prototype/src/data/directMessages.ts).
--  - Si scrive solo a chi si può vedere (authz.can_see_profile).
--  - Ognuno sceglie chi può iniziare una conversazione (profiles.messages_from); a chi ti ha scritto rispondi sempre.
--  - Il blocco vale nei due sensi; chi è bloccato riceve lo stesso rifiuto di chi non è accettato.
--  - Due persone per conversazione, nessun invio multiplo, limite di nuove conversazioni al giorno:
--    nessun messaggio a liste costruite con la ricerca per competenza.
--  - Le segnalazioni copiano solo i messaggi che chi segnala sceglie di allegare; le legge solo il gruppo di garanzia.
-- Nessuna scrittura diretta: tutto passa dalle RPC, che usano auth.uid().

alter table public.profiles add column messages_from public.profile_audience not null default 'spazi';

create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  -- Le due persone in ordine fisso, così la coppia è unica. Alla cancellazione dell'account diventa null:
  -- l'altra persona conserva i messaggi, firmati da «Persona che ha lasciato ORA!».
  person_a uuid references public.people (id) on delete set null,
  person_b uuid references public.people (id) on delete set null,
  started_by uuid references public.people (id) on delete set null,
  created_at timestamptz not null default now(),
  constraint conversations_order check (person_a < person_b)
);
create unique index conversations_pair on public.conversations (person_a, person_b);
create index conversations_started on public.conversations (started_by, created_at);

create table public.direct_messages (
  id bigint generated always as identity primary key,
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  author uuid references public.people (id) on delete set null,
  body text not null check (char_length(btrim(body)) between 1 and 2000),
  created_at timestamptz not null default now()
);
create index direct_messages_conv on public.direct_messages (conversation_id, created_at);
create index direct_messages_author on public.direct_messages (author, created_at);

create table public.blocks (
  blocker uuid not null references public.people (id) on delete cascade,
  blocked uuid not null references public.people (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker, blocked),
  check (blocker <> blocked)
);

create type public.report_reason as enum ('molestie', 'spam', 'inappropriato', 'altro');
create table public.reports (
  id bigint generated always as identity primary key,
  reporter uuid references public.people (id) on delete set null,
  reported uuid references public.people (id) on delete set null,
  conversation_id uuid references public.conversations (id) on delete set null,
  reason public.report_reason not null,
  note text check (note is null or char_length(note) <= 500),
  -- Copia dei messaggi allegati, scelti da chi segnala: resta anche se la conversazione cambia.
  excerpt jsonb not null default '[]' check (jsonb_typeof(excerpt) = 'array' and jsonb_array_length(excerpt) <= 10),
  status text not null default 'aperta' check (status in ('aperta', 'in_esame', 'chiusa')),
  created_at timestamptz not null default now()
);

-- Chi legge le segnalazioni: il gruppo di garanzia, nominato fuori dall'app. Nessun ruolo territoriale dà questo accesso.
create table public.moderators (person_id uuid primary key references public.people (id) on delete cascade);

/** Se una persona può scrivere a un'altra: null se sì, altrimenti il motivo (stessi codici del prototipo). */
create function authz.can_message(p_from uuid, p_to uuid) returns text
language sql stable security definer set search_path = '' as $$
  select case
    when p_from is null or p_to is null or p_from = p_to then 'se_stesso'
    when exists (select 1 from public.blocks where blocker = p_from and blocked = p_to) then 'hai_bloccato'
    when exists (select 1 from public.blocks where blocker = p_to and blocked = p_from) then 'non_disponibile'
    when not authz.can_see_profile(p_from, p_to) then 'non_visibile'
    when exists (select 1 from public.direct_messages m join public.conversations c on c.id = m.conversation_id
                 where m.author = p_to and c.person_a = least(p_from, p_to) and c.person_b = greatest(p_from, p_to)) then null
    when not authz.profile_field_visible(p_from, p_to,
           coalesce((select messages_from from public.profiles where person_id = p_to), 'spazi')) then 'non_accetta'
    else null
  end;
$$;

create function authz.is_moderator(p_person uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.moderators where person_id = p_person);
$$;

/** Invia un messaggio a UNA persona; crea la conversazione se serve. Restituisce l'id della conversazione. */
create function public.send_direct_message(p_to uuid, p_body text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  why text := authz.can_message(me, p_to);
  conv uuid;
begin
  if me is null then raise exception 'Accesso richiesto' using errcode = '42501'; end if;
  -- Stesso testo per «bloccato» e «non accetta»: il blocco non si rivela.
  if why is not null then
    raise exception '%', case why when 'non_disponibile' then 'Non è possibile scrivere a questa persona'
                                  when 'non_accetta' then 'Non è possibile scrivere a questa persona'
                                  when 'hai_bloccato' then 'Hai bloccato questa persona'
                                  else 'Puoi scrivere solo a chi condivide uno spazio con te' end
      using errcode = '42501';
  end if;
  if char_length(btrim(coalesce(p_body, ''))) not between 1 and 2000 then
    raise exception 'Il messaggio deve avere da 1 a 2000 caratteri' using errcode = '22023';
  end if;
  select id into conv from public.conversations where person_a = least(me, p_to) and person_b = greatest(me, p_to);
  if conv is null then
    if (select count(*) from public.conversations where started_by = me and created_at > now() - interval '1 day') >= 20 then
      raise exception 'Hai iniziato troppe conversazioni oggi: riprova domani' using errcode = 'P0001';
    end if;
    insert into public.conversations (person_a, person_b, started_by) values (least(me, p_to), greatest(me, p_to), me)
    returning id into conv;
  end if;
  if (select count(*) from public.direct_messages where author = me and created_at > now() - interval '1 minute') >= 30 then
    raise exception 'Stai scrivendo troppo in fretta: aspetta un minuto' using errcode = 'P0001';
  end if;
  insert into public.direct_messages (conversation_id, author, body) values (conv, me, btrim(p_body));
  return conv;
end $$;

create function public.block_person(p_person uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or p_person = auth.uid() then raise exception 'Blocco non valido' using errcode = '22023'; end if;
  insert into public.blocks (blocker, blocked) values (auth.uid(), p_person) on conflict do nothing;
end $$;

create function public.unblock_person(p_person uuid) returns void
language sql security definer set search_path = '' as $$
  delete from public.blocks where blocker = auth.uid() and blocked = p_person;
$$;

/** Segnala una persona. Si allegano solo messaggi di una conversazione di cui si fa parte (al massimo 10). */
create function public.report_person(p_person uuid, p_reason public.report_reason, p_note text default null,
                                     p_attach int default 0, p_block boolean default true) returns bigint
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  conv uuid;
  ex jsonb := '[]';
  rid bigint;
begin
  if me is null or p_person = me then raise exception 'Segnalazione non valida' using errcode = '22023'; end if;
  if not authz.can_see_profile(me, p_person)
     and not exists (select 1 from public.conversations where person_a = least(me, p_person) and person_b = greatest(me, p_person)) then
    raise exception 'Puoi segnalare solo chi puoi vedere o ti ha scritto' using errcode = '42501';
  end if;
  select id into conv from public.conversations where person_a = least(me, p_person) and person_b = greatest(me, p_person);
  if conv is not null and p_attach > 0 then
    select coalesce(jsonb_agg(jsonb_build_object('autore', case when x.author = me then 'chi segnala' else 'persona segnalata' end,
                                                 'testo', x.body, 'il', x.created_at) order by x.created_at), '[]')
    into ex
    from (select * from public.direct_messages where conversation_id = conv order by created_at desc limit least(p_attach, 10)) x;
  end if;
  insert into public.reports (reporter, reported, conversation_id, reason, note, excerpt)
  values (me, p_person, conv, p_reason, nullif(btrim(coalesce(p_note, '')), ''), ex) returning id into rid;
  if p_block then insert into public.blocks (blocker, blocked) values (me, p_person) on conflict do nothing; end if;
  return rid;
end $$;

-- ———————————————————————— RLS ————————————————————————
alter table public.conversations enable row level security;
alter table public.direct_messages enable row level security;
alter table public.blocks enable row level security;
alter table public.reports enable row level security;
alter table public.moderators enable row level security;
revoke all on public.conversations, public.direct_messages, public.blocks, public.reports, public.moderators from anon, authenticated;
grant select on public.conversations, public.direct_messages, public.blocks, public.reports to authenticated;

-- Solo le due persone. Chi hai bloccato non compare: né la conversazione né i suoi messaggi.
create policy conversations_own on public.conversations for select to authenticated
  using ((select auth.uid()) in (person_a, person_b)
         and not exists (select 1 from public.blocks b where b.blocker = (select auth.uid())
                         and b.blocked = case when person_a = (select auth.uid()) then person_b else person_a end));
create policy direct_messages_own on public.direct_messages for select to authenticated
  using (exists (select 1 from public.conversations c where c.id = conversation_id and (select auth.uid()) in (c.person_a, c.person_b))
         and not exists (select 1 from public.blocks b where b.blocker = (select auth.uid()) and b.blocked = author));
create policy blocks_own on public.blocks for select to authenticated using (blocker = (select auth.uid()));
-- Chi segnala vede le proprie segnalazioni; il gruppo di garanzia le vede tutte. Chi è segnalato no.
create policy reports_read on public.reports for select to authenticated
  using (reporter = (select auth.uid()) or authz.is_moderator((select auth.uid())));

-- ———————————————————————— I miei dati ————————————————————————
-- La copia include i messaggi diretti scritti, senza il nome di chi li ha ricevuti, e il numero di persone bloccate.
alter function public.my_data_export() rename to my_data_export_base;
revoke all on function public.my_data_export_base() from public, authenticated;
create function public.my_data_export() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'Accesso richiesto' using errcode = '42501'; end if;
  return public.my_data_export_base() || jsonb_build_object(
    'messaggi_diretti_scritti', coalesce((
      select jsonb_agg(jsonb_build_object('conversazione', 'Conversazione ' || r.n, 'testo', m.body, 'il', m.created_at) order by m.created_at)
      from public.direct_messages m
      join (select c.id, dense_rank() over (order by c.created_at, c.id) as n
            from public.conversations c where me in (c.person_a, c.person_b)) r on r.id = m.conversation_id
      where m.author = me), '[]'),
    'persone_bloccate', (select count(*) from public.blocks where blocker = me),
    'chi_puo_scriverti', (select messages_from from public.profiles where person_id = me));
end $$;

revoke all on function authz.can_message(uuid, uuid), authz.is_moderator(uuid) from public;
grant execute on function authz.can_message(uuid, uuid), authz.is_moderator(uuid) to authenticated;
revoke all on function public.send_direct_message(uuid, text), public.block_person(uuid), public.unblock_person(uuid),
  public.report_person(uuid, public.report_reason, text, int, boolean), public.my_data_export() from public;
grant execute on function public.send_direct_message(uuid, text), public.block_person(uuid), public.unblock_person(uuid),
  public.report_person(uuid, public.report_reason, text, int, boolean), public.my_data_export() to authenticated;
