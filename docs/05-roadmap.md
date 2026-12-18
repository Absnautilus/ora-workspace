# 5 · Roadmap

Ordinata per impatto sulla fatica degli utenti, rischio e sforzo. Ogni passo ha criteri di accettazione verificabili. **I passi segnati 🔒 richiedono approvazione esplicita prima di iniziare.**

## Fase 0 — Decisioni (questa settimana)

| # | Decisione | Perché adesso |
|---|---|---|
| D1 | ✅ **Approvata il 18/12/2026:** architettura dell'informazione Oggi · Messaggi · Agenda · Spazi, con spazio e oggetto unici | Tutto il resto ne dipende |
| D2 | 🔒 Istanza Supabase dedicata in UE prima di qualsiasi dato reale | Rischio legale e reputazionale più alto del progetto |
| D3 | Unire o no questo branch in `main` e pubblicare l'anteprima in un ambiente di staging protetto | Serve per i test con utenti |
| D4 | ✅ **Approvata il 18/12/2026:** superfici in vetro come stile predefinito (solo barre, dock mobile, finestre e conferme), con ritorno al pieno per "riduci trasparenza", alto contrasto e browser senza `backdrop-filter` | Da verificare sulle prestazioni dei telefoni di fascia bassa nei test su dispositivi reali |

## Fase 1 — Validare con le persone (2–3 settimane) · impatto alto · rischio basso · sforzo basso

1. **Test con utenti** sui due prototipi con il protocollo in [04-validazione](04-validazione.md#indicatori-per-il-confronto-con-utenti-reali).
   *Accettazione:* almeno 15 sessioni, risultati per indicatore, elenco di problemi ordinato per gravità.
2. **Verifiche manuali di accessibilità** (tabella in 04).
   *Accettazione:* rapporto per criterio WCAG 2.2 AA con esito e evidenza; zero problemi bloccanti aperti.
3. **Revisione dei testi** con 2–3 iscritti non esperti (soprattutto i livelli di accesso).
   *Accettazione:* ogni livello spiegato correttamente a parole da 4 persone su 5.

## Fase 2 — Fondamenta (4–6 settimane) · impatto alto · rischio medio

4. 🔒 **Schema e policy** di `supabase/proposal/` nell'istanza dedicata, con migrazioni versionate.
   *Accettazione:* `test_rls.sql` esteso a ogni tabella e eseguito nel CI a ogni modifica; nessuna tabella senza RLS (controllo automatico).
5. **Autenticazione**: magic link + passkey; MFA obbligatoria per ruoli con poteri; inviti emessi dagli amministratori.
   *Accettazione:* nessuna registrazione libera; revoca di sessione al cambio di ruolo testata.
6. **Sostituire l'API simulata** con Supabase in `data/api.ts`, mantenendo le stesse firme.
   *Accettazione:* i test end-to-end passano invariati su dati di staging sintetici.
7. **Paginazione e ricerca nel database** (`ora.search`).
   *Accettazione:* Oggi < 1 s con 1.000 oggetti visibili su telefono di fascia media.

## Fase 3 — Completare il prodotto (6–8 settimane) · impatto alto

8. Allegati su Storage privato con versioni e URL firmati. *Accettazione:* nessun URL pubblico; test di accesso incrociato sugli allegati.
9. Notifiche push e email senza contenuto, rispettando i tre livelli e il riepilogo giornaliero. *Accettazione:* nessuna notifica duplicata per lo stesso evento; misura settimanale delle notifiche per persona.
10. Modifica di contenuti e destinatari, con registro delle modifiche alle concessioni. *Accettazione:* ogni modifica di visibilità compare nel registro.
11. Abbonamento iCal personale con token revocabile. *Accettazione:* revocare il token interrompe il feed entro 1 minuto.
12. Gestione della struttura per amministratori (creare spazi, spostarli con `ora.move_space`, inviti in blocco). *Accettazione:* operazioni registrate; nessuno spostamento allarga l'accesso senza conferma.
13. Analitiche aggregate definitive con soglia minima. *Accettazione:* revisione privacy prima del rilascio.

## Fase 4 — Rilascio (🔒)

14. 🔒 DPIA, registro dei trattamenti, informativa, procedura per richieste di accesso e cancellazione.
15. 🔒 Test di sicurezza indipendente (autorizzazioni, sessioni, upload).
16. 🔒 Pubblicazione su `ora.potistudio.com` con CSP, `noindex`, monitoraggio errori senza dati personali.

## Rimandato di proposito

- Modalità offline con dati in cache (rischio sui dispositivi persi).
- Chat in tempo reale con presenza e «sta scrivendo».
- Tema scuro (utile, non prioritario; i token lo permettono).
- App native: la PWA installabile basta finché i test non dicono il contrario.

## Backlog tecnico della variante

- ✅ Alto contrasto di Windows (`forced-colors`): pagina corrente, scelte e focus resi con contorni di sistema.
- ✅ Lint con ESLint, `jsx-a11y` (regole strict) e `react-hooks`; test unitari Vitest per `auth.ts` e `selectors.ts`.
- ✅ Pagine caricate su richiesta: pacchetto iniziale da 126 a 115 KB gzip (il resto è React, Router e Query).
- Selettore di data accessibile per gli eventi (oggi input nativi, da verificare con i lettori di schermo).
- Integrazione continua: `lint`, `typecheck`, `test`, `test:e2e` e `test_rls.sql` a ogni push.
