# 3. Prototipo

Cartella: [`prototype/`](../../prototype). React 19, TypeScript, Vite. **Solo dati sintetici** (`prototype/src/data/fixtures.ts`). Nessun backend: l'autorizzazione è simulata nel client **soltanto per illustrare le regole**.

## Avvio

```bash
cd prototype
npm install
npm run dev
```

Pulsante **Demo** in alto a destra: cambia persona e forza gli stati (caricamento, errore, vuoto). Gli stessi valori si passano nell'URL, per esempio `?persona=p-giulia&stato=vuoto#/lavoro`.

## Persone fittizie

| Persona | Ruolo | Cosa provare |
|---|---|---|
| **Giulia Ferri** (`p-giulia`) | Nuova iscritta, Circolo Navigli | *Inbox*: **invito** di Luca nel Gruppo Grafica, con Accetta e Rifiuta (anche in *Oggi* e nella pagina del gruppo). *Profilo* (avatar in alto a destra): solo il nome è obbligatorio, visibilità campo per campo, anteprima «come ti vedono», errori di convalida con riepilogo, barra «modifiche non salvate». *Oggi*: primi passi (guida, preferenze di notifica, risposta al primo evento). *Lavoro*: stato vuoto che spiega come arrivano le attività. *Preferiti*: stato vuoto istruttivo. |
| **Marco Bellini** (`p-marco`) | Volontario del circolo, Gruppo Ambiente, Progetto Scuole | *Inbox*: **messaggio diretto** di Luca tra gli «Importanti» (anche in *Oggi*). Aprilo: l'avviso dice che Luca preferisce il telefono, con il numero. Rispondi: la riga esce da «Da gestire». In fondo, «Segnala» (motivo obbligatorio, messaggi allegati, blocco nello stesso passo) o «Blocca», con Annulla. Il profilo di **Davide** spiega che riceve messaggi solo da chi coordina i suoi spazi. Nel tuo profilo, *Messaggi diretti*: chi può scriverti e persone bloccate. *Profilo › I tuoi dati*: informativa, «Prepara il file» e scarica (HTML o JSON), poi «Richiedi la cancellazione»: senza la casella compare l'errore; con la casella parte il periodo di 30 giorni, con l'avviso in *Oggi* e «Annulla la cancellazione». Con Luca la cancellazione è bloccata: coordina da solo il circolo e il Gruppo Grafica. *Inbox*: due notifiche sulla stessa pulizia del parco, da due spazi, in **una sola riga**. **Crea**: da *Spazi › Circolo Navigli › Crea qui* scegli «Evento». Da volontario nel circolo non può pubblicarlo: l'avviso propone una discussione o il Gruppo Grafica. Da *Spazi › Gruppo Ambiente* l'evento si pubblica, con l'anteprima «circa 18 persone» e Annulla. *Agenda*: filtri per spazio. *Lavoro*: cambio di stato con Annulla. Vede il «Direttivo» perché invitato personalmente. |
| **Sara Conti** (`p-sara`) | Coordinatrice provinciale, Rete Grafica nazionale | *Oggi*: centro operativo. *Inbox → Richiesta sala*: **Approva**. **Condividi**: aggiungi «ORA! Lombardia», attiva i discendenti, imposta «Modifica» e guarda la verifica dei conflitti; «Controlla l'accesso» di una persona. *Spazi › Milano Provincia › Gestione*: richieste di iscrizione e analytics aggregate con soppressione sotto 5. *Spazi › Gruppo Grafica*: ne fa parte **automaticamente** perché è nella Rete Grafica nazionale. |
| **Luca Moretti** (`p-luca`) | Coordinatore del Circolo Navigli e del suo Gruppo Grafica | *Spazi › Circolo Navigli*: **collegamenti** divisi in strumenti di lavoro e canali pubblici; aggiungi un link (servizio riconosciuto, avviso sui permessi esterni, rifiuto di `javascript:` e dei duplicati); copia, rimuovi e annulla. Apri il profilo di **Irene** dalla sua richiesta: lo vede perché coordina il gruppo in cui lei chiede di entrare. *Spazi › Gruppo Grafica › Accessi*: scegli **Sara** (dentro automaticamente tramite la rete nazionale), **Irene** (ha chiesto: non vede nulla in più) o **Giulia** (invitata); apri un contenuto per vederne le concessioni con autore e data; filtra il registro. In *Lavoro › Kit grafico del circolo* apri «Chi ha accesso e perché». Prova poi a cambiare una condivisione o a ritirare un invito: la riga compare subito nel registro. *Spazi › Trova aiuto*: scegli «Grafica» (Marco, Davide e Sara, che è entrata automaticamente) oppure «Fotografia» (Giulia, già invitata: «Ritira l'invito», poi «Invita» con messaggio). In *Gestione* del Gruppo Grafica trovi gli inviti in attesa. Con Sara la stessa ricerca non trova nessuno: la provincia non cerca nei circoli. *Spazi › Gruppo Grafica › Gestione*: modalità di ingresso, **regole** (con stima delle persone e avviso se troppe entrano in automatico), richiesta di Irene da accettare, risorse collegate con «Scollega», **modello di accesso** con anteprima, **sottogruppi** (creazione con errore di validazione). |

## Regole di autorizzazione dimostrate

- **Default deny:** `#/lavoro/ev-torino` mostra «Contenuto non disponibile» a tutte e tre le persone. Il messaggio è identico per «non esiste» e «non autorizzato».
- **Nessuna eredità dall'alto:** Sara coordina la provincia ma **non** vede il direttivo riservato del Circolo Navigli.
- **Discendenti facoltativi:** Giulia vede la «Formazione» (condivisa con la provincia *e sotto-livelli*), non il «Coordinamento provinciale» (condiviso solo con la provincia).
- **Revoca dinamica:** Sara ha una membership *sospesa* nel Gruppo Ambiente, quindi la notifica sul budget del gruppo non compare in Inbox.
- **Ingresso nei gruppi:** Giulia (solo iscritta al circolo) deve *chiedere* di entrare nel Gruppo Grafica; Marco entra **con un tocco** nel sottogruppo «Grafica · Social» perché è nel gruppo genitore; Sara è dentro **automaticamente** tramite la rete nazionale. Nessuno vede il lavoro del sottogruppo solo perché è nel gruppo genitore.
- **Profili:** Sara coordina la provincia ma **non** vede il profilo di Giulia (nemmeno il nome); Marco e Giulia, nello stesso circolo, vedono le rispettive presentazioni; il telefono di Marco è visibile solo a chi coordina i suoi spazi.
- **Collegamenti:** la «Stanza del direttivo» è visibile solo a Luca; il file Figma della grafica è **un solo oggetto** visibile in due spazi (gruppo e sottogruppo); la cartella del circolo non arriva a Davide, che è nel gruppo ma non nel circolo.
- **Creazione:** si crea solo negli spazi di cui si fa parte, con il ruolo minimo per il tipo. Il pubblico di default è lo spazio di partenza, mai i livelli sotto né la rete. Una bozza «Solo io» non ha concessioni.
- **Registro:** lo legge solo chi coordina direttamente uno degli spazi coinvolti. Sara coordina la provincia ma non vede il registro del Circolo Navigli.
- **Conversazioni dirette:** Giulia non può scrivere a Elena: non condividono spazi. Marco non può iniziare una conversazione con Davide, mentre Luca, che coordina il Gruppo Grafica, sì. Una persona bloccata sparisce dall'Inbox e il suo profilo non offre più «Scrivi».
- **Additività:** Sara ha «modifica» sul report tramite concessione personale, anche se il gruppo ha solo «commento».

Test unitari: `npm test` (65 test: motore, «I miei dati», conversazioni dirette).

## Stati coperti

| Stato | Dove | Comportamento |
|---|---|---|
| Caricamento | Ogni vista (Demo → Caricamento) | Scheletro decorativo + `role=status` «Caricamento di … in corso», `aria-busy` |
| Errore | Ogni vista (Demo → Errore) | `role=alert`, spiegazione, rassicurazione («i dati salvati non sono persi»), **Riprova** |
| Vuoto | Inbox, Agenda (anche per filtri), Lavoro, Preferiti, Spazi | Spiega *perché* è vuoto e *cosa fare*; per i filtri offre «Mostra tutti gli eventi» |
| Successo | RSVP, cambio stato, Fatto, approvazione, condivisione, iscrizioni, messaggi, creazione di contenuti | Toast in live region con **Annulla** dove reversibile; durata 8s, chiusura manuale |
| Errore di input | Messaggio vuoto in Discussione; modulo «Crea» (titolo, data passata, fine prima dell'inizio, luogo mancante, ruolo insufficiente) | `aria-invalid`, messaggio collegato con `aria-describedby`, focus sul campo |
| Non autorizzato | Link a oggetti non accessibili | Pagina neutra senza fuga d'informazioni |

## Limiti dichiarati

- I dati non sono persistiti: il ricaricamento della pagina riporta allo stato iniziale.
- La cancellazione dell'account nel prototipo si ferma alla richiesta: l'esecuzione dopo 30 giorni è solo lato database (`authz.perform_account_deletion`).
- Mancano: modifica ed eliminazione dei contenuti creati, allegati, registro decisioni, eventi ricorrenti, PWA/offline, notifiche push.
- L'autorizzazione nel client **non è sicurezza**: è solo spiegazione. In produzione deve stare nel database.
