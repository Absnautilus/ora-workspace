# 2 · Proposta indipendente

Variante navigabile: cartella [`app/`](../app) di questo branch. Il prototipo originale in `prototype/` non è stato modificato.

## Il principio guida

> L'interfaccia si organizza attorno a **ciò che chiede una risposta alla persona**, non attorno agli strumenti né all'organigramma.

Tre scelte strutturali ne discendono:

1. **Un solo tipo di contenitore: lo Spazio.** Territori, gruppi di lavoro e progetti hanno la stessa pagina e le stesse schede. Cambiano solo il segno grafico (● territorio, ○ gruppo, ◉ progetto) e le schede che compaiono in base al ruolo. Chi impara uno spazio li sa usare tutti.
2. **Un solo tipo di contenuto: l'Oggetto.** Avviso, evento, attività, richiesta, documento e decisione sono varianti dello stesso oggetto, con **una pagina unica** che contiene dettagli, allegati, conversazione, «Compare in» e «Chi può accedere». Da qualunque punto ci si arrivi (Oggi, Agenda, uno spazio, la ricerca) si apre sempre quella pagina. È così che «un oggetto, molti contesti» diventa visibile anziché restare una regola del database.
3. **Le conversazioni vivono dentro gli oggetti.** Non c'è un'app di chat separata: si discute la locandina sulla locandina. «Messaggi» è solo l'elenco di tutte le conversazioni in cui si è coinvolti, comprese quelle degli oggetti e i messaggi diretti.

## Architettura dell'informazione

```
Oggi ─────────── ciò che chiede una mia risposta (inviti, attività, approvazioni, richieste al mio gruppo)
                 + i miei prossimi appuntamenti + novità non lette
Messaggi ─────── tutte le conversazioni (dirette, degli spazi, degli oggetti che seguo)
Agenda ───────── tutti gli eventi che posso vedere, in elenco per giorno
Spazi ────────── i miei spazi (territori · gruppi · progetti) + esplora l'organizzazione (facoltativo)
   └─ Spazio ─── Bacheca · Agenda · Lavoro · Documenti · Decisioni · Persone · [Andamento] · [Registro]
Oggetto ──────── pagina unica: dettagli · azione principale · allegati · conversazione · compare in · accessi
Nuovo ────────── unico punto di creazione, precompilato dal contesto
Cerca ────────── sempre in alto; solo contenuti autorizzati
Profilo ──────── notifiche, ruoli, sicurezza, tastiera
```

### Confronto con il prototipo

| Prototipo «Rete civica» | Proposta | Perché |
|---|---|---|
| Home + Inbox + Lavoro › Richieste/Approvazioni | **Oggi** | Una sola lista di ciò che chiede un'azione: elimina tre indirizzi per la stessa cosa (U1). |
| Inbox › Chat, Menzioni | **Messaggi** | Separare «cosa devo fare» da «di cosa si parla» rende la regola prevedibile: niente compare in entrambi. |
| Agenda a griglia mensile, filtri per livello | **Agenda in elenco**, filtri «tutti i miei spazi / dove partecipo» + spazio | La griglia tronca i titoli su telefono (U7); i livelli presuppongono l'organigramma. |
| Lavoro (centro operativo) | Scheda **Lavoro** in ogni spazio + attività personali in Oggi | Il lavoro ha sempre un contesto; la vista personale è già Oggi. |
| Spazi › Territori, Gruppi, Strumenti | **Spazi** con tre tipi; Analytics e Registro dentro lo spazio, solo per chi ne ha diritto | Progressive disclosure per ruolo, non per menu. |
| Onboarding come pagina con caselle | **Benvenuto in 3 passi**, saltabile, al primo accesso | Spiega «dove sei» e «chi ti aiuta» invece di chiedere di spuntare compiti. |
| Selettore globale di organizzazione | Eliminato | Era un errore di modalità invisibile (U4). Il contesto lo dà la pagina in cui ci si trova. |
| Crea con tutte le organizzazioni elencate | **Nuovo** con tipo, campi specifici e **campo destinatari con ricerca** | Scala a migliaia di strutture; ogni destinatario ha il suo permesso; stima della portata. |

## Navigazione

- **Mobile:** barra inferiore con quattro destinazioni e **Nuovo** al centro, nella zona raggiungibile col pollice. Ricerca e profilo in alto. Le schede degli spazi scorrono in orizzontale. Le finestre si aprono dal basso.
- **Desktop:** barra laterale scura con le quattro destinazioni, i contatori e i propri spazi (accesso diretto, niente «preferiti» da gestire a mano). Ricerca sempre visibile, **Nuovo** in alto a destra. Messaggi in vista divisa (elenco + conversazione). Lavoro dello spazio in colonne.
- **Scorciatoie:** `/` cerca, `n` nuovo, `g` poi `o|m|a|s` per le sezioni, `?` elenco. Si disattivano dal profilo (WCAG 2.1.4) e non agiscono dentro i campi di testo.
- **Orientamento:** il percorso nell'organizzazione è mostrato come una catena di nodi collegati (Italia — Veneto — …), che è anche l'unico uso decorativo del motivo «rete», e ha una funzione.
- **Al cambio di pagina il focus va al titolo `h1`**, così il lettore di schermo annuncia dove si è arrivati.

## Percorsi utente realizzati

Interazioni contate automaticamente dai test (click, digitazioni, scelte).

| Profilo | Percorso | Interazioni | Nel prototipo precedente |
|---|---|---|---|
| Iscritta nuova (Giulia) | Primo accesso → benvenuto → conferma la partecipazione all'assemblea del circolo | **4** | Impossibile: non esiste la risposta a un invito |
| Collaboratore (Marco) | Apre la locandina → carica una nuova versione → la invia in revisione | **4** | Impossibile: nessuna pagina dell'attività, nessun allegato |
| Collaboratore (Marco) | Prende in carico la richiesta di volantini di un altro circolo | **3** | Impossibile: nessuna richiesta intergruppo |
| Coordinatrice (Sara) | Approva un preventivo e lo registra tra le decisioni | **2** | Impossibile: «Approva la locandina» porta all'Inbox, poi a Lavoro, senza azione |
| Coordinatrice (Sara) | Convoca un evento nel progetto, condiviso con 3 strutture con permessi diversi e i discendenti del Veneto | **11** (5 sono campi) | ~10 senza data, luogo, ricerca né stima della portata |
| Amministratore (Luca) | Cambia un ruolo, revoca un accesso, verifica il registro | **6** | Impossibile |

Ogni percorso mostra stati di **caricamento** (scheletro annunciato), **errore** (messaggio comprensibile + Riprova), **vuoto** (es. Oggi dopo aver risposto: «Tutto in ordine») e **conferma** (avviso con «Annulla» dove l'azione è reversibile). Gli stati si provocano dal pulsante «Demo».

## Le aree, una per una

**Oggi.** Una frase di sintesi («2 cose richiedono una tua risposta») e una lista ordinata per scadenza. Ogni riga dice *a parole* perché è lì («Attività per te», «Da approvare», «Richiesta al tuo gruppo», «Invito»). Le azioni senza rischio si fanno nella riga (Partecipo, Fatta) con annullamento; quelle che richiedono di leggere (approvare) aprono l'oggetto. «In attesa di altri» è chiuso per default. Niente metriche.

**Messaggi.** Un elenco unico ordinato per attività, con non letti in grassetto e conteggio. Le conversazioni degli oggetti aprono l'oggetto. Le notifiche non contengono mai il testo del messaggio.

**Agenda.** Elenco per giorno, risposta all'invito direttamente nella riga, «Aggiungi al tuo calendario» (abbonamento iCal) per chi vive nel calendario del telefono: è la scelta che più riduce i cambi di contesto.

**Pagine territoriali e degli spazi.** Percorso a nodi, nome, tipo, numero di iscritti, il proprio ruolo, gli spazi coinvolti (per i progetti). Schede: Bacheca, Agenda, Lavoro (solo membri), Documenti, Decisioni, Persone (chi non è membro vede solo i referenti), Andamento (coordinatori e amministratori), Registro (amministratori). Chi non fa parte di uno spazio vede solo ciò che gli è stato condiviso.

**Collaborazione intergruppo.** Due meccanismi, entrambi senza copie: (1) un **progetto** coinvolge più gruppi e i contenuti si condividono con i gruppi; (2) una **richiesta indirizzata a un gruppo** arriva in Oggi a tutti i collaboratori del gruppo; il primo la **prende in carico** e gli altri lo vedono, così non si lavora due volte.

**Condivisione.** Un campo unico (combobox ARIA) cerca insieme territori, gruppi e persone, con il percorso per distinguere omonimi. Proposti per primi i propri spazi. Ogni destinatario ha il proprio livello (vede · commenta · modifica · gestisce) e, per i territori, la casella «Includi anche le N strutture sottostanti», mai implicita. Sotto, sempre visibile: «Lo vedranno circa N persone in M spazi», con avviso oltre 100 persone. Lo spazio di pubblicazione è il destinatario predefinito, con il permesso più comune per il tipo: nel caso tipico non serve toccare nulla.

**Registro delle decisioni.** Non si compila a mano: quando si approva una richiesta, la casella «Registra nel registro delle decisioni» è già spuntata. La decisione è un oggetto con data, organo e collegamento all'origine, e ha lo stesso pubblico della richiesta.

**Onboarding.** Tre schermate: dove sei (i tuoi spazi e il loro percorso, chi è il tuo referente), quante notifiche vuoi (tre opzioni spiegate a parole, «solo ciò che mi riguarda» predefinita), come è fatta l'app (quattro sezioni in una frase ciascuna). Saltabile. Niente tour a fumetti.

**Analytics.** Solo dati aggregati per spazio e sottostrutture (iscritti, attività completate e in ritardo, eventi). Mai classifiche, profili individuali, misure di «partecipazione» o «fedeltà» delle persone. Sotto 5 persone il dato non si mostra. La pagina lo dichiara.

**Notifiche.** Tre livelli per persona; per ogni oggetto «Segui questo contenuto». Il centro notifiche *è* Oggi: non esiste una campanella con una seconda lista.

## Profili diversi, un'unica app

Non quattro app: la stessa struttura in cui compare ciò che serve.

- *Iscritto occasionale:* Oggi gli mostra inviti e novità; non vedrà mai Lavoro, Andamento o Registro, e non deve imparare cosa siano.
- *Collaboratore:* le attività assegnate in Oggi; Lavoro e Documenti negli spazi; richieste al gruppo.
- *Coordinatore:* approvazioni in Oggi; Andamento negli spazi; registra decisioni.
- *Amministratore:* in più Persone con ruoli e revoca, Registro. Nessun accesso implicito ai contenuti.

## Design system

### Direzione: «Rete civica, resa operativa»

Ho mantenuto l'identità (giallo caldo, carbone, bianco minerale) e cambiato il modo di usarla:

- **Il giallo è un segnale, non una decorazione.** Indica solo tre cose: l'azione principale della vista, la posizione corrente, il focus. Una sola azione gialla per schermata.
- **Righe, non card.** L'unità è la riga di elenco con tipo a parole, titolo, contesto. Le superfici bianche raggruppano righe, non singole informazioni.
- **Il nodo ha una funzione:** distingue il tipo di spazio con la *forma* e disegna il percorso nell'organizzazione. Non compare altrove.
- **Barra laterale scura su desktop** come ancoraggio (il «carbone»), contenuto chiaro.
- Niente gradienti, ombre decorative, illustrazioni o animazioni oltre a una breve comparsa delle finestre (disattivata con riduzione del movimento).

### Token

| Token | Valore | Uso | Contrasto |
|---|---|---|---|
| `ink` | `#242620` | testo, icone, bordi attivi | 13,8:1 su paper |
| `ink-2` | `#5B5E56` | testo secondario | 6,0:1 su paper · 6,6:1 su bianco |
| `paper` | `#F3F4F0` | sfondo | — |
| `surface` | `#FFFFFF` | superfici di gruppo | — |
| `line` | `#D5D7CF` | separatori (decorativi) | — |
| `field` | `#7A7D74` | bordi dei campi | 4,2:1 su bianco (≥ 3:1) |
| `signal` | `#FFDB59` | azione principale, posizione, alone del focus | carbone su giallo 11,3:1 |
| `signal-soft` | `#FFF3C4` | selezione | — |
| `signal-ink` | `#7A6000` | giallo come testo su chiaro (raro) | ≥ 5,9:1 su bianco |
| `danger` | `#A3261B` | errori, azioni distruttive | 7,4:1 |
| `ok` | `#2F6B3A` | conferme | 6,4:1 |
| `night` | `#1B1D18` | barra laterale | — |

Il giallo non è mai usato come colore del testo su fondo chiaro (1,35:1). Nessuna informazione è affidata solo al colore: stati e tipi sono sempre scritti.

**Tipografia:** Atkinson Hyperlegible Next (Braille Institute), progettata per distinguere caratteri simili (I/l/1, O/0) per persone con bassa visione. È anche una scelta identitaria: non è il carattere di default dei SaaS. Pesi 400/600/700/800; corpo base 17 px; cifre tabellari.
**Scala:** 13 · 15 · 17 · 20 · 28/34 px. **Raggi:** 6 · 10 · 16. **Spaziatura:** multipli di 4 (Tailwind). **Target:** 44 px minimo per tutti i controlli. **Focus:** contorno carbone 3 px + alone giallo 3 px, visibile su ogni sfondo; su sfondo scuro contorno giallo.

### Componenti

`Button` (primary/secondary/quiet/danger, stato occupato), `IconButton` (etichetta obbligatoria), `ButtonLink`, `Dialog` (su `<dialog>` nativo: focus, Esc e sfondo inerte gestiti dal browser; si apre dal basso su mobile), `Toast` (`role=status`, con Annulla; senza scadenza se c'è un'azione), `ItemRow`, `SpaceMark`, `Avatar`, `Thread` (conversazione con invio da tastiera), `RecipientPicker` (combobox ARIA 1.2), `NotifyChoice`, `SkeletonList`, `EmptyState`, `ErrorState`, `PageTitle`. Gruppi di scelta come `fieldset` + radio nativi stilizzati, non pulsanti finti.

### Linguaggio

Seconda persona, frasi brevi, verbi d'azione («Partecipo», «Prendi in carico», «Invia in revisione»). Niente gergo tecnico («ACL», «permessi cumulativi», «subordinate»). Gli errori dicono cosa fare: «Scrivi il motivo: chi ha inviato la richiesta deve sapere cosa cambiare.»

## Cosa ho scelto di non fare (e perché)

- **Niente trascinamento nel kanban.** Lo spostamento si fa con un menu «Sposta in» su ogni attività: funziona con tastiera, lettore di schermo e una mano sola (WCAG 2.5.7), ed è altrettanto rapido.
- **Niente dashboard di metriche** in Oggi: i numeri non dicono cosa fare.
- **Niente preferiti gestiti a mano:** gli spazi di cui si fa parte sono già l'elenco giusto; quando saranno molti si ordineranno per uso recente.
- **Niente chat in tempo reale con indicatori di digitazione e presenza:** aumentano la pressione sociale e i dati personali trattati, senza migliorare il coordinamento.
