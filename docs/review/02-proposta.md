# 2. Proposta: architettura informativa, navigazione, design system

## Principio guida: ogni cosa ha un solo posto dove si chiude

Il problema principale individuato (P1, P2) è la sovrapposizione tra aggregatori. Propongo tre regole:

1. **Pagina canonica unica per oggetto.** Un evento si apre in *Agenda*. Attività, documenti e discussioni si aprono in *Lavoro*. Ovunque compaiano, cioè in Inbox, Oggi, ricerca o spazio, sono **link** alla stessa pagina, mai copie. La pagina mostra «Appare in: …», così si capisce che è un oggetto solo.
2. **Inbox = ciò che ti è stato indirizzato; Lavoro = ciò di cui sei responsabile nel tempo; Oggi = solo una selezione.** *Oggi* non è un terzo feed: mostra al massimo 3 priorità, deduplicate per oggetto e calcolate dalle altre due, più i prossimi appuntamenti.
3. **Un oggetto = una riga in Inbox.** Le notifiche sullo stesso oggetto vengono raggruppate («+1 altro»), anche se arrivano da contesti diversi. Il caso è nel prototipo: due notifiche sulla pulizia del parco, da Gruppo Ambiente e da Circolo Navigli, producono una riga sola.

## Navigazione

**Cinque sezioni, rinominando Home in «Oggi».** «Home» non dice cosa contiene, «Oggi» sì, e limita le attese: niente bacheca infinita.

| Sezione | Contiene | Non contiene |
|---|---|---|
| **Oggi** | Primi passi (nuovi iscritti), centro operativo (chi coordina), max 3 priorità, prossimi appuntamenti, preferiti | Feed, novità generiche |
| **Inbox** | Una riga per oggetto con menzioni, richieste, messaggi, inviti. Filtri *Da gestire / Tutto / Fatto*. «Fatto» con Annulla | Il contenuto stesso, che si apre a destra su desktop e a tutta pagina su mobile |
| **Agenda** | Calendario federato di tutti i miei spazi, filtri per spazio additivi, «solo dove partecipo», abbonamento ICS | Eventi non condivisi con me |
| **Lavoro** | Approvazioni da decidere, attività assegnate, gruppi e progetti | Notifiche |
| **Spazi** | I miei spazi (con ruolo), esplorazione della rete, pagina di ogni spazio. **Gestione** come sotto-sezione dello spazio, visibile solo a chi coordina | Un selettore globale di contesto |

- **Mobile:** barra in basso con 5 voci da 64px, icona e testo sempre visibili. Ricerca e profilo sono in alto. Con altezza utile sotto i 480px (zoom 400%, telefono in orizzontale) le barre non sono più fisse, così non coprono il contenuto né il focus.
- **Desktop (≥960px):** barra laterale. Inbox su due colonne (≥1100px) per lo smistamento rapido.
- **Ricerca globale:** sempre in alto, apribile con `/` o `Ctrl+K`. Filtra con lo stesso motore di autorizzazione: non rivela l'esistenza di contenuti non autorizzati. Gli *spazi* invece sono individuabili, perché chi chiede di entrare deve poterli trovare.
- **Centro operativo (P5)** non diventa una sesta sezione. È una **card in Oggi**, solo per chi coordina, che porta a *Spazi › [spazio] › Gestione*. Chi non coordina non vede nulla in più.
- **Registro decisioni (P8):** propongo che sia un *tipo di oggetto* (decisione) con pagina canonica in Lavoro, filtrabile per spazio. Non è nel prototipo: è la voce B-12 del backlog.

### Alternative valutate

| Alternativa | Pro | Contro | Esito |
|---|---|---|---|
| **A. Cinque sezioni come da specifica, Home come bacheca** | Familiare | Tre aggregatori sovrapposti (P1) | Scartata nella forma, mantenuta nel numero |
| **B. Quattro sezioni: Oggi unito a Inbox** | Una sola lista di cose da fare | L'Inbox diventa lunga; il nuovo iscritto, con Inbox quasi vuota, perde l'orientamento | Valida per utenti esperti; da testare con B-15 |
| **C. Contesto prima (stile Slack): spazio corrente, poi sezioni** | Spazi molto autonomi | Errori di modalità (P3); per vedere la propria settimana servono N cambi di spazio | Scartata: va contro l'«ambiente personale che aggrega» (`README.md:6`) |
| **D. Raccomandata: cinque sezioni con proprietà esplicite e contesto per oggetto** | Ogni cosa ha un posto, il contesto si vede sull'oggetto e non è uno stato globale | «Oggi» deve restare disciplinato: limite di 3 priorità | **Proposta** |

## Condivisione (P4): rendere visibile l'effetto prima di salvare

Il dialogo «Condividi» del prototipo:

- elenco dei destinatari con diritto *per destinatario*, spiegato a parole: «vede e commenta», non solo «commento»;
- checkbox **«Includi i N livelli sotto»**, disattivata per default (nessuna eredità indiscriminata);
- aggiunta multipla senza chiudere il pannello; ogni aggiunta è annunciata ai lettori di schermo;
- **effetto**: stima delle persone raggiunte e **verifica dei conflitti** (duplicati, diritti più bassi coperti da altri più alti, condivisioni molto ampie con modifica);
- **«Controlla l'accesso di una persona»**: risponde a «perché X vede o non vede questo?» indicando le concessioni che contano;
- dopo il salvataggio, conferma con **Annulla**.

Il motore (`prototype/src/auth/engine.ts`) è una **simulazione** per spiegare le regole. In produzione la stessa logica va in Postgres: policy RLS che richiamano una funzione `effective_right(person, object)`, applicata a tutte le tabelle, viste di ricerca, notifiche e allegati in storage. Le analytics vanno servite solo da viste aggregate con soglia minima.

## Design system (v2)

**Riferimenti:** l'impostazione desktop di Stripe (barra laterale chiara, contenuto su bianco, bordi sottili, ombre leggere, tipografia compatta, elenchi a righe sottili, etichette di stato tenui) e i componenti mobile del riferimento fornito: pillole, riquadri dei giorni, chat a bolle e banner contestuale. La palette di brand resta invariata.

| Token | Valore | Uso | Contrasto misurato |
|---|---|---|---|
| `--c-ink` | #242620 | Testo, pulsanti primari, selezione | 15,3:1 su bianco |
| `--c-ink-2` | #5C5F55 | Testo secondario | 6,5:1 su bianco, 6,1:1 su #F7F8F4 |
| `--c-control` | #8A8D82 | Bordi dei campi | 3,38:1 su bianco (≥3:1 richiesto) |
| `--c-hair` | #E4E5DF | Separatori e bordi di card (decorativi) | — |
| `--c-yellow` | #FFDB59 | **Solo superficie** con testo carbone: voce di navigazione attiva, riquadro data, etichetta «Azione richiesta», ruolo | 11,3:1 con carbone; **mai testo o icona su bianco (1,35:1)** |
| `--c-yellow-soft` | #FFF6D1 | Riquadri contestuali (decisioni, centro operativo, elemento selezionato) | 14,1:1 con carbone |
| `--c-canvas` / `--c-mineral` | #F7F8F4 / #F3F4F0 | Sfondo mobile, barra laterale, intestazioni di tabella | — |
| Stati | ok #1E6B3A su #E7F3EC · info #1F4E8C su #E8EEF8 · warn #7A4F00 su #FBF1DC · bad #B3261E su #FBEAE9 | Etichette a pillola, sempre con testo | da 5,6:1 a 7,1:1 |

- **Tipografia:** Inter (Google Fonts, con ripiego sul font di sistema), titoli 700 con interlinea stretta, testo di base 15–16px, cifre tabellari.
- **Superfici:** card bianche con bordo sottile e ombra a due livelli; dialoghi con ombra ampia e piede su sfondo tenue; angoli 8/12/16px, pillole per filtri, stati e scelte.
- **Icone:** [Lucide](https://lucide.dev), tratto 1,75, sempre decorative (`aria-hidden`) accanto a un testo.
- **Componenti nuovi:** striscia dei 7 giorni in Agenda (riquadri con punti per gli eventi e numero di eventi nel nome accessibile), chat a bolle con campo arrotondato e pulsante di invio circolare, riquadro data negli appuntamenti, centro operativo e primi passi compatti in Oggi.
- **Stati non affidati al colore:** voce attiva con sfondo e grassetto, filtri attivi con sfondo pieno e ✓, stati con testo, giorno corrente con bordo più spesso.
- **Target:** 44px minimi su ogni controllo.
- **Pulsanti:** volume leggero (gradiente verticale, luce interna in alto, bordo inferiore più scuro), stato premuto con spostamento di 1px, varianti primaria (carbone), secondaria (bianca), accento (gialla, solo con testo carbone) e fantasma. Etichette di ruolo e «Azione richiesta» con icona, bordo e luce interna.
- **Glassmorphism:** solo per elementi sopra il contenuto (barra in alto, barra di navigazione mobile fluttuante, barra laterale, schede in evidenza, dettaglio affiancato, toast, dialoghi), con opacità ≥ 0,72 su fondi chiari. Con `prefers-reduced-transparency: reduce` tutte le superfici diventano piene.
- **Movimento:** transizioni brevi solo con `prefers-reduced-motion: no-preference`.
- **Contrasto forzato:** regole `forced-colors` per mantenere distinguibili gli stati.

### Identità degli spazi, livelli e priorità (v2.2)

Problema emerso dalla revisione: circoli, gruppi e progetti apparivano tutti come testo uguale, i livelli territoriali non si leggevano e le priorità si riducevano a un'unica etichetta «Azione richiesta».

| Tipo | Segno | Colore | Significato |
|---|---|---|---|
| Territoriale (nazionale → comunale) | Quadrato arrotondato, icona istituzione | Carbone | La struttura; affiancato da **5 tacche di livello** |
| Circolo | Cerchio, icona casa | Giallo con bordo carbone | La sede locale (livello 5) |
| Gruppo | Esagono, icona persone | Blu #1F4E8C | Tematico e stabile, **trasversale** |
| Progetto | Goccia/etichetta, icona razzo | Viola #4F3A8F | Trasversale e a termine |

- Il segno compare ovunque c'è un contesto: Inbox, Agenda (anche nei filtri), Lavoro, dettaglio («Appare in»), ricerca, preferiti, albero della rete.
- In *Spazi* i miei spazi sono divisi in **Territorio / Circoli / Gruppi / Progetti**, ordinati per livello. La pagina di uno spazio mostra la **scala dei livelli** con link a quelli superiori.
- **Priorità a tre livelli, stessa regola ovunque:** *Urgente* (scade oggi o aspetta una tua decisione), *Importante* (menzione, assegnazione, invito o scadenza entro 3 giorni), *Da leggere*. L'Inbox è raggruppata in queste sezioni con titolo, conteggio e spiegazione; *Oggi* e *Lavoro* usano gli stessi badge. «Importante» evita il conflitto con lo stato dell'attività «Da fare».
- **Card mobile:** raggio 20px, ombra morbida a due livelli, separatori interni rientrati, tessera iniziale con l'icona del tipo di contenuto, orario degli eventi in pillola sopra il titolo.

### Nidificazione: gruppi locali e accesso alle risorse

Caso: il **Gruppo Grafica** del Circolo Navigli. Proposta, già nel prototipo (`#/spazi/g-grafica`):

1. **Il gruppo è ospitato da uno spazio** (`hostOrgId`): compare *sotto* il circolo nell'albero «Esplora la rete», nella scala dei livelli e nella colonna «Gruppi e progetti di questo spazio».
2. **L'appartenenza resta separata.** Si può stare nel gruppo senza essere iscritti al circolo: nel prototipo Davide viene dal Circolo NoLo. Essere nel circolo non porta automaticamente nel gruppo.
3. **Le risorse si collegano, non si ereditano.** Il circolo condivide con il gruppo ciò che serve, come il «Kit grafico del circolo», con un diritto preciso (qui *modifica*). La pagina del gruppo le elenca in «Risorse condivise con il gruppo» con il diritto a parole e lo spazio d'origine. Il lavoro interno del gruppo, come la locandina, resta del gruppo.
4. **Nessuna eredità dall'alto.** Chi coordina il comune o la provincia non vede il gruppo locale se non viene invitato. Lo verificano 4 test sul motore.

| Alternativa | Pro | Contro | Esito |
|---|---|---|---|
| Gruppo come sotto-livello territoriale (livello 6) | Semplice da disegnare | Mescola territorio e funzione; chi viene da fuori dovrebbe «iscriversi» al circolo | Scartata |
| Il gruppo eredita tutto ciò che vede il circolo | Zero configurazione | Viola default deny; un esterno vedrebbe il direttivo | Scartata |
| **Gruppo ospitato + risorse collegate esplicitamente** | Chiaro, revocabile, coerente col motore | Serve un passo per collegare le risorse: mitigato da B-19 (modelli di accesso) | **Proposta** |

### Modalità di ingresso, regole e modelli di accesso

Esigenza: una persona del nazionale o di un altro circolo deve poter lavorare nel Gruppo Grafica di un circolo; chi è già nella rete grafica di un livello superiore deve entrare senza attrito.

**Tre modalità di base** (per chi non rientra in una regola): *Aperto* (entra con un tocco), *Su richiesta* (decide chi coordina), *Solo su invito*.

**Regole di ingresso**, valutate prima della modalità. Ogni regola indica:
- **da dove arriva la persona**: uno spazio territoriale, con o senza sotto-livelli, oppure un gruppo;
- **il ruolo minimo** in quello spazio, per esempio «da volontari in su»;
- **l'effetto:**
  - *entra con un tocco*: vede «Entra nel gruppo» e sceglie lei;
  - *entra automaticamente*: è membro finché resta nello spazio d'origine. La membership è **derivata** e calcolata a ogni richiesta: se la persona esce dalla rete nazionale, esce anche dal gruppo locale. Una sospensione diretta prevale sempre sulla regola.

**Chi decide.** Le regole le stabilisce chi coordina il gruppo che *riceve* le persone. Un livello superiore non può imporle dall'alto: così resta valido il vincolo «nessuna eredità indiscriminata». Nel prototipo il Gruppo Grafica del circolo dice: «Chi fa parte della Rete Grafica nazionale entra automaticamente».

**Trasparenza.** La card «Come si entra» è visibile a tutti. Chi non è membro vede il suo caso: *Puoi entrare subito* (e perché), *Si entra su richiesta*, *Solo su invito*, *Richiesta in attesa*, *Partecipazione sospesa*.

**Sottogruppi.** Profondità massima 2. Il sottogruppo compare nella scala dei livelli e nell'albero sotto il gruppo genitore e non eredita contenuti. Alla creazione propone «Chi è nel gruppo genitore entra con un tocco».

**Modelli di accesso.** Sono pacchetti di risorse preparati da chi coordina lo spazio che le possiede, per esempio «Comunicazione del circolo». Prima di applicarli si vede un'anteprima per risorsa: *Nuovo accesso*, *Diritto aumentato* o *Già presente*; un diritto più alto non viene mai abbassato. Dopo l'applicazione c'è **Annulla**. Ogni risorsa collegata si può poi **scollegare** singolarmente.

| Alternativa per «entra automaticamente dai livelli superiori» | Pro | Contro | Esito |
|---|---|---|---|
| Il gruppo nazionale «spinge» i membri in tutti i gruppi locali | Zero configurazione locale | Eredità dall'alto; i circoli perdono il controllo | Scartata |
| Copia delle membership (job periodico) | Semplice da interrogare | Copie incoerenti, revoca in ritardo | Scartata |
| **Regola sul gruppo che riceve + membership derivata calcolata** | Revoca immediata, decisione locale, spiegabile | Richiede una funzione SQL efficiente (vista materializzata o indice per regola) | **Proposta** |

### Mappa della rete (`#/spazi/mappa`)

Uno schema ad albero dinamico di tutta la rete: territorio, circoli, gruppi ospitati e sottogruppi.

- **Apertura mirata.** È espanso solo il percorso verso i tuoi spazi; gli altri rami mostrano «+N» e si aprono con un tocco. Lo spazio selezionato è già in vista.
- **Leggibilità.** I nodi riprendono forme e colori dei segni (bordo carbone, giallo, blu, viola). I collegamenti cambiano tratto: pieno per il territorio, tratteggiato per i gruppi ospitati, puntinato per i sottogruppi. I tuoi spazi hanno un segno ✓ e la dicitura «ne fai parte», «coordini» o «automatico».
- **Controlli:**
  - ricerca, che evidenzia i nodi e porta in vista il primo risultato;
  - filtri «Gruppi e progetti» e «Solo i miei spazi»;
  - sovrapposizione **«Regole di ingresso»**, con frecce dagli spazi di provenienza ai gruppi (automatico o con un tocco);
  - zoom a pulsanti e «Adatta»;
  - «Espandi tutto» e «Fino al comunale».
- **Dettaglio.** Il pannello del nodo selezionato mostra persone, spazi sotto, gruppi ospitati, come si entra, il tuo stato e le regole, più il link allo spazio.
- **Accessibilità.** I nodi sono pulsanti HTML veri (selezione con `aria-pressed`, rami con `aria-expanded`). Lo zoom non richiede trascinamento o pizzico: c'è lo scorrimento nativo. Un link porta alla **vista a elenco**, che resta l'alternativa testuale completa.

### Collegamenti esterni (Drive, social, chat, riunioni)

Ogni spazio ha una sezione **Collegamenti**, in alto nella panoramica perché è la cosa che si cerca più spesso («dov'è la cartella?»).

- **Due gruppi, due domande:** *Strumenti di lavoro* (archivi e file, videochiamate, chat, moduli) e *Canali pubblici* (social, sito).
- **Riconoscimento dall'indirizzo:** basta incollare il link. Il servizio viene riconosciuto (Google Drive, Figma, Instagram, Telegram, Jitsi, Zoom, moduli…) e suggerisce titolo e pubblico. Niente loghi di marchi: il nome del servizio è scritto, l'icona è generica.
- **Un collegamento è un contenuto come gli altri:** ha proprietario e concessioni, passa dallo stesso motore di autorizzazione e dalle stesse RLS. Se lo stesso indirizzo esiste già in un altro spazio, il dialogo propone **«Mostra anche qui»**, che aggiunge una concessione invece di creare una copia.
- **Pubblico predefinito secondo il tipo:** i canali pubblici vanno a tutta la rete, il resto allo spazio.
- **Permessi esterni dichiarati:** per Drive, chat e moduli un avviso ricorda che ORA! decide chi *vede* il link, non chi può *aprire* il contenuto.
- **Sicurezza:** sono accettati solo indirizzi `http(s)`, controllati anche dal database; i link si aprono in una nuova scheda con `noopener noreferrer`.

Alternativa scartata: una sezione «Link» globale. Separa i link dal contesto e ne moltiplica le copie.

### Profilo personale (`#/profilo`)

Il profilo si raggiunge dall'avatar in alto a destra. Il pulsante «Demo» è ora separato.

- **Minimo indispensabile:** solo il nome è obbligatorio. Gli altri campi sono facoltativi:
  - pronomi e presentazione (massimo 280 caratteri);
  - competenze («come puoi dare una mano») e disponibilità;
  - telefono e canale di contatto preferito;
  - fino a 5 collegamenti personali.
- **Chi vede cosa, campo per campo:** chi condivide uno spazio con te, solo chi coordina i tuoi spazi, oppure solo tu. I valori predefiniti sono prudenti (telefono solo a chi coordina). Vale la stessa regola del motore: niente visibilità dall'alto. Chi chiede di entrare in un gruppo si mostra a chi lo coordina, così può decidere.
- **Anteprima «Come ti vedono»:** accanto al modulo su desktop, raggiungibile con un link su mobile. Elenca anche cosa *non* vedono.
- **Salvataggio esplicito:** una barra «Modifiche non salvate» resta in vista solo quando serve, con Annulla. Gli errori compaiono in un riepilogo che riceve il focus e porta ai campi.
- **Tutela dei dati:** nessun campo su opinioni, appartenenze esterne o salute. Le competenze servono a collaborare, non a profilare; le statistiche restano aggregate. Lato server la tabella `profiles` la legge solo il titolare, e gli altri passano da `profile_of()`, che non restituisce i campi non consentiti.

Alternativa scartata: un indicatore «profilo completo all'N%». Spinge a condividere più del necessario.

### Trova chi può aiutare (`#/spazi/aiuto`)

Serve a chi coordina quando deve trovare, per esempio, qualcuno che sappia fare grafica per l'assemblea. Si apre da tre punti: il centro operativo in *Oggi*, il pulsante «Trova aiuto» in *Spazi* e la scheda in cima a *Gestione* di ogni spazio, che parte già filtrata su quello spazio.

- **Perimetro stretto:** solo chi coordina direttamente uno spazio, e solo tra le persone attive in quello spazio, comprese quelle entrate per regola. Gli spazi sottostanti non sono inclusi, coerentemente con «niente eredità dall'alto». Chi coordina la provincia chiede a chi coordina i circoli.
- **Consenso:** compare solo chi rende visibili le competenze a chi coordina. Lo stesso vale per la disponibilità e il telefono.
- **Non è un elenco iscritti:** senza almeno una competenza scelta non c'è nessun risultato. La ricerca non si salva e non si esporta.
- **Risultati utili all'azione:**
  - le competenze che corrispondono, la disponibilità e in quale dei tuoi spazi si trova la persona, con «automatico tramite…» se è entrata per regola;
  - il canale di contatto preferito;
  - «Scrivi» e «Invita in [gruppo che coordini]». L'invito non aggiunge nessuno: decide la persona.
- **Stati:** se non hai scelto nulla, si spiega perché la ricerca parte da una competenza. Se non c'è nessun risultato compaiono suggerimenti concreti: togli la disponibilità, cerca in tutti i tuoi spazi, chiedi nella discussione. Chi non coordina vede una spiegazione e un'alternativa.
- **Su mobile** i filtri «Dove e quando» stanno in un riquadro apribile, così i risultati arrivano prima.

**Inviti (B-26).** Dalla ricerca si invita con un messaggio facoltativo, precompilato a partire dalla competenza cercata. L'invito:
- compare **una volta** nell'Inbox (priorità «Importante»), in *Oggi* e nella pagina del gruppo, sempre con Accetta e Rifiuta e con Annulla;
- non concede nulla finché non è accettato;
- non si duplica: se la persona ha già chiesto di entrare si risponde alla richiesta, non si invita;
- si chiude da solo se la persona entra per regola.

Chi coordina vede gli inviti aperti in *Gestione* e può ritirarli. Chi rifiuta non viene segnalato: l'invito risulta semplicemente non più aperto.

Alternativa scartata: una ricerca per competenza su tutta la rete. Sarebbe comoda, ma trasformerebbe i profili in un archivio interrogabile da chiunque abbia un ruolo, contro il principio di minimizzazione.

**Crea (B-17).** Un solo pulsante «Crea» nella barra in alto, sempre nello stesso posto, più «Crea qui» nella pagina di ogni spazio di cui si fa parte. Apre lo stesso modulo per discussione, evento, attività e documento.
- **Parte dal contesto.** «Dove lo pubblichi?» è già impostato sullo spazio da cui si arriva: lo spazio aperto, o lo spazio del contenuto aperto. Da *Agenda* il tipo proposto è «Evento», da *Lavoro* «Attività». Senza contesto si propone lo spazio **più piccolo** in cui si può creare quel tipo.
- **Mai «tutta la rete» per default.** Il pubblico iniziale è «Chi fa parte di [spazio]». I livelli sotto sono una scelta esplicita, con il numero di spazi coinvolti. «Solo io, per ora» crea una bozza.
- **Chi lo vedrà, prima di pubblicare.** Il riquadro dice quante persone circa, chi **non** lo vede (i livelli sopra, finché non si condivide) e chi riceve un avviso. Per gli eventi: compare nelle agende, nessuna notifica a tutti. Per le attività si avvisa solo la persona assegnata.
- **Limiti spiegati subito, non al salvataggio.** Lo spazio sta in cima al modulo. Se in quello spazio il ruolo non basta (un evento nel circolo pubblicato da chi è solo volontario), un avviso lo dice e offre due vie: «Proponilo come discussione» oppure «Scegli [uno spazio in cui puoi]».
- **Un solo oggetto.** Il contenuto nasce in uno spazio. Per mostrarlo altrove si usa «Condividi», senza copie.
- **Dopo la creazione** si apre la pagina del nuovo contenuto. Il messaggio di conferma ripete dove è nato e quante persone lo vedono, con **Annulla**.

Regola di creazione: le discussioni le apre chiunque faccia parte dello spazio; documenti e attività chi è almeno volontario/a; gli eventi chi è almeno collaboratore/trice. La regola vale nel database (`authz.can_create`, policy `objects_insert`, RPC `create_object`), non solo nell'interfaccia.

Alternative scartate:
- un modulo diverso per ogni tipo, in punti diversi: più passaggi e più cose da imparare;
- uno spazio scelto in fondo al modulo: il limite di ruolo emergeva solo al salvataggio, dopo aver compilato tutto (l'abbiamo provato nel prototipo);
- un default «tutti i miei spazi»: comodo, ma moltiplica il pubblico e le notifiche senza che nessuno l'abbia deciso.

**Chi ha accesso e perché (B-28).** Nella pagina di ogni spazio, chi coordina trova una terza scheda, **Accessi**, accanto a *Panoramica* e *Gestione*. *Gestione* resta il posto in cui si cambia qualcosa, *Accessi* quello in cui si capisce: separarli evita di allungare ancora una pagina già densa. L'ordine segue le domande reali, dalla più frequente:
1. **Perché una persona vede o non vede.** Si sceglie una persona e si legge:
   - come fa parte dello spazio: direttamente, automaticamente tramite un altro spazio, in attesa, invitata, sospesa o per niente;
   - contenuto per contenuto, il diritto che ha e la concessione che glielo dà.

   Anche «nessun accesso» viene spiegato. L'elenco delle persone si limita a chi fa parte dello spazio, a chi ha una richiesta o un invito aperti e a chi ha un accesso personale: non è una ricerca nella rete.
2. **Cosa dà accesso in questo spazio.** Quattro numeri e tre elenchi:
   - i contenuti nati qui, con le loro concessioni ed evidenziato ciò che esce dallo spazio;
   - quelli che arrivano da altri spazi;
   - le regole di ingresso.

   Ogni concessione e regola dice chi l'ha decisa e quando.
3. **Registro delle modifiche.** Una cronologia in sola lettura, filtrabile per condivisioni, persone, regole, contenuti e collegamenti. Ogni riga dice chi ha agito, cosa ha fatto e quando, con il link al contenuto se lo si può aprire.

Nella pagina di un contenuto, chi lo gestisce o coordina il suo spazio trova lo stesso schema in un riquadro chiuso, «Chi ha accesso e perché», sotto la descrizione: chiuso per non aggiungere rumore a chi deve solo leggere.

Regole di riservatezza:
- il registro lo legge solo chi coordina **direttamente** uno degli spazi coinvolti in una modifica; nessuna lettura dall'alto;
- nel database è scritto solo da trigger e non si modifica né si cancella;
- le spiegazioni sono funzioni riservate, non viste sui dati.

Alternative scartate:
- mettere tutto in *Gestione*: la pagina diventava troppo lunga e mescolava azioni e spiegazioni;
- un registro globale per chi coordina un livello alto: sarebbe una sorveglianza dall'alto, contraria al modello senza eredità.

**I tuoi dati (B-29).** Dal profilo, un collegamento porta a una pagina con tre parti, in ordine di frequenza: capire, scaricare, cancellare. L'azione irreversibile sta per ultima.
- **Cosa conserviamo e perché.** Tre frasi in chiaro sono sempre visibili, il resto si apre su richiesta (informativa a livelli):
  - in breve: cosa conserviamo, statistiche solo aggregate, niente profilazione né tracciamento;
  - nel dettaglio: una tabella *dato · perché · chi lo vede · per quanto* e i diritti, ciascuno con il punto in cui esercitarlo.

  Titolare del trattamento, responsabile della protezione dei dati (DPO) e basi giuridiche sono segnalati apertamente come **bozza** da completare: non fingiamo un'informativa che non c'è.
- **Scarica una copia.** Prima di scaricare si vede cosa contiene, con un conteggio per sezione. Due formati: una pagina da leggere o stampare, oppure JSON per portare i dati a un altro servizio (portabilità). Durante la preparazione c'è uno stato visibile; a file pronto il focus va al link per scaricarlo. La copia contiene i dati **della persona**: gli accessi personali di altre persone diventano «un'altra persona».
- **Cancella l'account.**
  - 30 giorni per ripensarci, durante i quali tutto funziona e l'annullamento è a un tocco. Un avviso compare in *Oggi* e nel profilo.
  - Prima di confermare si vede cosa si cancella (profilo, appartenenze, bozze private) e cosa resta senza nome: i messaggi, firmati «Persona che ha lasciato ORA!», e i contenuti condivisi, che passano a chi coordina lo spazio. Così le discussioni restano comprensibili e il lavoro comune non si perde.
  - Chi coordina uno spazio **da solo** non può cancellarsi finché non passa il coordinamento: lo spazio resterebbe senza nessuno che risponde. Il passaggio guidato è B-31.
  - Per confermare basta una casella, senza dover digitare una frase: meno fatica, stessa intenzionalità, perché c'è comunque il periodo di ripensamento.

Alternative scartate:
- cancellare subito: irreversibile per un errore;
- cancellare anche i contributi condivisi: romperebbe discussioni e attività di altre persone;
- un'esportazione «tutto ciò che vedi»: includerebbe dati di altre persone.

**Conversazioni dirette (B-30).** Non c'è una sezione «Messaggi»: una conversazione con una persona è **una riga dell'Inbox**, accanto a contenuti, inviti e richieste, con lo stesso «Fatto». Si apre dal profilo della persona («Scrivi» o «Apri la conversazione»), da «Trova chi può aiutare» e dall'Inbox. Esiste una sola conversazione per coppia di persone: «Scrivi» riapre quella esistente, non ne crea una nuova.
- **Si scrive solo a chi si può vedere.** Vale la stessa regola del profilo: chi condivide uno spazio con te, o coordina uno spazio in cui sei o chiedi di entrare. Senza questa condizione la pagina dice perché, senza rivelare nulla in più.
- **Ognuno decide chi può iniziare.** Nel profilo, alla voce *Messaggi diretti*, si sceglie tra «Chi condivide uno spazio con te», «Solo chi coordina i tuoi spazi» e «Nessuno». A chi ti ha già scritto puoi sempre rispondere.
- **Canale preferito rispettato.** Se la persona preferisce telefono o email, sopra la conversazione compare l'avviso, con il numero quando è visibile a chi scrive. Il messaggio resta possibile, ma la scelta è informata.
- **Una persona per volta.** Non si può scrivere a più persone insieme. Da «Trova chi può aiutare» si apre una conversazione per ogni persona, mai un invio a tutti i risultati. Sul server c'è un limite di 20 nuove conversazioni al giorno.
- **Blocca e segnala.** Le due azioni stanno in fondo alla conversazione, dopo «Qualcosa non va?»: sempre raggiungibili, ma lontane dal flusso normale.
  - Il blocco è immediato, con Annulla. Chi è bloccato non riceve avvisi: quando prova a scrivere legge lo stesso messaggio di chi non accetta conversazioni.
  - La segnalazione chiede un motivo. Si possono allegare gli ultimi messaggi (al massimo 10), aggiungere una nota e bloccare in un passo solo (attivo per impostazione).
  - Le segnalazioni le legge solo il **gruppo di garanzia**: nessun ruolo territoriale dà accesso alle segnalazioni o alle conversazioni. Chi è segnalato non vede la segnalazione.
  - Le persone bloccate si gestiscono dal profilo.

Alternative scartate:
- una sezione «Messaggi» separata: una sesta voce di navigazione e un secondo posto in cui controllare cosa è arrivato, contro l'Inbox unificata;
- chat di gruppo libere tra persone: duplicherebbero le discussioni degli spazi, che hanno già le loro regole di visibilità;
- conferma prima del blocco: il blocco è reversibile e ha Annulla, una conferma aggiungerebbe un passaggio senza ridurre il rischio;
- dire a chi è bloccato che lo è: esporrebbe chi blocca a pressioni o ritorsioni.

## Modelli di interazione standard (per ridurre il carico cognitivo)

| Situazione | Pattern scelto | Perché |
|---|---|---|
| Scelte esclusive (RSVP, preferenze) | Radio nativi stilizzati | Frecce e lettori di schermo funzionano senza ARIA aggiuntivo |
| Filtri combinabili | Pulsanti `aria-pressed` + spunta visibile | Stato annunciato e visibile anche senza colore |
| Gerarchia territoriale | Elenco annidato con pulsanti di espansione | Più robusto di `role=tree`, nessuna scorciatoia da imparare |
| Riordino o spostamento (futuro) | Select di stato o pulsanti «Sposta su/giù», mai solo drag and drop | Criterio 2.5.7 |
| Azioni reversibili | Esecuzione immediata + toast con **Annulla** | Meno conferme bloccanti, meno passaggi |
| Azioni distruttive o di ampia portata | Avviso inline prima di salvare, come nella verifica dei conflitti | Prevenzione degli errori senza un modale in più |
| Feedback | Live region `role=status` sempre presente; errori `role=alert` con «Riprova» | Esito annunciato senza spostare il focus |

## Effetto atteso sulla frizione (da validare con test)

| Compito | Prima (ipotesi su specifica non vincolata) | Proposta |
|---|---|---|
| Approvare una richiesta | Trovarla tra Home, Inbox o Lavoro, aprirla, approvare | Oggi → richiesta → **Approva** (2 tocchi da apertura app) |
| Vedere i miei eventi di tutti gli spazi | Cambiare spazio N volte | Agenda (1 tocco), filtri opzionali |
| Capire perché un collega non vede un documento | Chiedere a un amministratore | Condividi → «Controlla l'accesso» |
| Nuovo iscritto: orientarsi | Cercare l'onboarding in Spazi | Primi passi in Oggi, 4 passi con stato |
