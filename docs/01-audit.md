# 1 · Audit del prodotto esistente

Oggetto dell'analisi: `prototype/index.html` (unico file, 43 KB, HTML + CSS + JS inline), `README.md`, `CLAUDE.md`.
Data: 18 dicembre 2026.

**Cosa non ho potuto esaminare.** Il prototipo pubblicato su `ora-workspace-beta.vercel.app` risponde con un reindirizzamento al login SSO di Vercel: non l'ho visto e non so se coincide con il file del repository. Il repository non contiene altro codice applicativo, né backend, né test.

Legenda: **[O]** problema osservato nel codice o nel browser, con evidenza · **[I]** ipotesi da verificare con utenti reali.

## Punti di forza da conservare

- **Account unico, appartenenze multiple** e **condivisione multidestinatario additiva** sono già nei requisiti e nel modulo «Crea»: l'idea di fondo è giusta.
- Il «Crea» unico in alto, con titolo, visibilità e riepilogo dei destinatari, va nella direzione giusta.
- Attenzione già presente all'accessibilità: link «Vai al contenuto», `aria-current`, `inert` sullo sfondo della modale, trappola del focus, gestione di Esc, `prefers-reduced-motion`, target da 44 px sulla barra inferiore, testo dei post sottoposto a escape (`esc()`).
- La palette «Rete civica» (giallo caldo, carbone, bianco minerale) è riconoscibile e ha contrasti elevati, se usata bene.

## Problemi di esperienza (UX)

| # | Problema | Tipo | Evidenza |
|---|---|---|---|
| U1 | **Home e Inbox si sovrappongono.** «Richiede attenzione» in Home ripete «Da gestire» dell'Inbox; «Richieste» e «Approvazioni» compaiono anche in Lavoro. La stessa cosa ha tre indirizzi: l'utente deve ricordare dove guardare. | O | `render` sovrascritto: rami `Panoramica`, `Inbox`, `Lavoro` |
| U2 | **Le voci non portano al contenuto.** «Approva la locandina» apre l'Inbox generica; dall'Inbox si arriva a «Lavoro» o «Chat», mai alla locandina. Non esiste una pagina del singolo oggetto, quindi non esiste un posto dove approvare. | O | `action(... 'Inbox')`, nessuna vista di dettaglio |
| U3 | **«Un oggetto, molti contesti» non è rappresentato.** I post hanno un campo `aud` testuale; non si vede in quali spazi compare un contenuto né chi può accedervi. | O | `posts[].aud` è una stringa |
| U4 | **Il selettore «Organizzazione di riferimento» è una modalità globale** che presuppone di conoscere l'organigramma, e in pratica filtra solo la vecchia pagina «Organizzazioni». Sulle altre pagine non ha effetto: è un errore di modalità invisibile. | O | `#scope` letto solo nel ramo `Organizzazioni` |
| U5 | **Il modulo «Crea» non scala.** Elenca *tutte* le organizzazioni e i gruppi, ognuno con casella, menu dei permessi e casella «Includi subordinate»: con 4+4 voci sono già 20 controlli. Con centinaia di circoli è inutilizzabile. Le persone si inseriscono come testo separato da virgole, senza verifica. Non c'è una stima di quante persone vedranno il contenuto. | O | `openPanel()` |
| U6 | **Il modulo «Crea» non distingue i tipi.** Un evento non ha data né luogo, un'attività non ha scadenza né responsabile. | O | campi `postTitle`, `postBody` soli |
| U7 | **Il calendario mensile su telefono tronca i titoli** («Riunio ne circolo»). I filtri Nazionale/Regionale/Provinciale/Comunale richiedono di sapere a che livello appartiene un evento. | O | screenshot `docs/img/prima-mobile-agenda.png` |
| U8 | **Spazi mescola concetti diversi:** territori, gruppi e «Strumenti» (Analytics, Onboarding) nello stesso livello. L'onboarding è una pagina con caselle spuntabili a mano, non un percorso. | O | `setSpaces('Strumenti')` |
| U9 | **Decorazione senza funzione:** il riquadro scuro «La tua giornata.» occupa circa 170 px sopra la piega senza informazioni; la metrica «3» in grande ripete un numero già implicito. | O | `.homehero`, `.metric` |
| U10 | Mancano del tutto: registro delle decisioni, richieste intergruppo, presa in carico, RSVP agli eventi, stati di caricamento ed errore, notifiche configurabili. | O | — |
| U11 | Il cambio di sezione sposta il focus sul contenitore, non sul titolo: chi usa un lettore di schermo non sente dove è arrivato. | O | `go()` → `$('content').focus()` |

## Problemi visivi (UI)

- **Quattro temi sovrapposti** (editorial, graphic, network, studio) nello stesso CSS, con regole in conflitto e un selettore dei temi rimosso dall'HTML ma non dal CSS: è codice morto che rende imprevedibile ogni modifica. **[O]**
- **Proliferazione di card:** Home ha 5 card per 6 informazioni. **[O]**
- Il giallo è usato per la sezione attiva, l'azione principale, la decorazione e i badge: perde il ruolo di segnale. **[O]**
- Icone ripetute senza significato: l'icona «edificio» per approvazioni, menzioni, attività e spazi. **[O]**
- Date incoerenti: «Sabato, 28 novembre» in un ramo, calendario di dicembre 2026 in un altro. **[O]**

## Accessibilità — verifiche automatiche (axe-core 4.14, WCAG 2.2 A/AA)

| Pagina | Violazioni |
|---|---|
| Tutte le sezioni (mobile e desktop) | `label-content-name-mismatch`: il pulsante visibile «Cerca» ha nome accessibile «Ricerca globale» (WCAG 2.5.3) |
| Modulo «Crea» | `color-contrast` × 4: «Includi subordinate», 11 px `#777` su bianco = 4,48:1 (WCAG 1.4.3) |
| Home a 320 px | larghezza documento 328 px: scorrimento orizzontale (WCAG 1.4.10) |

Problemi rilevati a mano **[O]**: i filtri del calendario sono pulsanti senza `aria-pressed`; il kanban ha un pulsante «Avanza» nascosto (`display:none`), quindi nessuna alternativa al trascinamento; l'unico stato del calendario è veicolato dal giallo della cella; la combinazione `onclick` inline + interpolazione di stringhe rende fragile la navigazione da tastiera dei menu ricreati a ogni render.

## Sicurezza e privacy

- **[O]** Tutta la logica di visibilità è nel frontend e consiste in un'etichetta di testo: per un prototipo va bene, ma non esiste ancora alcun modello di autorizzazione da validare.
- **[O]** Interpolazione di nomi dentro attributi `onclick` (`$('scope').value='${o}'`): con dati reali un nome contenente un apice rompe la pagina o permette un'iniezione. Oggi i dati sono fissi.
- **[I]** L'infrastruttura prevista (progetto Supabase condiviso con altri prodotti) è il rischio più alto del progetto: vedi [03-architettura-sicurezza.md](03-architettura-sicurezza.md).

## Architettura e manutenibilità

- **[O]** Un solo file con funzione `render` monolitica ridefinita a runtime (`const oldRender=render; render=function(){oldRender(); ...}`): due versioni dell'app convivono e la seconda sovrascrive la prima a metà rendering.
- **[O]** Stato globale in variabili libere, nessun modello di dati, nessun test.
- **[O]** Il prototipo non è riutilizzabile come base: va considerato un mockup, non codice da evolvere.

## Sintesi

Il prototipo esprime bene *cosa* deve esistere, ma organizza l'interfaccia per **strumento** (Inbox, Lavoro, Spazi) anziché per **ciò che la persona deve fare**. Ne derivano duplicazioni (U1), vicoli ciechi (U2) e la necessità di conoscere l'organigramma (U4, U5, U7). È esattamente il carico cognitivo che il brief chiede di evitare.
