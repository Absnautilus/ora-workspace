# 4 · Validazione

Tutte le verifiche qui sotto sono **automatiche** e sono state eseguite il 18 dicembre 2026 sulla build di produzione (`vite build` + `vite preview`) in Chromium. **Non dichiaro la conformità WCAG 2.2 AA:** i test automatici coprono una parte dei criteri; la conformità richiede le verifiche manuali elencate più sotto, che non ho potuto svolgere (lettori di schermo reali, dispositivi fisici, utenti).

Come rieseguire:

```bash
cd app && npm install && npm run build && npm run preview
```

```bash
cd app && npm run lint && npm test && npm run test:e2e
```

```bash
cd supabase/proposal && psql -v ON_ERROR_STOP=1 -f test_rls.sql
```

(Il test SQL va lanciato su un PostgreSQL locale vuoto, **mai** sull'istanza condivisa.)

## Risultati

### Percorsi, permessi e accessibilità nel browser — 48/48 superate

| Area | Verifiche | Esito |
|---|---|---|
| Percorso iscritta nuova (mobile) | benvenuto, referente, invito in Oggi, conferma con Annulla, stato vuoto | ✓ |
| Percorso collaboratore (mobile) | «Compare in» con due contesti, nuova versione, invio in revisione, presa in carico intergruppo | ✓ |
| Percorso coordinatrice (mobile + desktop) | la richiesta del collaboratore le arriva in Oggi, errore di validazione comprensibile, approvazione registrata nel registro, evento per 4 spazi, stima della portata che cresce con i discendenti, avviso di diffusione ampia | ✓ |
| Percorso amministratore (desktop) | cambio ruolo, revoca con conferma, registro | ✓ |
| Stati | caricamento annunciato (rete lenta), errore con Riprova, ripristino | ✓ |
| Permessi nell'interfaccia | contenuto di progetto e documento riservato «non trovati» per chi non ha accesso, ricerca che non restituisce contenuti riservati, scheda Lavoro nascosta ai non membri | ✓ |
| axe-core 4.14, regole WCAG 2.0/2.1/2.2 A e AA | 15 schermate e finestre, inclusi stati di errore e caricamento | 0 violazioni |
| Reflow (1.4.10) | 8 pagine a 320 × 640 CSS px | nessuno scorrimento orizzontale |
| Testo al 200% (1.4.4) | pagina del contenuto, 1280 px | nessuno scorrimento orizzontale |
| Dimensione target (2.5.8 AA) | 8 pagine a 320 px | tutti ≥ 24 px |
| Target 44 px (obiettivo di progetto, 2.5.5 AAA) | Oggi, intestazione e navigazione | tutti ≥ 44 px |
| Tastiera | focus visibile, scorciatoie | ✓ |
| Errori JavaScript | in tutti i percorsi | nessuno |

### Test unitari e analisi statica

- Vitest: **17/17** sul motore dei permessi e sulla logica di «Oggi» (default deny, discendenti, livello massimo, nessun accesso dall'alto, revoca, presa in carico unica).
- ESLint con `jsx-a11y` strict e `react-hooks`: nessun errore. Due segnalazioni erano falsi positivi (etichette con testo annidato; opzioni della combobox gestite dal campo con `aria-activedescendant`), documentati nel codice. Due erano reali (stato sincronizzato con effetti nel modulo di creazione) e sono state sostituite con stato derivato.
- Alto contrasto (`forced-colors`) verificato solo in emulazione Chromium.

### Autorizzazioni nel database — 21/21 superate

Vedi [03-architettura-sicurezza.md](03-architettura-sicurezza.md#verifica).

### Prestazioni (indicative)

Primo caricamento a freddo, viewport 390 px, rete simulata 1,6 Mbit/s e 150 ms di latenza, CPU rallentata 4×: **First Contentful Paint 1,3 s, Largest Contentful Paint 1,7 s**, 187 KB trasferiti (JS 126 KB gzip in quella misura; dopo la suddivisione per pagina il pacchetto iniziale è 115 KB, non rimisurato). Misura su una sola esecuzione, non un benchmark.

### Difetti trovati e corretti durante la validazione

- I menu a tendina controllati (ruolo, stato, sposta in) leggevano il valore *dopo* il ripristino di React: la conferma annunciava il valore precedente. Corretto in 4 punti.
- Invio nel campo destinatari poteva pubblicare il contenuto per errore (invio implicito del modulo). Ora Invio sceglie solo un destinatario.
- Il pulsante profilo su mobile aveva un nome accessibile diverso dal testo visibile (2.5.3). Corretto.
- Tre link sotto i 24 px (2.5.8). Portati a 44 px.

## Confronto con il prototipo precedente

| Indicatore | Prototipo «Rete civica» | Proposta |
|---|---|---|
| Violazioni axe (WCAG 2.2 A/AA) | 2 tipi su tutte le pagine (2.5.3 nome/etichetta; 1.4.3 contrasto × 4 nel modulo Crea) | 0 |
| Reflow a 320 px | Home 328 px: scorrimento orizzontale | 8/8 pagine senza scorrimento |
| Indirizzi diversi per «cose da fare» | 3 (Home, Inbox, Lavoro › Richieste/Approvazioni) | 1 (Oggi) |
| Percorsi completabili tra i 6 della tabella | 1 su 6, parziale (la condivisione, senza date, luogo né stima della portata) | 6 su 6 |
| Controlli nel modulo di condivisione con 8 strutture | 20 sempre visibili | 1 campo + 1–3 per destinatario scelto |
| Si deve conoscere l'organigramma? | Sì (selettore di organizzazione, filtri per livello, elenco di tutte le strutture) | No: si parte dai propri spazi, la ricerca mostra il percorso |
| Sezioni principali | 5 + 9 pagine secondarie | 4 + pagina dello spazio + pagina dell'oggetto |

## Indicatori per il confronto con utenti reali

Da misurare con lo stesso protocollo su entrambe le versioni, con 5–8 persone per profilo (iscritto occasionale, collaboratore, coordinatore), su telefono e computer, includendo persone sopra i 65 anni e persone che usano tecnologie assistive.

| Indicatore | Come si misura | Obiettivo della proposta |
|---|---|---|
| Completamento dei compiti | % di compiti chiave completati senza aiuto | ≥ 90% |
| Tempo per compito | mediana, compiti fissi (rispondere a un invito, approvare, condividere con 3 strutture) | −40% rispetto al prototipo |
| Interazioni per compito | conteggio come nei test automatici | ≤ valori della tabella in [02-proposta](02-proposta.md#percorsi-utente-realizzati) |
| Errori di condivisione | % di contenuti condivisi con un pubblico diverso da quello voluto | < 2% |
| Orientamento | «Dove trovi X?» senza navigare: risposte corrette | ≥ 80% |
| Carico percepito | NASA-TLX ridotto (6 voci) | −25% |
| Usabilità percepita | SUS | ≥ 75 |
| Notifiche | notifiche ricevute per persona a settimana; % aperte | meno notifiche, più aperte |
| Tempo di apprendimento | tempo del primo compito per chi non ha mai usato l'app | < 2 minuti |

Gli indicatori d'uso raccolti nel prodotto devono essere **aggregati e anonimi** (per funzione, non per persona) e non devono mai registrare cosa una persona legge o pensa.

## Verifiche manuali ancora da fare

| Verifica | Strumenti | Note |
|---|---|---|
| Lettori di schermo | VoiceOver su iOS e macOS, TalkBack su Android, NVDA + Firefox su Windows | Priorità: combobox dei destinatari, finestre, avvisi di conferma, navigazione per titoli |
| Solo tastiera | Firefox e Safari, oltre a Chromium | Ordine del focus nelle finestre su mobile |
| Zoom 400% e spaziatura del testo (1.4.12) | browser reali | |
| Modalità ad alto contrasto di Windows | Windows reale, Edge | Gestita in CSS e verificata solo in emulazione |
| Comandi vocali | Voice Control, Voice Access | Coerenza tra etichette visibili e nomi |
| Dispositivi reali | telefono economico Android, iPhone piccolo | Prestazioni e uso a una mano |
| Accessibilità cognitiva | test con utenti, lettura dei testi | Chiarezza di «vede / commenta / modifica / gestisce» |
| Riduzione del movimento | impostazione di sistema | Verificata solo in emulazione |
