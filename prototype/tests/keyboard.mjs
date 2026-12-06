// Percorsi da tastiera automatizzati (complementari ai test manuali).
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');

const BASE = process.env.BASE_URL ?? 'http://localhost:4173/';
const browser = await chromium.launch();
let failed = 0;
const ok = (cond, msg, info = '') => { console.log(`${cond ? '✓' : '✗'} ${msg}${!cond && info ? ` — ${info}` : ''}`); if (!cond) failed++; };
// Dopo un cambio di vista l'app sposta il focus sul titolo al fotogramma successivo: aspettiamo che sia avvenuto.
const settle = (page) => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))));
const active = (page) => page.evaluate(() => {
  const a = document.activeElement;
  return { tag: a?.tagName, text: (a?.getAttribute('aria-label') || a?.textContent || '').trim().slice(0, 60) };
});

for (const vp of [{ width: 1280, height: 800 }, { width: 375, height: 667 }]) {
  const page = await browser.newPage({ viewport: vp });
  const tag = `[${vp.width}px]`;
  await page.goto(`${BASE}?persona=p-sara#/oggi`);
  await page.waitForSelector('main h1 >> visible=true');
  await settle(page);

  await page.keyboard.press('Tab');
  ok((await active(page)).text === 'Vai al contenuto', `${tag} il primo Tab raggiunge lo skip link`);
  await page.keyboard.press('Enter');
  ok((await active(page)).tag === 'H1', `${tag} lo skip link porta il focus al titolo della pagina`);

  await page.keyboard.press('/');
  ok(await page.locator('dialog[open]').count() === 1, `${tag} «/» apre la ricerca`);
  await page.keyboard.type('sala');
  ok(await page.locator('dialog[open]').getByRole('link', { name: /Richiesta sala civica/ }).count() === 1, `${tag} la ricerca trova un contenuto autorizzato`);
  await page.keyboard.press('Control+a');
  await page.keyboard.type('direttivo');
  ok(await page.locator('dialog[open]').getByRole('link', { name: /Direttivo/ }).count() === 0, `${tag} la ricerca non mostra contenuti non autorizzati`);
  await page.keyboard.press('Escape');
  ok(await page.locator('dialog[open]').count() === 0, `${tag} Esc chiude la ricerca`);

  // Approvazione e condivisione con sola tastiera
  await page.goto(`${BASE}?persona=p-sara#/lavoro/doc-sala`);
  await page.waitForSelector('main h1 >> visible=true');
  await settle(page);
  const share = page.getByRole('button', { name: 'Condividi' });
  await share.focus();
  await page.keyboard.press('Enter');
  ok(await page.locator('dialog[open]').count() === 1, `${tag} Invio apre il dialogo di condivisione`);
  const inDialog = await page.evaluate(() => !!document.activeElement?.closest('dialog'));
  ok(inDialog, `${tag} il focus entra nel dialogo`);
  // Il dialogo modale nativo rende inerte la pagina: il focus può uscire solo verso l'interfaccia del browser (body).
  let escaped = 0;
  for (let i = 0; i < 40; i++) {
    await page.keyboard.press('Tab');
    escaped += await page.evaluate(() => (document.activeElement && document.activeElement !== document.body && !document.activeElement.closest('dialog') ? 1 : 0));
  }
  ok(escaped === 0, `${tag} il focus non raggiunge mai la pagina sotto il dialogo modale`);
  // Torna dentro il dialogo (limite di sicurezza: il test non deve mai bloccarsi).
  for (let i = 0; i < 60 && !(await page.evaluate(() => !!document.activeElement?.closest('dialog'))); i++) await page.keyboard.press('Tab');
  await page.keyboard.press('Escape');
  // Attende la chiusura effettiva del dialogo prima di continuare (evita esiti dipendenti dai tempi).
  for (let i = 0; i < 3 && await page.locator('dialog[open]').count(); i++) { await page.waitForTimeout(100); if (await page.locator('dialog[open]').count()) await page.keyboard.press('Escape'); }
  await settle(page);
  const back = await active(page);
  ok(back.text.includes('Condividi'), `${tag} alla chiusura il focus torna al pulsante Condividi`, JSON.stringify(back));

  const approve = page.getByRole('button', { name: 'Approva' });
  await approve.focus();
  await page.keyboard.press('Enter');
  const announced = await page.waitForFunction(() => document.querySelector('.toast-region')?.textContent.includes('Richiesta approvata'), null, { timeout: 3000 }).then(() => true, () => false);
  ok(announced, `${tag} l’esito dell’approvazione è annunciato nella live region`, await page.evaluate(() => (document.querySelector('.toast-region')?.textContent ?? '') + ' / attivo: ' + document.activeElement?.outerHTML.slice(0, 100)));

  // Focus non oscurato dalle barre fisse (WCAG 2.4.11)
  await page.goto(`${BASE}?persona=p-marco#/agenda`);
  await page.waitForSelector('main h1 >> visible=true');
  await settle(page);
  let obscured = 0;
  for (let i = 0; i < 25; i++) {
    await page.keyboard.press('Tab');
    obscured += await page.evaluate(() => {
      const a = document.activeElement;
      if (!a || a === document.body || a.closest('.topbar, .mainnav, .skip-link')) return 0;
      const r = a.getBoundingClientRect();
      const nav = document.querySelector('.mainnav').getBoundingClientRect();
      const top = document.querySelector('.topbar').getBoundingClientRect();
      const coveredByNav = getComputedStyle(document.querySelector('.mainnav')).position === 'fixed' && r.top >= nav.top;
      const coveredByTop = r.bottom <= top.bottom;
      return coveredByNav || coveredByTop ? 1 : 0;
    });
  }
  ok(obscured === 0, `${tag} nessun elemento focalizzato completamente coperto dalle barre (${obscured})`);

  // Ingresso con un tocco in un sottogruppo, poi Annulla dal toast
  await page.goto(`${BASE}?persona=p-marco#/spazi/g-grafica-social`);
  await page.waitForSelector('main h1 >> visible=true');
  await settle(page);
  let found = false;
  for (let i = 0; i < 40 && !found; i++) {
    await page.keyboard.press('Tab');
    found = (await active(page)).text.includes('Entra nel gruppo');
  }
  ok(found, `${tag} «Entra nel gruppo» raggiungibile con Tab`);
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => document.querySelector('[role=status]')?.textContent?.includes('Ora fai parte'));
  ok(await page.getByText('Ne fai parte').count() > 0, `${tag} dopo Invio la persona risulta membro`);
  await page.getByRole('button', { name: /Annulla/ }).first().click();
  await page.waitForSelector('text=Puoi entrare subito');
  ok(true, `${tag} Annulla riporta allo stato precedente`);

  // Mappa della rete: comprimere un ramo e selezionare un nodo solo con la tastiera
  await page.goto(`${BASE}?persona=p-sara#/spazi/mappa`);
  await page.waitForSelector('main h1 >> visible=true');
  await settle(page);
  const toggleBtn = page.getByRole('button', { name: 'Comprimi ORA! Lombardia' });
  await toggleBtn.focus();
  await page.keyboard.press('Enter');
  ok(await page.getByRole('button', { name: 'Espandi ORA! Lombardia' }).getAttribute('aria-expanded') === 'false', `${tag} mappa: Invio comprime un ramo (aria-expanded)`);
  await page.getByRole('button', { name: 'Espandi ORA! Lombardia' }).press('Enter');
  const node = page.getByRole('button', { name: /^Gruppo Ambiente Gruppo/ });
  await node.focus();
  await page.keyboard.press('Enter');
  ok(await node.getAttribute('aria-pressed') === 'true' && await page.locator('#md-h').textContent() === 'Gruppo Ambiente', `${tag} mappa: Invio seleziona il nodo e aggiorna il dettaglio`);

  // Collegamento: aggiunto solo con la tastiera, poi annullato dal toast
  await page.goto(`${BASE}?persona=p-luca#/spazi/g-grafica`);
  await page.waitForSelector('main h1 >> visible=true');
  await settle(page);
  await page.locator('main').getByRole('button', { name: 'Aggiungi', exact: true }).focus();
  await page.keyboard.press('Enter');
  await page.waitForSelector('dialog[open]');
  ok((await active(page)).text === '' && await page.evaluate(() => document.activeElement?.getAttribute('type')) === 'url', `${tag} collegamento: il focus parte dal campo indirizzo`);
  await page.keyboard.type('https://meet.jit.si/esempio-prova');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => document.querySelector('[role=status]')?.textContent?.includes('aggiunto'));
  ok(await page.getByText('Stanza per le riunioni').count() > 0, `${tag} collegamento: Invio invia il modulo e il collegamento compare`);
  ok(await page.evaluate(() => !!document.activeElement?.closest('main')), `${tag} collegamento: il focus torna nella pagina`);

  // Trova chi può aiutare: competenza scelta con Spazio, conteggio annunciato, invito con Invio
  await page.goto(`${BASE}?persona=p-luca#/spazi/aiuto`);
  await page.waitForSelector('main h1 >> visible=true');
  await settle(page);
  await page.getByLabel('Fotografia', { exact: true }).focus();
  await page.keyboard.press('Space');
  await page.waitForFunction(() => [...document.querySelectorAll('[role=status]')].some((s) => s.textContent === '1 persona'));
  ok(true, `${tag} trova aiuto: Spazio seleziona la competenza e il conteggio è annunciato`);
  await page.getByRole('button', { name: /^Ritira l’invito/ }).press('Enter');
  const inv = page.getByRole('button', { name: /^Invita Giulia/ });
  await inv.waitFor();
  await inv.press('Enter');
  await page.waitForSelector('dialog[open]');
  ok(await page.evaluate(() => document.activeElement?.tagName) === 'TEXTAREA', `${tag} invito: il focus parte dal messaggio`);
  await page.getByRole('button', { name: 'Invia l’invito' }).press('Enter');
  await page.waitForFunction(() => [...document.querySelectorAll('[role=status]')].some((s) => s.textContent?.includes('entrerà solo se accetta')));
  ok(await page.getByText(/Invitato\/a in Gruppo Grafica/).count() > 0, `${tag} invito: inviato e mostrato come «in attesa»`);

  // Chi è invitato: accetta dall'Inbox con la tastiera
  await page.goto(`${BASE}?persona=p-giulia#/inbox`);
  await page.waitForSelector('main h1 >> visible=true');
  await settle(page);
  await page.getByRole('button', { name: /^Accetta l’invito in Gruppo Grafica/ }).press('Enter');
  await page.waitForFunction(() => [...document.querySelectorAll('[role=status]')].some((s) => s.textContent?.includes('Ora fai parte di Gruppo Grafica')));
  ok(await page.getByRole('button', { name: /^Accetta l’invito/ }).count() === 0, `${tag} invito: accettato dall’Inbox, la riga sparisce`);

  // Profilo: errore annunciato, il riepilogo riceve il focus e porta al campo
  await page.goto(`${BASE}?persona=p-giulia#/profilo`);
  await page.waitForSelector('main h1 >> visible=true');
  await settle(page);
  await page.getByLabel('Nome visualizzato').fill('');
  await page.getByLabel('Nome visualizzato').press('Enter');
  await page.waitForFunction(() => document.activeElement?.getAttribute('role') === 'alert');
  ok(true, `${tag} profilo: Invio con errori porta il focus al riepilogo`);
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  ok(await page.evaluate(() => document.activeElement?.getAttribute('aria-invalid')) === 'true', `${tag} profilo: il link del riepilogo porta al campo da correggere`);

  // Chi ha accesso e perché (B-28): solo tastiera
  await page.goto(`${BASE}?persona=p-luca#/spazi/g-grafica`);
  await page.waitForSelector('main h1 >> visible=true');
  await settle(page);
  await page.getByRole('link', { name: 'Accessi' }).press('Enter');
  await page.waitForSelector('.probe-panel');
  await settle(page);
  ok((await active(page)).tag === 'H1', `${tag} accessi: la scheda si apre e il focus va al titolo`);
  const sel = page.getByLabel('Persona', { exact: true });
  await sel.focus();
  await sel.selectOption({ label: 'Irene Valli' });
  ok(/Ha chiesto di entrare/.test(await page.locator('.probe-panel [aria-live]').innerText()), `${tag} accessi: la spiegazione compare nella regione annunciata`);
  const sum = page.locator('.item-access summary').first();
  await sum.focus();
  await page.keyboard.press('Enter');
  ok(await page.locator('.item-access details').first().evaluate((d) => d.open), `${tag} accessi: Invio apre le concessioni di un contenuto`);
  await page.getByRole('button', { name: 'Regole', exact: true }).press('Enter');
  ok(await page.getByRole('button', { name: 'Regole', exact: true }).getAttribute('aria-pressed') === 'true' && await page.locator('.audit-list li').count() === 2, `${tag} accessi: il filtro del registro è un pulsante con stato`);
  ok(await page.locator('.audit-list button, .audit-list [contenteditable]').count() === 0, `${tag} accessi: il registro è in sola lettura`);

  // I tuoi dati (B-29): dal profilo, solo tastiera
  await page.goto(`${BASE}?persona=p-marco#/profilo`);
  await page.waitForSelector('main h1 >> visible=true');
  await settle(page);
  await page.getByRole('link', { name: /^I tuoi dati/ }).press('Enter');
  await page.waitForSelector('.data-counts');
  await settle(page);
  ok((await active(page)).text === 'I tuoi dati', `${tag} dati: il link del profilo porta alla pagina e al suo titolo`);
  await page.getByRole('button', { name: 'Prepara il file' }).press('Enter');
  await page.waitForFunction(() => document.activeElement?.hasAttribute('download'));
  ok(true, `${tag} dati: a file pronto il focus va al link per scaricarlo`);
  await page.getByRole('button', { name: 'Richiedi la cancellazione' }).press('Enter');
  await page.waitForFunction(() => document.activeElement?.getAttribute('type') === 'checkbox');
  ok(await page.evaluate(() => document.activeElement?.getAttribute('aria-invalid')) === 'true', `${tag} dati: senza conferma il focus va alla casella, con l’errore collegato`);
  await page.keyboard.press('Space');
  await page.getByRole('button', { name: 'Richiedi la cancellazione' }).press('Enter');
  const undo = page.getByRole('button', { name: 'Annulla la cancellazione' });
  await undo.waitFor();
  await undo.press('Enter');
  ok(await undo.count() === 0, `${tag} dati: la cancellazione si annulla con Invio`);

  // Conversazioni dirette (B-30): dal profilo, solo tastiera
  await page.goto(`${BASE}?persona=p-marco#/profilo/p-luca`);
  await page.waitForSelector('main h1 >> visible=true');
  await settle(page);
  await page.getByRole('link', { name: /Apri la conversazione/ }).press('Enter');
  await page.waitForSelector('.dm-detail');
  await settle(page);
  ok((await active(page)).text === 'Luca Moretti', `${tag} messaggi: dal profilo alla conversazione, focus sul titolo`);
  await page.getByRole('button', { name: 'Invia messaggio' }).press('Enter');
  ok(await page.evaluate(() => document.activeElement?.tagName === 'TEXTAREA' && document.activeElement.getAttribute('aria-invalid') === 'true'), `${tag} messaggi: invio vuoto, focus sul campo con l’errore`);
  await page.keyboard.type('Sì, porto il banchetto.');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  ok(await page.locator('.dm-detail .message.mine').count() === 1, `${tag} messaggi: Tab e Invio inviano il messaggio`);
  await page.getByRole('button', { name: /^Segnala/ }).press('Enter');
  await page.waitForSelector('dialog[open]');
  await page.getByRole('button', { name: 'Invia la segnalazione' }).press('Enter');
  ok(await page.evaluate(() => document.activeElement?.getAttribute('type') === 'radio' && document.activeElement.getAttribute('aria-invalid') === 'true'), `${tag} messaggi: segnalazione senza motivo, focus sulla prima scelta`);
  await page.keyboard.press('Space');
  await page.getByRole('button', { name: 'Invia la segnalazione' }).press('Enter');
  await page.waitForFunction(() => document.activeElement?.textContent?.trim() === 'Chiudi');
  ok(true, `${tag} messaggi: a segnalazione inviata il focus va a «Chiudi»`);
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => document.activeElement?.classList.contains('notice'));
  ok(/Hai bloccato/.test(await page.evaluate(() => document.activeElement?.textContent ?? '')), `${tag} messaggi: Esc chiude, blocca e porta il focus all’avviso`);
  await page.getByRole('button', { name: /^Sblocca/ }).press('Enter');
  ok(await page.locator('.dm-detail .composer').count() === 1, `${tag} messaggi: Sblocca con Invio riapre la conversazione`);

  // Crea (B-17): dal pulsante globale, con il contesto della pagina, solo tastiera
  await page.goto(`${BASE}?persona=p-marco#/spazi/g-ambiente`);
  await page.waitForSelector('main h1 >> visible=true');
  await settle(page);
  const trigger = page.getByRole('banner').getByRole('button', { name: 'Crea' });
  await trigger.press('Enter');
  await page.waitForSelector('dialog[open]');
  ok((await active(page)).tag === 'INPUT' && await page.evaluate(() => document.activeElement?.id.endsWith('-title')), `${tag} crea: il focus parte dal titolo`);
  ok(await page.locator('dialog[open] select').first().inputValue() === 'g-ambiente', `${tag} crea: «Dove lo pubblichi?» parte dallo spazio aperto`);
  ok(await page.getByRole('radio', { name: /^Chi fa parte di Gruppo Ambiente/ }).isChecked(), `${tag} crea: il pubblico di default è lo spazio, non la rete`);
  await page.getByRole('radio', { name: /^Discussione/ }).focus();
  await page.keyboard.press('ArrowRight');
  ok(await page.getByRole('radio', { name: /^Evento/ }).isChecked(), `${tag} crea: le frecce cambiano il tipo`);
  await page.getByLabel('Titolo').focus();
  await page.keyboard.type('Pulizia del fosso');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => document.activeElement?.getAttribute('aria-invalid') === 'true');
  ok(await page.evaluate(() => document.activeElement?.id.endsWith('-date')), `${tag} crea: Invio con errori porta al primo campo da correggere`);
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => !document.querySelector('dialog[open]'));
  ok((await active(page)).text === 'Crea', `${tag} crea: Esc chiude e il focus torna al pulsante`);
  await page.close();
}

await browser.close();
console.log(failed ? `\n${failed} controlli falliti` : '\nTutti i controlli da tastiera superati');
process.exit(failed ? 1 : 0);
