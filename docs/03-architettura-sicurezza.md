# 3 · Architettura, sicurezza e privacy

## Valutazione dello stack preferito

| Scelta | Giudizio | Note |
|---|---|---|
| React + TypeScript + Vite | **Confermata** | Usata nel prototipo. Nessun bisogno di rendering lato server: l'app è tutta dietro login. |
| Tailwind CSS | **Confermata**, con token | v4 con `@theme`: i token del design system sono la fonte unica; nessuna libreria di componenti. |
| Componenti accessibili | **Fatti in casa, pochi** | `<dialog>` nativo, radio e select nativi, una sola combobox scritta seguendo ARIA 1.2. Valutare Radix/React Aria solo se servono menu complessi o date picker: aggiungono peso e manutenzione. |
| TanStack Query | **Confermata** | Isola i componenti dal backend: oggi parla con un'API simulata, domani con Supabase, senza toccare le schermate. |
| React Router | **Confermata** (v7, modalità libreria) | |
| Supabase + PostgreSQL | **Confermata come tecnologia, NON come istanza condivisa** | Vedi sotto. |
| Vercel | **Confermata** per il frontend | Niente funzioni serverless con dati: la logica di permesso sta nel database. |
| PWA | **Solo guscio installabile, senza dati offline** | Manifest presente; service worker rinviato. Mettere in cache chat e documenti di un partito su telefoni che si perdono è un rischio, non una comodità. Valutare offline cifrato solo con una richiesta concreta. |

Dipendenze di produzione della variante: `react`, `react-dom`, `react-router`, `@tanstack/react-query`, un carattere tipografico. Bundle: ~126 KB gzip.

## Il rischio principale: l'istanza Supabase condivisa

Uno schema dedicato (`ora`) isola le **tabelle**, ma in un progetto Supabase sono **condivisi a livello di istanza**:

- `auth.users`: le stesse identità, le stesse regole di registrazione, password, MFA, provider e template email per tutti i prodotti. Un utente di un altro prodotto è già un «authenticated» per Postgres.
- `storage.objects`: le policy degli allegati sono globali; ogni policy aggiunta per ORA! è valutata anche per gli altri prodotti.
- estensioni, ruoli `anon`/`authenticated`, chiavi API, log e backup: chi amministra un prodotto può leggere i dati degli altri.

Per un'organizzazione politica i dati rivelano **opinioni politiche** (art. 9 GDPR, categorie particolari): l'appartenenza stessa è un dato sensibile. Raccomandazione:

1. **Prototipazione con dati sintetici:** l'istanza condivisa è accettabile solo se ORA! non tocca `auth`, `storage` né le configurazioni globali. La proposta SQL rispetta questo vincolo (nessuna estensione, policy di storage commentate).
2. **Prima di qualunque dato reale:** progetto Supabase **dedicato**, regione UE, DPA firmato, MFA obbligatoria per ruoli con poteri, backup cifrati, valutazione d'impatto (DPIA) e registro dei trattamenti. In alternativa, Supabase self-hosted in UE.
3. Nessuna analitica di terze parti nel frontend.

Non ho eseguito alcuna operazione sull'istanza Supabase condivisa né su Vercel.

## Modello di autorizzazione

Implementato due volte, con la stessa logica: nel database (fonte di verità) e nell'API simulata della demo (solo per mostrare l'esperienza).

- **Default deny.** Nessuna concessione, nessun accesso. Un contenuto non visibile risulta «non trovato», senza rivelare che esiste.
- **Concessioni additive per oggetto** (`item_grants`): verso uno spazio o una persona, con livello `vede < commenta < modifica < gestisce` e, per gli spazi, `include_descendants` esplicito.
- **Nessuna eredità dall'alto.** Essere coordinatore o amministratore di una struttura superiore **non** dà accesso ai contenuti delle strutture sottostanti. L'amministratore gestisce persone e ruoli, non legge i contenuti. Verificato nei test.
- **Un'unica funzione** `ora.item_access(item, user)` usata da tutte le policy: contenuti, concessioni, messaggi, allegati, ricerca. Notifiche e analitiche partono dalle stesse tabelle, quindi non possono superare quel limite.
- **Revoca immediata:** togliere una membership toglie subito l'accesso a ciò che passava per quello spazio. Verificato.
- **Registro append-only** scritto da trigger su membership e concessioni; leggibile solo dagli amministratori dello spazio; nessuno può cancellarlo o modificarlo.
- **Ricerca** in `security invoker`: gira con i permessi di chi cerca.
- **Statistiche** solo aggregate, con soglia minima di 5 persone, solo per coordinatori e amministratori.
- **Minimizzazione:** profilo con il solo nome visualizzato; si vedono solo le persone con cui si condivide almeno uno spazio, più i referenti.

File: [`supabase/proposal/0001_schema.sql`](../supabase/proposal/0001_schema.sql) (**non applicato**), [`supabase/proposal/test_rls.sql`](../supabase/proposal/test_rls.sql).

### Verifica

`test_rls.sql` crea in un PostgreSQL 16 locale i ruoli e la funzione `auth.uid()` come in Supabase, applica lo schema, inserisce dati sintetici e prova 21 casi di accesso incrociato tra persone, territori, regioni e gruppi: tutti superati. Esempi: l'iscritta di un circolo vede l'avviso regionale condiviso con i discendenti ma non il bilancio riservato né i contenuti di un'altra regione; non può commentare ciò che può solo vedere, né pubblicare in un gruppo di cui non fa parte, né a nome di altri; l'amministratore regionale non vede il bilancio; dopo la revoca l'accesso sparisce; l'anonimo non legge nulla.

Non verificato: comportamento sotto carico, policy di Storage, Realtime (i canali Realtime vanno filtrati con le stesse policy prima di essere usati).

## Altre misure di sicurezza previste

- **MFA** (TOTP o passkey) obbligatoria per collaboratori con permessi di modifica, coordinatori e amministratori.
- **Notifiche push senza contenuto** («Nuovo messaggio da Sara»), per non esporre testo sulla schermata di blocco.
- **Allegati** in bucket privato, URL firmati di breve durata, nomi file non indicizzati pubblicamente.
- **Sessioni** con scadenza breve e revoca dei token al cambio di ruolo.
- **CSP** restrittiva su Vercel, nessuno script esterno, `noindex`.
- **Test di autorizzazione nel CI**: `test_rls.sql` va eseguito a ogni modifica dello schema.

## Struttura del codice della variante

```
app/src
  data/       types.ts (dominio) · auth.ts (permessi) · api.ts (API simulata) · selectors.ts (viste) · queries.ts (hook)
  state/      demo.tsx (profilo, rete lenta, errori: solo demo)
  ui/         componenti del design system
  layout/     Shell (navigazione mobile/desktop, scorciatoie), finestre della demo
  features/   today · messages · agenda · spaces · item · create · search · settings · onboarding
  tests/      run.mjs (percorsi, permessi, axe, reflow, target)
```

Per passare a Supabase si sostituisce `data/api.ts` (stesse firme) e si eliminano `state/demo.tsx` e `auth.ts` lato client, che oggi servono solo a simulare il server.
