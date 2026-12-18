# ORA! Workspace — variante proposta

Prototipo navigabile in React, TypeScript, Vite e Tailwind CSS, con dati **esclusivamente sintetici** e un'API simulata. Nessun backend, nessun dato reale.

```bash
npm install
npm run dev
```

All'apertura si sceglie un profilo dimostrativo (Giulia, Marco, Sara, Luca). Il pulsante **Demo** in alto permette di cambiare profilo, simulare rete lenta ed errori, ripristinare i dati. I dati modificati restano nella scheda del browser (sessionStorage).

## Test

```bash
npm run build && npm run preview
```

In un secondo terminale:

```bash
npm run test:e2e
```

Richiede Playwright con Chromium installato a livello di sistema. Il rapporto finisce in `test-results/report.json`.

Documentazione della proposta: [`../docs`](../docs).
