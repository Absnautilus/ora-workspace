// Verifiche AUTOMATICHE di accessibilità (axe-core) e di reflow a 320 CSS px.
// Non sostituiscono le verifiche manuali descritte in docs/review/05-accessibilita.md.
// Uso: npm run build && npm run preview (in un altro terminale) && npm run test:a11y
import { createRequire } from 'node:module';
import { AxeBuilder } from '@axe-core/playwright';
import { mkdirSync, writeFileSync } from 'node:fs';

// Playwright va usato nella versione già installata nel sistema (NODE_PATH), non reinstallato.
const { chromium } = createRequire(import.meta.url)('playwright');

const BASE = process.env.BASE_URL ?? 'http://localhost:4173/';
const SHOTS = process.env.SHOTS; // cartella opzionale per gli screenshot
const personas = ['p-giulia', 'p-marco', 'p-sara', 'p-luca'];
const routes = ['#/oggi', '#/inbox', '#/agenda', '#/lavoro', '#/spazi', '#/agenda/ev-pulizia', '#/lavoro/at-volantini', '#/spazi/prov-mi/gestione', '#/inbox/doc-sala', '#/lavoro/ev-torino', '#/spazi/circ-navigli', '#/spazi/g-grafica', '#/spazi/g-grafica-social', '#/spazi/g-grafica/gestione', '#/spazi/mappa', '#/profilo', '#/profilo/p-davide', '#/profilo/p-sconosciuta', '#/spazi/aiuto', '#/spazi/g-grafica/accessi', '#/spazi/prov-mi/accessi', '#/profilo/dati', '#/inbox/dm/p-luca', '#/profilo/p-luca'];
const states = ['caricamento', 'errore', 'vuoto'];
const viewports = [{ w: 320, h: 640, name: 'mobile320' }, { w: 1280, h: 800, name: 'desktop' }];
const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'];

const results = [];
let failures = 0;
const browser = await chromium.launch();

async function check(page, label) {
  const axe = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  const v = axe.violations.map((x) => ({ id: x.id, impact: x.impact, nodes: x.nodes.length, target: x.nodes[0]?.target }));
  const bad = v.length > 0 || overflow > 0;
  if (bad) failures++;
  results.push({ label, violations: v, horizontalOverflowPx: overflow, incomplete: axe.incomplete.map((x) => x.id) });
  console.log(`${bad ? '✗' : '✓'} ${label}${v.length ? ' — ' + v.map((x) => `${x.id}(${x.nodes})`).join(', ') : ''}${overflow > 0 ? ` — overflow ${overflow}px` : ''}`);
}

for (const vp of viewports) {
  const ctx = await browser.newContext({ viewport: { width: vp.w, height: vp.h } });
  const page = await ctx.newPage();
  for (const p of personas) {
    for (const r of routes) {
      await page.goto(`${BASE}?persona=${p}${r}`);
      await page.waitForSelector('main h1 >> visible=true');
      await check(page, `${vp.name} ${p} ${r}`);
      if (SHOTS) {
        mkdirSync(SHOTS, { recursive: true });
        await page.screenshot({ path: `${SHOTS}/${vp.name}-${p}-${r.replace(/[#/]/g, '_')}.png`, fullPage: true });
      }
    }
  }
  for (const s of states) {
    for (const r of ['#/oggi', '#/inbox', '#/agenda']) {
      await page.goto(`${BASE}?persona=p-marco&stato=${s}${r}`);
      await page.waitForSelector('main h1 >> visible=true');
      await check(page, `${vp.name} stato=${s} ${r}`);
    }
  }
  // Dialoghi
  await page.goto(`${BASE}?persona=p-sara#/lavoro/doc-sala`);
  await page.waitForSelector('main h1 >> visible=true');
  await page.getByRole('button', { name: 'Condividi' }).click();
  await page.getByLabel('Aggiungi organizzazioni, gruppi o persone').fill('Lombardia');
  await page.getByRole('button', { name: /ORA! Lombardia/ }).click();
  await check(page, `${vp.name} dialogo condivisione`);
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/${vp.name}-share.png`, fullPage: false });
  await page.keyboard.press('Escape');
  await page.keyboard.press('Control+k');
  await page.getByLabel(/Cerca in eventi/).fill('parco');
  await check(page, `${vp.name} dialogo ricerca`);
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/${vp.name}-search.png`, fullPage: false });
  await page.keyboard.press('Escape');
  // Gestione del gruppo: modulo regola e modello di accesso
  await page.goto(`${BASE}?persona=p-luca#/spazi/g-grafica/gestione`);
  await page.waitForSelector('main h1 >> visible=true');
  await page.getByRole('button', { name: 'Aggiungi una regola' }).click();
  await page.selectOption('#rf-src', 'com-mi');
  await page.getByText('Entrano automaticamente').click();
  await check(page, `${vp.name} modulo regola di ingresso`);
  await page.getByRole('button', { name: 'Applica un modello di accesso' }).click();
  await check(page, `${vp.name} dialogo modello di accesso`);
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Crea un sottogruppo' }).click();
  await page.getByRole('button', { name: 'Crea il sottogruppo' }).click();
  await check(page, `${vp.name} dialogo sottogruppo con errore`);
  await page.keyboard.press('Escape');
  // Mappa: regole visibili, tutto espanso, ricerca attiva
  await page.goto(`${BASE}?persona=p-sara#/spazi/mappa`);
  await page.waitForSelector('main h1 >> visible=true');
  if (!(await page.getByLabel('Regole di ingresso').isVisible())) await page.getByText('Filtri e vista').click();
  await page.getByLabel('Regole di ingresso').check();
  await page.getByRole('button', { name: 'Espandi tutto' }).click();
  await page.getByLabel('Trova uno spazio nella mappa').fill('grafica');
  await check(page, `${vp.name} mappa con regole e ricerca`);
  // Collegamenti: dialogo con servizio riconosciuto e avviso sui permessi esterni, poi con errore
  await page.goto(`${BASE}?persona=p-luca#/spazi/g-grafica`);
  await page.waitForSelector('main h1 >> visible=true');
  await page.locator('main').getByRole('button', { name: 'Aggiungi', exact: true }).click();
  await page.getByRole('textbox', { name: 'Indirizzo' }).fill('drive.google.com/drive/folders/esempio');
  await check(page, `${vp.name} dialogo collegamento riconosciuto`);
  await page.getByRole('textbox', { name: 'Indirizzo' }).fill('javascript:alert(1)');
  await page.locator('dialog').getByRole('button', { name: 'Aggiungi', exact: true }).click();
  await check(page, `${vp.name} dialogo collegamento con errore`);
  await page.keyboard.press('Escape');
  // Inbox di chi è invitato e pagina del gruppo con l'invito
  await page.goto(`${BASE}?persona=p-giulia#/inbox`);
  await page.waitForSelector('main h1 >> visible=true');
  await check(page, `${vp.name} inbox con invito`);
  await page.goto(`${BASE}?persona=p-giulia#/spazi/g-grafica`);
  await page.waitForSelector('main h1 >> visible=true');
  await check(page, `${vp.name} gruppo con invito`);
  // Profilo: modifiche non salvate ed errori di convalida
  await page.goto(`${BASE}?persona=p-giulia#/profilo`);
  await page.waitForSelector('main h1 >> visible=true');
  await page.getByLabel('Nome visualizzato').fill('G');
  await page.getByRole('textbox', { name: /^Telefono/ }).fill('abc');
  await page.getByRole('button', { name: 'Salva', exact: true }).click();
  await check(page, `${vp.name} profilo con errori`);
  // Trova chi può aiutare: risultati, nessun risultato, invito inviato
  await page.goto(`${BASE}?persona=p-luca#/spazi/aiuto`);
  await page.waitForSelector('main h1 >> visible=true');
  await page.getByLabel('Fotografia', { exact: true }).check();
  await check(page, `${vp.name} trova aiuto con invito in attesa`);
  await page.getByRole('button', { name: /^Ritira l’invito/ }).click();
  await page.getByRole('button', { name: /^Invita Giulia/ }).click();
  await check(page, `${vp.name} dialogo invito`);
  await page.getByRole('button', { name: 'Invia l’invito' }).click();
  await page.getByLabel('Informatica', { exact: true }).check();
  await page.getByLabel('Fotografia', { exact: true }).uncheck();
  await check(page, `${vp.name} trova aiuto senza risultati`);
  // Chi ha accesso e perché (B-28): spiegazione di una persona, dettagli aperti, filtro del registro, pannello del contenuto
  await page.goto(`${BASE}?persona=p-luca#/spazi/g-grafica/accessi`);
  await page.waitForSelector('main h1 >> visible=true');
  await page.getByLabel('Persona', { exact: true }).selectOption({ label: 'Sara Conti' });
  await page.locator('.item-access summary').first().click();
  await page.getByRole('button', { name: 'Persone', exact: true }).click();
  await check(page, `${vp.name} accessi con spiegazione e registro filtrato`);
  await page.goto(`${BASE}?persona=p-luca#/lavoro/doc-kit`);
  await page.waitForSelector('main h1 >> visible=true');
  await page.getByText('Chi ha accesso e perché').click();
  await page.getByLabel('Persona', { exact: true }).selectOption({ label: 'Giulia Ferri' });
  await check(page, `${vp.name} contenuto: chi ha accesso e perché`);
  // I tuoi dati (B-29): informativa aperta, file pronto, conferma mancante, cancellazione in sospeso
  await page.goto(`${BASE}?persona=p-marco#/profilo/dati`);
  await page.waitForSelector('main h1 >> visible=true');
  await page.getByText('Leggi l’informativa completa').click();
  await page.getByRole('button', { name: 'Prepara il file' }).click();
  await page.waitForSelector('a[download]');
  await page.getByRole('button', { name: 'Richiedi la cancellazione' }).click();
  await check(page, `${vp.name} dati: informativa, file pronto, conferma mancante`);
  await page.getByLabel(/Ho capito/).check();
  await page.getByRole('button', { name: 'Richiedi la cancellazione' }).click();
  await page.getByRole('button', { name: 'Chiudi notifica' }).click();
  await check(page, `${vp.name} dati: cancellazione in sospeso`);
  await page.goto(`${BASE}?persona=p-marco#/oggi`);
  await page.waitForSelector('.deletion-banner');
  await check(page, `${vp.name} dati: avviso di cancellazione in Oggi`);
  await page.goto(`${BASE}?persona=p-luca#/profilo/dati`);
  await page.waitForSelector('main h1 >> visible=true');
  await check(page, `${vp.name} dati: cancellazione bloccata per chi coordina da solo`);
  // Conversazioni dirette (B-30): messaggio vuoto, segnalazione con errore e inviata, blocco, impostazioni
  await page.goto(`${BASE}?persona=p-marco#/inbox/dm/p-luca`);
  await page.waitForSelector('main h1 >> visible=true');
  await page.getByRole('button', { name: 'Invia messaggio' }).click();
  await check(page, `${vp.name} messaggi: invio vuoto`);
  await page.getByRole('button', { name: /^Segnala/ }).click();
  await page.getByRole('button', { name: 'Invia la segnalazione' }).click();
  await check(page, `${vp.name} messaggi: segnalazione senza motivo`);
  await page.getByText('Messaggi indesiderati o ripetuti').click();
  await page.getByRole('button', { name: 'Invia la segnalazione' }).click();
  await check(page, `${vp.name} messaggi: segnalazione inviata`);
  await page.locator('dialog[open] .modal-foot').getByRole('button', { name: 'Chiudi' }).click();
  await page.waitForSelector('.dm-detail .notice');
  await check(page, `${vp.name} messaggi: persona bloccata`);
  await page.goto(`${BASE}?persona=p-marco#/profilo/p-davide`);
  await page.waitForSelector('main h1 >> visible=true');
  await check(page, `${vp.name} messaggi: chi non accetta, spiegato nel profilo`);
  // Crea (B-17): limite di ruolo, errori di convalida, contenuto creato
  await page.goto(`${BASE}?persona=p-marco#/spazi/circ-navigli`);
  await page.waitForSelector('main h1 >> visible=true');
  await page.getByRole('button', { name: 'Crea qui' }).click();
  await page.getByRole('radio', { name: /^Evento/ }).check();
  await check(page, `${vp.name} crea: ruolo insufficiente`);
  await page.getByRole('button', { name: /^Pubblica in/ }).click();
  await check(page, `${vp.name} crea: errori`);
  await page.getByRole('button', { name: 'Scegli Gruppo Grafica' }).click();
  await page.getByLabel('Titolo').fill('Riunione grafica');
  await page.getByLabel('Giorno').fill('2026-12-12');
  await page.getByLabel('Luogo').fill('Online');
  await page.getByRole('radio', { name: /^Attività/ }).check();
  await check(page, `${vp.name} crea: attività`);
  await page.getByRole('textbox', { name: 'Scadenza' }).fill('2026-12-12');
  await page.getByRole('button', { name: /^Pubblica in/ }).click();
  await page.waitForSelector('main h1 >> visible=true');
  await check(page, `${vp.name} crea: attività creata`);
  await ctx.close();
}

// Zoom 400% simulato: 1280px / 4 = 320 x 200 CSS px
{
  const ctx = await browser.newContext({ viewport: { width: 320, height: 200 } });
  const page = await ctx.newPage();
  for (const r of ['#/oggi', '#/inbox', '#/agenda/ev-pulizia', '#/spazi/g-grafica', '#/spazi/mappa', '#/profilo', '#/spazi/aiuto', '#/spazi/g-grafica/accessi', '#/profilo/dati', '#/inbox/dm/p-luca']) {
    await page.goto(`${BASE}?persona=${r.endsWith('accessi') ? 'p-luca' : 'p-marco'}${r}`);
    await page.waitForSelector('main h1 >> visible=true');
    await check(page, `zoom400 ${r}`);
  }
  await ctx.close();
}

await browser.close();
mkdirSync('tests/report', { recursive: true });
writeFileSync('tests/report/a11y.json', JSON.stringify(results, null, 2));
console.log(`\n${results.length} controlli, ${failures} con problemi. Report: tests/report/a11y.json`);
process.exit(failures ? 1 : 0);
