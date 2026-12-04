# ORA! Workspace — mandato per Claude Code

## Prima di implementare
Esamina criticamente il prodotto esistente: codice, mockup, navigazione, flussi, componenti e documentazione. Non limitarti a eseguire le specifiche né a riprodurre il mockup. Formula una tua proposta autonoma di UI/UX, motivata da evidenze osservabili nel prodotto. Se manca un artefatto, dichiaralo e non fingere di averlo esaminato.

**Obiettivo prioritario: ridurre frizione, fatica cognitiva e operativa, numero di passaggi, duplicazioni e rumore informativo.** Non confondere semplicità con eliminazione di funzionalità essenziali. Progetta mobile-first, con ottima operatività desktop.

## Deliverable della review
1. Analisi dei flussi attuali, problemi e punti di forza; indica evidenze e file interessati.
2. Proposta autonoma di architettura informativa, navigazione e design system; confronta alternative e trade-off.
3. Prototipo della tua proposta, con dati fittizi, per nuovo iscritto, collaboratore e coordinatore; includi stati vuoti, errori, caricamento e successo.
4. Backlog prioritizzato per impatto sulla frizione, rischio e sforzo; criteri di accettazione verificabili.
5. Audit accessibilità e piano di test: tastiera, focus, lettori di schermo, contrasto, zoom/reflow, touch, reduced motion. Distingui verifiche automatiche e manuali; non dichiarare conformità non dimostrata.

Prima di modifiche strutturali o irreversibili, presenta la proposta e chiedi approvazione. Puoi creare una variante isolata su un branch per confrontarla. Non distribuire in produzione senza approvazione.

## Requisiti vincolanti
- Organizzazioni territoriali gerarchiche e configurabili: nazionale, regionale, provinciale, comunale e circoli.
- Account unico con membership multiple e ruoli indipendenti; gruppi funzionali e progetti trasversali.
- Visibilità multidestinatario additiva: selezione simultanea di organizzazioni, gruppi e persone, con diritti differenziati e inclusione facoltativa dei discendenti. Nessuna eredità indiscriminata dall'alto.
- Motore centralizzato di autorizzazione lato server/database, applicato anche a chat, ricerca, calendario, allegati, notifiche e analytics. Default deny. Revoca dinamica e verifica dei conflitti. Nessuna sicurezza affidata al frontend.
- Calendario federato, chat contestuali, onboarding, analytics operative aggregate, attività e collaborazione intergruppo.
- Un oggetto, molteplici contesti: evitare copie incoerenti e notifiche duplicate.
- WCAG 2.2 AA come obiettivo vincolante: semantica, etichette, contrasto, focus visibile e non oscurato, accesso completo da tastiera, alternative al drag and drop, target touch preferibilmente 44px, reflow a 320 CSS px, riduzione movimento, feedback accessibili. Non usare solo colore per comunicare stati.
- Tutela dei dati: solo dati sintetici nel prototipo; niente dati reali di iscritti, segreti o credenziali nel repository. Analytics non orientate a profilazione politica individuale.

## Direzione attuale (rivedibile)
Rete civica: giallo caldo #FFDB59 (approssimazione), carbone #242620, bianco minerale #F3F4F0, superfici bianche; nodi e geometrie concentriche usati con moderazione. Evita estetica SaaS anonima e decorazioni invasive.
Cinque sezioni: Home, Inbox, Agenda, Lavoro, Spazi. Home personale orientata alle priorità, Inbox unificata, ricerca globale, preferiti, pagine organizzative contestuali e centro operativo. Progressive disclosure senza nascondere azioni essenziali.
Stack preferito: React + TypeScript + Vite; backend futuro Supabase, deploy futuro Vercel. Il mockup non è un vincolo estetico: proponi alternative migliori se giustificate.
