-- ORA! Workspace — Row Level Security (B-20)
-- Default deny: RLS attiva ovunque; anon non vede nulla; le scritture sensibili passano solo dalle RPC.

-- Le policy chiamano le funzioni authz con i privilegi di chi interroga: servono USAGE ed EXECUTE.
grant usage on schema authz to authenticated;
grant execute on function
  authz.can(uuid, text, public.access_right),
  authz.can_manage_object(uuid, text),
  authz.is_coordinator(uuid, public.scope_type, text),
  authz.is_member(uuid, public.scope_type, text)
to authenticated;

alter table public.orgs enable row level security;
alter table public.people enable row level security;
alter table public.groups enable row level security;
alter table public.memberships enable row level security;
alter table public.join_rules enable row level security;
alter table public.objects enable row level security;
alter table public.grants enable row level security;
alter table public.access_templates enable row level security;
alter table public.access_template_items enable row level security;

-- Supabase concede di default tutti i privilegi ad anon e authenticated: li togliamo e li ridiamo con precisione.
revoke all on all tables in schema public from anon, authenticated;

grant select on public.orgs, public.groups, public.join_rules, public.people to authenticated;
grant select on public.memberships, public.access_templates, public.access_template_items to authenticated;
grant select, insert, update, delete on public.objects, public.grants to authenticated;
grant insert, delete on public.join_rules to authenticated;
-- Chi coordina un gruppo può cambiarne solo nome e modalità di ingresso, non ospitante né genitore.
grant update (name, join_mode) on public.groups to authenticated;

-- Directory interna: chi è autenticato vede quali spazi esistono e come si entra (trasparenza delle regole).
create policy orgs_read on public.orgs for select to authenticated using (true);
create policy groups_read on public.groups for select to authenticated using (true);
create policy rules_read on public.join_rules for select to authenticated using (true);
create policy people_read on public.people for select to authenticated using (true);

create policy groups_update_by_coordinator on public.groups for update to authenticated
  using (authz.is_coordinator((select auth.uid()), 'group', id))
  with check (authz.is_coordinator((select auth.uid()), 'group', id));

-- Regole: solo chi coordina il gruppo che riceve. Nessuno spazio superiore può imporle.
create policy rules_insert_by_coordinator on public.join_rules for insert to authenticated
  with check (authz.is_coordinator((select auth.uid()), 'group', group_id) and created_by = (select auth.uid()));
create policy rules_delete_by_coordinator on public.join_rules for delete to authenticated
  using (authz.is_coordinator((select auth.uid()), 'group', group_id));

-- Membership: le proprie, oppure quelle degli spazi che si coordinano. Scritture solo via RPC.
create policy memberships_read on public.memberships for select to authenticated
  using (person_id = (select auth.uid()) or authz.is_coordinator((select auth.uid()), scope_type, scope_id));

-- Contenuti: visibili e modificabili secondo il motore.
create policy objects_read on public.objects for select to authenticated
  using (authz.can((select auth.uid()), id, 'lettura'));
create policy objects_insert on public.objects for insert to authenticated
  with check (owner_id = (select auth.uid()) and authz.is_member((select auth.uid()), home_scope_type, home_scope_id));
create policy objects_update on public.objects for update to authenticated
  using (authz.can((select auth.uid()), id, 'modifica'))
  with check (authz.can((select auth.uid()), id, 'modifica'));
create policy objects_delete on public.objects for delete to authenticated
  using (owner_id = (select auth.uid()));

-- Concessioni: si vedono se si vede il contenuto; si cambiano solo con il diritto di gestione.
create policy grants_read on public.grants for select to authenticated
  using (authz.can((select auth.uid()), object_id, 'lettura'));
create policy grants_write on public.grants for insert to authenticated
  with check (authz.can_manage_object((select auth.uid()), object_id));
create policy grants_update on public.grants for update to authenticated
  using (authz.can_manage_object((select auth.uid()), object_id))
  with check (authz.can_manage_object((select auth.uid()), object_id));
create policy grants_delete on public.grants for delete to authenticated
  using (authz.can_manage_object((select auth.uid()), object_id));

-- Modelli di accesso: li vede chi coordina lo spazio proprietario.
create policy templates_read on public.access_templates for select to authenticated
  using (authz.is_coordinator((select auth.uid()), owner_scope_type, owner_scope_id));
create policy template_items_read on public.access_template_items for select to authenticated
  using (exists (select 1 from public.access_templates t
                 where t.id = template_id and authz.is_coordinator((select auth.uid()), t.owner_scope_type, t.owner_scope_id)));
