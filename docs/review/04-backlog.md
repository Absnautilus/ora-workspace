# 4. Backlog prioritizzato

Scale: **Impatto** sulla frizione (A/M/B), **Rischio** se non fatto (A/M/B), **Sforzo** (S/M/L). L'ordine segue impatto e rischio alti a sforzo minore. Le prime voci sono prerequisiti di sicurezza: senza di loro nessuna UX è utilizzabile in produzione.

| ID | Voce | Impatto | Rischio | Sforzo | Criteri di accettazione verificabili |
|---|---|---|---|---|---|
| B-01 | **Importare i mockup HTML precedenti** e ripetere l'analisi su di essi | M | M | S | I mockup sono nel repository (in `docs/mockup/`); `01-analisi.md` cita file e righe dei mockup per ogni problema. |
| B-02 | **Motore di autorizzazione in database** (Supabase/Postgres): `effective_right(person, object)`, RLS su tutte le tabelle, default deny | A | A | L | (a) Test SQL (pgTAP) che replicano i 13 casi di `engine.test.ts`, tutti verdi. (b) Una SELECT come utente senza concessioni restituisce 0 righe su ogni tabella di contenuto. (c) Nessuna tabella di contenuto senza RLS (`get_advisors` senza avvisi di sicurezza). |
| B-03 | **Autorizzazione su ricerca, notifiche, allegati, calendario ICS** | A | A | M | Per ciascun canale, test che un oggetto revocato scompare entro una richiesta: ricerca non lo restituisce, notifica non consegnata, URL firmato dell'allegato rifiutato, feed ICS lo omette. |
| B-04 | **Pagina canonica unica per oggetto** + «Appare in» | A | M | S | Ogni link a un oggetto (Inbox, Oggi, ricerca, spazio) risolve allo stesso URL; nessuna tabella duplica i contenuti per contesto (verifica sullo schema). |
| B-05 | **Inbox raggruppata per oggetto, con deduplica** | A | M | M | Due eventi di notifica sullo stesso oggetto, da contesti diversi, producono 1 riga e 1 push. Il contatore della navigazione coincide con il filtro «Da gestire». |
| B-06 | **Dialogo di condivisione** con effetto, conflitti e «Controlla l'accesso» | A | A | M | Con discendenti spenti per default, aggiungere un'organizzazione non include i livelli sotto; i 3 tipi di conflitto sono mostrati prima del salvataggio; «Controlla l'accesso» coincide con la funzione server per 100% dei casi di test. |
| B-07 | **Oggi** con massimo 3 priorità deduplicate + appuntamenti | A | B | S | Mai più di 3 priorità; nessun oggetto ripetuto; ogni priorità indica il motivo in testo. |
| B-08 | **Primi passi** per nuovi iscritti in Oggi | A | M | S | 4 passi con stato testuale; completamento persistito; la card scompare a completamento; test d'uso: 4/5 nuovi iscritti trovano la guida in meno di 30 s. |
| B-09 | **Notifiche: default «solo ciò che richiede azione»** | A | M | S | Il nuovo account ha la preferenza «importanti»; modificabile in un passaggio; nessuna notifica duplicata per oggetto (test di integrazione). |
| B-10 | **Agenda federata** con filtri per spazio e abbonamento ICS autorizzato | M | M | M | Filtri combinabili e annunciati (numero eventi in live region); il feed ICS contiene solo eventi autorizzati e smette di funzionare se il token viene revocato. |
| B-11 | **Gestione in Spazi** (iscrizioni, analytics con soppressione) | M | A | M | Celle < 5 non mostrate né derivabili (anche dai totali); nessuna vista per singola persona; accesso solo con ruolo coordinatore attivo nello spazio. |
| B-12 | **Registro decisioni** come tipo di oggetto | M | B | M | Una decisione ha autore, data, contesto, collegamento alla discussione; filtrabile per spazio in Lavoro; soggetta alle stesse regole di condivisione. |
| B-13 | **Design system come pacchetto di token e componenti** | M | M | M | Token in CSS custom properties; componenti Button, Filter, Segmented, Modal, Toast, EmptyState documentati; test di contrasto automatico sui token in CI. |
| B-14 | **CI accessibilità**: axe e test da tastiera su ogni PR | M | A | S | La pipeline esegue `npm test`, `npm run test:a11y`, `tests/keyboard.mjs`; una PR con violazioni axe fallisce. |
| B-15 | **Test d'uso** con 5 persone per profilo (nuovo, collaboratore, coordinatore) | A | M | M | Compiti della tabella «Effetto atteso» in `02-proposta.md`; misurati tempo, errori, passaggi; confronto con l'alternativa B (Oggi unito a Inbox). |
| B-16 | **PWA**: installabile, offline in sola lettura per Oggi e Agenda | M | B | M | Lighthouse PWA installabile; con rete assente Oggi e Agenda mostrano gli ultimi dati con avviso testuale «Non aggiornato». |
| B-17 | **Creazione di contenuti** con contesto esplicito e anteprima di visibilità | A | A | M | Il modulo di creazione chiede «Dove lo pubblichi?» con default = spazio da cui si parte; nessun default «tutta la rete». |
