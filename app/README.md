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

## Movimento e superfici

- Icone: Lucide (`lucide-react`), mappate su nomi di dominio in `src/ui/Icon.tsx`.
- Transizioni brevi (160–280 ms) su hover, focus e pressione; entrata morbida
  al cambio di sezione, finestre che salgono dal basso su telefono, conferme
  che compaiono dal basso. Con "riduci movimento" tutto si azzera.
- Variante **vetro** (proposta, attiva di default, confrontabile in Demo →
  Stile delle superfici): solo barra superiore, dock di navigazione su
  telefono, finestre e conferme. Opacità minima 84% per tenere il contrasto
  anche nel caso peggiore; fondo pieno se il browser non supporta
  `backdrop-filter`, con "riduci trasparenza" e in alto contrasto.
