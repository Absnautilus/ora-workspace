# 1. Analisi dello stato attuale

## Che cosa ho potuto esaminare

| Artefatto | Presente | Note |
|---|---|---|
| Codice applicativo | **No** | Il repository contiene solo `README.md` e `CLAUDE.md`. |
| Mockup HTML precedenti | **No** | `README.md:23` dice che vanno «importati prima di una review del prodotto esistente». Non sono nel repository né in altri branch (`main`, `claude/tender-gates-tco1qe`). |
| Navigazione, componenti, flussi implementati | **No** | Nessuna implementazione. |
| Specifiche e visione | Sì | `README.md`, `CLAUDE.md`. |

**Non ho esaminato mockup né codice, perché non esistono nel repository.** Questa analisi riguarda quindi le **specifiche**: le loro tensioni interne, i rischi di frizione che contengono e i punti di forza da preservare. Quando i mockup saranno importati, questa sezione va ripetuta su di essi. È la voce B-01 del backlog.

## Punti di forza delle specifiche

1. **Il modello di condivisione è il vero differenziale.** Prevede destinatari multipli additivi, diritti per destinatario, discendenti facoltativi e default deny (`README.md:17`, `CLAUDE.md:20-21`). Risolve il problema tipico delle organizzazioni federate: oggi o si copia il contenuto in ogni spazio, o lo si apre a tutti.
2. **«Un oggetto, molteplici contesti»** (`CLAUDE.md:23`) elimina alla radice copie incoerenti e notifiche doppie, le due fonti principali di rumore.
3. **Sicurezza non affidata al frontend** (`CLAUDE.md:21`), estesa a ricerca, notifiche e analytics, cioè ai canali dove di solito avvengono le fughe di dati.
4. **Accessibilità come vincolo, non come opzione** (`CLAUDE.md:24`), con criteri concreti: 44px, reflow a 320px, alternative al drag and drop.
5. **Analytics non orientate alla profilazione individuale** (`CLAUDE.md:25`): un vincolo etico che semplifica anche il design, perché niente classifiche di persone.

## Problemi e rischi di frizione

| # | Problema | Evidenza | Effetto sull'utente |
|---|---|---|---|
| P1 | **Tre aggregatori sovrapposti.** Home «orientata alle priorità», Inbox con «richieste e aggiornamenti», Lavoro con «approvazioni, richieste intergruppo». La stessa approvazione potrebbe comparire in tutte e tre. | `README.md:9,10,12`; `CLAUDE.md:29` | Non si sa dove «chiudere» una cosa. Contatori discordanti e controllo ripetuto di tre posti. Viola `CLAUDE.md:23`. |
| P2 | **Nessuna regola su dove vive un oggetto.** Non è definito se un evento condiviso con tre circoli si apre «nello» spazio, in Agenda o in Inbox. | `CLAUDE.md:29` («pagine organizzative contestuali») | Senza una pagina canonica, i link si moltiplicano e le versioni rischiano di divergere. |
| P3 | **Il cambio di contesto non è specificato.** Con molte membership si tende a un selettore globale dello «spazio corrente». | `README.md:6`, `CLAUDE.md:19` | Un selettore globale genera errori di modalità, per esempio pubblicare nello spazio sbagliato, e costringe a cambiare spazio per vedere la propria settimana. |
| P4 | **La condivisione additiva è potente ma opaca.** Con org, gruppi, persone e discendenti, chi condivide non sa *quante* persone raggiunge, né perché qualcuno vede o non vede. | `CLAUDE.md:20` | Condivisioni troppo ampie per errore, o richieste continue del tipo «non lo vedo». Serve un'anteprima dell'effetto e una verifica dei conflitti, già chiesta in `CLAUDE.md:21`. |
| P5 | **«Centro operativo» senza collocazione.** | `CLAUDE.md:29` | Rischio di creare una sesta sezione per pochi ruoli e appesantire la navigazione di tutti. |
| P6 | **Onboarding citato ma non progettato.** È in Spazi (`README.md:13`), mentre il nuovo iscritto atterra in Home. | `README.md:13`, `CLAUDE.md:22` | La persona nuova non trova i primi passi dove li cerca. |
| P7 | **Il giallo #FFDB59 non è usabile come testo o icona su fondo chiaro.** Contrasto misurato: 1,35:1 su bianco e 1,22:1 su #F3F4F0. | `CLAUDE.md:28` | Senza una regola d'uso esplicita il colore del brand produce violazioni del criterio 1.4.3/1.4.11. |
| P8 | **Il «registro decisioni» non ha una sezione.** | `README.md:14` | Funzione orfana: rischio che finisca in un menu «Altro». |
| P9 | **Notifiche selettive senza un default.** | `README.md:14` | Se il default è «tutto», il rumore nasce dal primo giorno. |

## Conclusione

Le specifiche sono solide sui **principi** (autorizzazione, oggetto unico, accessibilità) ma lasciano aperta la **responsabilità delle superfici**: quale sezione possiede quale azione. È qui che, senza decisioni esplicite, nascono duplicazioni e fatica (P1, P2, P5). La proposta in [02-proposta.md](02-proposta.md) parte proprio da questo.
