# Backend Supabase — autorizzazione e ingresso nei gruppi (B-20)

Schema, motore di autorizzazione e RPC per ORA! Workspace. Applicano lato database le stesse regole del prototipo (`prototype/src/auth/engine.ts`), che lì sono solo una simulazione.

## Contenuto

| File | Cosa fa |
|---|---|
| `migrations/…_schema.sql` | Tabelle: territorio (`orgs`), `groups` con sottogruppi, `memberships`, `join_rules`, `objects`, `grants`, modelli di accesso. Trigger di integrità per i riferimenti polimorfici e per la profondità massima 2 dei sottogruppi. |
| `migrations/…_authz.sql` | Schema `authz` (da **non** esporre via API): `effective_memberships` (dirette + derivate da regole automatiche, concatenate fino a 3 passi), `effective_right`, `can`, `join_option`, `is_coordinator`. |
| `migrations/…_rls.sql` | RLS su tutte le tabelle, privilegi revocati ad `anon`, scritture limitate. Chi coordina un gruppo può cambiarne solo nome e modalità di ingresso. |
| `migrations/…_rpc.sql` | RPC per il client: `my_memberships`, `my_join_option`, `join_group`, `request_join`, `leave_group`, `decide_join_request`, `create_subgroup`, `apply_access_template` (con `p_dry_run` per l'anteprima). |
| `seed.sql` | **Solo dati sintetici**, uguali al prototipo. Mai in produzione. |
| `migrations/…_link_kind.sql`, `…_links_profiles.sql` | Collegamenti esterni come contenuti (`kind = 'collegamento'`, solo `http(s)`, niente duplicati nello stesso spazio). Tabella `profiles` leggibile solo dal titolare; `profile_of()` restituisce agli altri solo i campi consentiti. Anche i nomi in `people` sono visibili solo a chi condivide uno spazio o lo coordina. |
| `migrations/…_find_helpers.sql` | `find_helpers(competenze, disponibilità, spazio)`: ricerca per competenza solo tra le persone degli spazi che chi chiama coordina, nel rispetto della visibilità dei campi; nessun risultato senza competenze; massimo 50 righe. Da aggiungere prima della produzione: audit e limite di frequenza. |
| `migrations/…_invite_status.sql`, `…_invites.sql` | Inviti ai gruppi: stato `invitato` (non concede nulla), `can_invite()` con i motivi di rifiuto, RPC `invite_to_group`, `withdraw_invite`, `respond_invite`, `my_invites`. Un invito non blocca le regole automatiche. |
| `migrations/…_create_object.sql` | Creazione di contenuti: `authz.min_role_to_create()` e `authz.can_create()` (si crea solo negli spazi di cui si fa parte, con il ruolo minimo per il tipo); la policy `objects_insert` usa la stessa regola; RPC `create_object(tipo, titolo, spazio, pubblico, assegnatario)` in SECURITY INVOKER, con pubblico `spazio` / `discendenti` / `privato` e nessun default «tutta la rete». Date, luogo e scadenza non hanno ancora tabelle: vanno aggiunte con il calendario federato. |
| `migrations/…_access_log.sql` | «Chi ha accesso e perché»: tabella `access_log` scritta **solo da trigger** su concessioni, membership, regole di ingresso, modalità di ingresso, creazione ed eliminazione di contenuti; immutabile (UPDATE, DELETE e TRUNCATE rifiutati anche a chi possiede la tabella); leggibile solo da chi coordina uno degli spazi coinvolti (`authz.coordinates_any`). RPC `explain_access(persona, contenuto)` ed `explain_membership(persona, spazio)`, riservate a chi coordina lo spazio o gestisce il contenuto. Prima della produzione: conservazione e archiviazione del registro da definire con chi è responsabile della protezione dei dati. |
| `migrations/…_my_data.sql` | «I miei dati»: `my_data_export()` restituisce profilo, appartenenze, contenuti creati e proprie azioni sui permessi, con gli accessi personali di altre persone resi anonimi; `request_account_deletion()` / `cancel_account_deletion()` con 30 giorni per ripensarci, bloccata per chi coordina da solo uno spazio; `authz.perform_account_deletion()` **non concessa ai client**, da eseguire con un job pianificato con il ruolo di servizio: passa i contenuti condivisi a chi coordina lo spazio, cancella le bozze private, ritira gli inviti aperti e cancella l'utente. Nel registro l'autore diventa nullo: è l'unica modifica ammessa alla tabella. Il passaggio di proprietà di un contenuto ora entra nel registro. Da completare prima della produzione: il job pianificato, l'avviso via email prima della scadenza e l'informativa definitiva. |
| `migrations/…_direct_messages.sql` | Conversazioni dirette: `authz.can_message(da, a)` restituisce il motivo del rifiuto, con gli stessi codici del prototipo. Si scrive solo a chi si può vedere e secondo la scelta del destinatario (`profiles.messages_from`); a chi ti ha scritto si risponde sempre. Il blocco vale nei due sensi, e chi è bloccato riceve lo stesso rifiuto di chi non è accettato. RPC `send_direct_message` (una sola persona, massimo 20 nuove conversazioni al giorno e 30 messaggi al minuto), `block_person`, `unblock_person` e `report_person`, che allega al massimo 10 messaggi della propria conversazione e blocca se richiesto. RLS: le conversazioni le leggono solo le due persone, senza chi hai bloccato. Le segnalazioni le leggono chi le ha inviate e il gruppo di garanzia (`moderators`), che però non legge le conversazioni. Alla cancellazione dell'account i messaggi restano a chi li ha ricevuti, senza autore. L'esportazione dei dati include i messaggi scritti, senza il destinatario. Da definire prima della produzione: regolamento e composizione del gruppo di garanzia, gestione delle segnalazioni, notifiche push. |
| `checks/` | 140 controlli eseguibili su un Postgres locale (motore, RLS, RPC, collegamenti, profili, ricerca per competenza, inviti, creazione, registro degli accessi, esportazione e cancellazione, conversazioni dirette). |

## Regole garantite dal database

- **Default deny.** Senza concessione non si vede nulla; `anon` non legge alcuna tabella.
- **Nessuna eredità dall'alto.** I discendenti contano solo se la concessione o la regola lo dichiara (`include_descendants`). Una regola automatica non rende mai coordinatori.
- **Revoca dinamica.** Le membership derivate sono calcolate a ogni richiesta, senza copie. Se cade la membership d'origine, cade anche quella derivata. Una sospensione diretta prevale su qualsiasi regola, e non si cancella con `leave_group`.
- **Le regole le decide il gruppo che riceve.** Solo chi lo coordina può inserirle o eliminarle (policy RLS).
- **Nessuna scrittura diretta di membership.** Si entra solo tramite le RPC, che ricontrollano `join_option` con `auth.uid()` e non si fidano di parametri del client.
- **Modelli di accesso.** Applicarli richiede di coordinare lo spazio proprietario e di avere il diritto di gestione su ogni risorsa. Un diritto esistente non viene mai abbassato.

## Eseguire i controlli in locale (senza Supabase)

```bash
PGHOST=/percorso/socket PGPORT=5432 PGUSER=postgres ./supabase/checks/run-local.sh
```

Lo script crea un database temporaneo e applica in ordine:
1. lo stub `checks/00_local_auth_stub.sql`, che fornisce ruoli `anon`/`authenticated`, `auth.users` e `auth.uid()` (solo per test, mai su Supabase);
2. le migrazioni;
3. il seed;
4. i controlli.

Alla fine il database viene eliminato. Verificato su PostgreSQL 16.

## Applicare a un progetto Supabase (dopo approvazione)

1. `supabase link --project-ref <progetto>`
2. `supabase db push`: applica solo le migrazioni, non il seed.
3. In *Settings › API › Exposed schemas* lasciare solo `public`: lo schema `authz` resta interno.
4. In locale, `supabase db reset` applica migrazioni **e** `seed.sql`.

## Limiti noti e passi successivi

- **Prestazioni.** `effective_right` calcola le membership effettive per ogni riga. Con volumi reali servono:
  - una funzione `my_scopes()` valutata una sola volta per richiesta (InitPlan);
  - indici già presenti su `grants(subject_type, subject_id)` e `join_rules(from_type, from_id)`;
  - prove di carico prima del rilascio.
- **Altri contesti.** Chat, ricerca, calendario, allegati (Storage), notifiche e analytics devono usare le stesse funzioni (B-03 e B-04): qui sono coperti solo contenuti e concessioni.
- **Seed su Supabase.** Il seed inserisce solo `id` in `auth.users`: verificarlo con `supabase db reset` sulla versione locale della CLI.
- **Inviti e notifiche** per gli ingressi automatici: B-21.
