# 5. Audit di accessibilità e piano di test

**Obiettivo: WCAG 2.2 AA. Stato: non dichiaro conformità.** Le verifiche automatiche sono superate, ma quelle manuali con tecnologie assistive reali **non sono ancora state eseguite**. Senza di esse la conformità non è dimostrata.

## Verifiche automatiche eseguite (5 dicembre 2026, Chromium headless)

| Verifica | Strumento | Ambito | Esito |
|---|---|---|---|
| Regole WCAG 2.0/2.1/2.2 A e AA + best practice | axe-core 4.14 via `@axe-core/playwright` (`tests/a11y.mjs`) | 4 persone × 14 percorsi × 2 viewport; 3 stati forzati × 3 viste × 2 viewport; dialoghi di condivisione, ricerca, modello di accesso, sottogruppo (con errore); modulo regola di ingresso; zoom 400% simulato | **278 controlli, 0 violazioni** (incluse le conversazioni dirette con invio vuoto, segnalazione senza motivo e inviata, persona bloccata e profilo di chi non accetta messaggi; «I tuoi dati» con informativa aperta, file pronto, conferma mancante, cancellazione in sospeso o bloccata e avviso in *Oggi*, la scheda «Accessi» con spiegazione e registro filtrato, il riquadro «Chi ha accesso e perché» di un contenuto, il modulo «Crea» con limite di ruolo, con errori e dopo la creazione, Inbox e pagina del gruppo con invito, dialogo di invito, «Trova chi può aiutare» con invito e senza risultati, la mappa della rete, il dialogo dei collegamenti con errore e il profilo con errori di convalida) |
| Reflow senza scorrimento orizzontale a 320 CSS px (1.4.10) | Script (scrollWidth vs clientWidth) | Stesse pagine a 320×640 e 320×200 | **0 overflow**. La tabella analytics scorre nel proprio contenitore, che è focalizzabile ed etichettato: eccezione ammessa per i dati tabellari. |
| Percorsi da tastiera | Playwright (`tests/keyboard.mjs`) | 1280px e 375px | **Superati**: skip link primo nel Tab, focus al titolo; `/` e Ctrl+K aprono la ricerca; Esc chiude; focus nel modale e mai sulla pagina sottostante; ritorno del focus al pulsante di apertura; esito annunciato nella live region; nessun elemento focalizzato coperto dalle barre fisse; «Entra nel gruppo» raggiungibile e attivabile con Invio, con Annulla dal toast; nella mappa Invio comprime un ramo e seleziona un nodo; un collegamento si aggiunge solo da tastiera, con il focus che parte dal campo indirizzo e torna nella pagina; nel profilo gli errori spostano il focus sul riepilogo, che porta al campo da correggere; in «Trova chi può aiutare» Spazio seleziona una competenza, il numero di risultati è annunciato e l'invito si invia con Invio, con il focus che parte dal messaggio; chi è invitato accetta dall'Inbox con Invio e la riga sparisce; da «I tuoi dati» il focus va al link del file pronto, la conferma mancante porta il focus alla casella con l'errore collegato e la cancellazione si annulla con Invio; dal profilo di una persona Invio apre la conversazione con il focus sul titolo del dettaglio, l'invio vuoto porta il focus al campo con l'errore, Tab e Invio inviano, la segnalazione senza motivo porta il focus alla prima scelta, a segnalazione inviata il focus va a «Chiudi», Esc chiude e blocca con il focus sull'avviso, «Sblocca» riapre la conversazione; nella scheda «Accessi» il focus va al titolo, la spiegazione di una persona compare nella regione annunciata, Invio apre le concessioni di un contenuto, i filtri del registro sono pulsanti con stato e il registro non contiene controlli; «Crea» si apre dalla barra con Invio, con il focus sul titolo e lo spazio della pagina già scelto, le frecce cambiano il tipo, Invio con errori porta al primo campo da correggere ed Esc riporta il focus al pulsante. |
| Autorizzazione lato database | `supabase/checks/run-local.sh` su PostgreSQL 16 | 140 controlli su funzioni, RLS e RPC (inclusi conversazioni dirette con blocco, segnalazione e limiti, esportazione e cancellazione dell'account, registro immutabile e spiegazioni, creazione, inviti, collegamenti, profili e ricerca per competenza) | **Superati** |
| Logica di autorizzazione | Vitest (`src/auth/engine.test.ts`) | 65 casi (inclusi chi può scrivere a chi, blocco che non si rivela e segnalazione con estratto limitato; esportazione senza dati altrui e impatto della cancellazione, spiegazione delle appartenenze e perimetro del registro, creazione di contenuti, inviti, nidificazione, regole di ingresso, revoca a cascata, visibilità del profilo, collegamenti, ricerca per competenza) | **Superati** |
| Contrasto dei token | Calcolo con la formula WCAG (tabella in `02-proposta.md`) | Coppie testo/sfondo e controlli/sfondo | Tutte ≥4,5:1 per il testo, ≥3:1 per i controlli; il giallo è escluso da testo e icone |

**Limiti delle verifiche automatiche.** axe ha restituito `color-contrast` come *incomplete* su alcuni nodi: testo su ombre, pseudo-elementi o sovrapposizioni, che non sa calcolare. Vanno controllati a mano. axe non verifica l'ordine logico, la qualità delle etichette, la comprensibilità degli annunci né l'uso reale con lettori di schermo.

Riproduzione:

```bash
cd prototype && npm install && npm test && npm run build
```

```bash
cd prototype && npm run preview
```

```bash
cd prototype && npm run test:a11y && node tests/keyboard.mjs
```

## Scelte progettuali per criterio

| Criterio | Implementazione nel prototipo |
|---|---|
| 1.3.1 Info e relazioni | Landmark (`header`, `nav` etichettata, `main`), titoli gerarchici per vista, `dl` per i dati dell'oggetto, `fieldset/legend` per i gruppi di scelte, tabella con `caption`, `th scope` |
| 1.4.1 Uso del colore | Stati con testo e icona; navigazione attiva con forma (barretta) oltre al colore; filtri con ✓. Tipi di spazio distinti da **forma** (quadrato, cerchio, esagono, goccia), icona ed etichetta testuale; livello territoriale con tacche più testo «Livello N di 5» per i lettori di schermo; priorità con icona e parola (Urgente, Importante, Da leggere) |
| 1.4.3 / 1.4.11 Contrasto | Token misurati; giallo solo come superficie |
| 1.4.10 Reflow | Layout fluido a 320px; barre non fisse con altezza utile < 480px |
| 1.4.12 Spaziatura del testo | Nessuna altezza fissa sui contenitori di testo (da verificare manualmente con bookmarklet) |
| 1.4.13 Contenuto al passaggio | Nessun tooltip informativo indispensabile |
| 2.1.1 Tastiera | Solo elementi nativi interattivi; nessun drag and drop |
| 2.2.1 Tempo regolabile | Toast di 8s con chiusura manuale e azione Annulla; l'informazione resta comunque visibile nello stato della pagina |
| 2.4.1 Salto blocchi | Skip link «Vai al contenuto» |
| 2.4.3 Ordine del focus / 2.4.7 Focus visibile | Ordine del DOM coerente; anello doppio bianco + carbone di 2px; nei campi bordo carbone + alone giallo (il carbone garantisce il contrasto) |
| 2.5.3 Etichetta nel nome | I riquadri dei giorni iniziano il nome accessibile con il testo visibile («sab 5 dicembre, 1 evento»); verificato da axe |
| 2.4.11 Focus non oscurato | `scroll-padding` pari alle barre fisse; test automatico |
| 2.5.7 Trascinamento | Nessuna interazione a trascinamento; cambi di stato tramite select |
| 2.5.8 Dimensione del target | Minimo 44×44px per tutti i controlli |
| 3.2.3 Navigazione coerente | Stesse 5 voci, stessa posizione su tutte le pagine |
| 3.3.1 / 3.3.3 Errori | `aria-invalid`, messaggio testuale collegato, suggerimento di correzione |
| 4.1.3 Messaggi di stato | Live region `role=status` sempre nel DOM; errori `role=alert`; conteggi dei filtri annunciati |
| Riduzione movimento | Animazioni solo con `prefers-reduced-motion: no-preference`; con `reduce` nessuno spostamento dei pulsanti premuti |
| Riduzione trasparenze | Con `prefers-reduced-transparency: reduce` vetro e sfocature diventano superfici piene. Il contrasto del testo sul vetro va verificato a mano: axe non lo calcola sopra `backdrop-filter` |
| Contrasto forzato | Regole `forced-colors: active` |

## Problemi noti e rischi aperti

| # | Problema | Gravità | Azione |
|---|---|---|---|
| A1 | Su desktop, con un elemento aperto, l'Inbox mostra due `h1` (elenco e dettaglio). Non è una violazione, ma può confondere la navigazione per titoli. Dal B-30 il focus va al titolo del dettaglio, non a quello dell'elenco. | Bassa | Valutare `h2` per il dettaglio in vista divisa dopo il test con lettori di schermo |
| A2 | Il focus sul titolo al cambio vista è programmatico: con alcuni lettori di schermo l'annuncio può essere doppio o assente | Media | Verificare con NVDA, VoiceOver e TalkBack; in alternativa annuncio in live region |
| A3 | I risultati di ricerca sono link semplici, non una combobox con frecce: più semplice e robusto, ma richiede Tab | Bassa | Raccogliere feedback; non introdurre una combobox ARIA senza test |
| A4 | Le «card cliccabili» usano un link esteso con `::after`: verificare la selezione del testo e la lettura con la navigazione per link | Bassa | Test manuale |
| A6 | I segni degli spazi sono decorativi (`aria-hidden`): il tipo è sempre nell'etichetta o nel testo vicino, ma in Inbox e Agenda solo il nome è letto, non il tipo | Bassa | Valutare con utenti di lettori di schermo se aggiungere il tipo al nome accessibile |
| A7 | La gestione dei gruppi usa radio, select e dialoghi nativi; la stima dell'effetto di una regola è in una regione `role=status`, da verificare con lettori di schermo per evitare annunci ripetuti a ogni modifica | Bassa | Test con NVDA e VoiceOver |
| A8 | Mappa della rete: i nodi sono in ordine gerarchico nel DOM, ma la relazione padre-figlio è espressa solo dalla posizione e dalle linee; l'elenco «Esplora la rete» resta l'alternativa strutturata | Media | Test con lettori di schermo; valutare `aria-level`/`aria-setsize` o un `role=tree` solo dopo test |
| A9 | Profilo: le competenze sono caselle di controllo con aspetto di «chip»; la visibilità di ogni campo è un `select` accanto all'etichetta. Il contatore della presentazione annuncia solo vicino al limite. Da verificare che l'ordine di lettura (etichetta → chi lo vede → campo) sia chiaro | Bassa | Test con NVDA, VoiceOver e TalkBack |
| A10 | I collegamenti esterni dichiarano «si apre in una nuova scheda» solo nel testo per lettori di schermo; visivamente c'è l'icona | Bassa | Verificare con utenti; in alternativa aprire nella stessa scheda |
| A11 | Modulo «Crea»: i tipi sono radio con aspetto di scheda (selezione indicata da bordo spesso e spunta, non solo dal colore); l'anteprima «Chi lo vedrà» è una regione `aria-live` che cambia con spazio, tipo e pubblico, non con il testo digitato. I campi data e ora sono nativi: la resa varia per browser e lingua | Media | Test con NVDA, VoiceOver e TalkBack; verificare i selettori nativi di data su iOS e Android |
| A12 | La spunta dei filtri attivi era generata da CSS ed entrava nel nome accessibile («✓ Regole»). Corretta con il testo alternativo vuoto di `content`; nei browser che non lo supportano la spunta può ancora essere letta | Bassa | Verificare con VoiceOver su Safari meno recenti; in alternativa un'icona `aria-hidden` |
| A13 | Scheda «Accessi»: la spiegazione di una persona è in una regione `aria-live` che può essere lunga; il registro è un elenco ordinato con data in `<time>` | Media | Test con NVDA e VoiceOver: valutare un annuncio breve («spiegazione aggiornata») e il focus sul risultato |
| A14 | «I tuoi dati»: in Chromium il download avviene tramite un link `download`; nell'artefatto incorporato il browser può bloccarlo. Il nome del file è annunciato nella regione di stato, non nel pulsante (reflow a 320 px) | Bassa | Verificare su iOS Safari e Android il download e l'apertura della pagina HTML |
| A15 | Conversazioni dirette: i messaggi sono un elenco ordinato; un messaggio in arrivo mentre la conversazione è aperta non è ancora annunciato (nel prototipo i messaggi non arrivano in tempo reale). La finestra di segnalazione ha due pulsanti «Chiudi» a esito inviato (X e pulsante in fondo) | Media | Con il tempo reale: annuncio in live region `polite`, limitato all'ultimo messaggio; test con NVDA, VoiceOver e TalkBack |
| A5 | Font di sistema: la resa di Android e Windows non è verificata visivamente | Bassa | Test su dispositivi reali |

## Piano di verifiche manuali (da eseguire, non ancora fatte)

| Area | Configurazione | Compiti | Criterio di superamento |
|---|---|---|---|
| Tastiera | Chrome, Firefox, Safari desktop | Per ogni persona: approvare, condividere con 2 destinatari e discendenti, rispondere a un evento, segnare Fatto e annullare | Tutto completabile senza mouse; focus sempre visibile e mai nascosto |
| Lettori di schermo | NVDA + Firefox, JAWS + Chrome, VoiceOver macOS + Safari, VoiceOver iOS, TalkBack Android | Stessi compiti; navigazione per titoli e landmark; ascolto degli annunci di toast, filtri e conflitti | Compito completato; ogni cambiamento di stato annunciato una volta, con testo comprensibile |
| Zoom e reflow | Zoom browser 200% e 400% a 1280px; testo al 200% su iOS/Android | Lettura e uso di Oggi, Inbox, dialogo Condividi | Nessuna perdita di contenuto o funzione; nessuno scorrimento orizzontale (salvo la tabella) |
| Spaziatura del testo | Bookmarklet text-spacing (1.4.12) | Tutte le viste | Nessun testo tagliato o sovrapposto |
| Contrasto | Colour Contrast Analyser sui nodi segnalati *incomplete* da axe; modalità ad alto contrasto di Windows | Stati, badge, toast, chip | ≥4,5:1 per il testo, ≥3:1 per i componenti; stati distinguibili in forced colors |
| Touch | iPhone SE (320pt), Android medio, tablet | Uso con una mano, pollice; VoiceOver/TalkBack con gesti | Target ≥44px; nessun tocco accidentale sulla barra in basso |
| Movimento | `prefers-reduced-motion: reduce` attivo | Aprire toast, espandere l'albero | Nessuna animazione |
| Cognitivo | 5 persone per profilo (B-15) | Compiti della proposta | Tasso di completamento ≥80%; nessun errore di contesto (pubblicazione nello spazio sbagliato) |
