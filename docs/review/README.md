# Review UX/UI indipendente — ORA! Workspace

Variante isolata sul branch `claude/tender-gates-tco1qe`. **Nessun deploy effettuato.** Le scelte strutturali (sezione «Oggi», regole di proprietà delle superfici, modello di condivisione) sono **proposte in attesa di approvazione**.

1. [Analisi dello stato attuale](01-analisi.md): il repository contiene solo specifiche, nessun mockup né codice.
2. [Proposta: architettura, navigazione, design system](02-proposta.md)
3. [Prototipo](03-prototipo.md): `prototype/`, dati sintetici, tre persone, tutti gli stati.
4. [Backlog prioritizzato](04-backlog.md)
5. [Audit di accessibilità e piano di test](05-accessibilita.md)

## Decisioni su cui serve la tua approvazione

- Rinominare «Home» in **Oggi**, con il limite di 3 priorità.
- **Pagina canonica unica** per oggetto: eventi in Agenda, il resto in Lavoro.
- **Centro operativo** come card in Oggi + «Gestione» dentro lo spazio, invece di una sesta sezione.
- **Nessun selettore globale di contesto**: il contesto si mostra sul singolo oggetto.
- **Giallo solo come superficie**, mai come testo o icona su fondo chiaro.
- Default delle notifiche: **solo ciò che richiede azione**.
