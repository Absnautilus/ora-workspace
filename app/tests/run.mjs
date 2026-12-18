// Test end-to-end dei percorsi, dei permessi e verifiche di accessibilità
// automatiche (axe-core). Uso: avviare `npm run preview`, poi `npm run test:e2e`.
// Variabile BASE per un altro indirizzo. Richiede Playwright con Chromium.
import { createRequire } from 'node:module'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const require = createRequire(import.meta.url)
let pw
try {
  pw = require('playwright')
} catch {
  pw = require(process.env.PLAYWRIGHT_PATH || '/opt/node-tools/node_modules/playwright')
}
const here = dirname(fileURLToPath(import.meta.url))
const AXE = readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8')
const BASE = process.env.BASE || 'http://localhost:4173'
const OUT = join(here, '..', 'test-results')
mkdirSync(OUT, { recursive: true })

const results = []
let failures = 0
function check(name, ok, detail = '') {
  results.push({ name, ok, detail })
  if (!ok) failures++
  console.log(`${ok ? '✓' : '✗'} ${name}${detail ? ` — ${detail}` : ''}`)
}

/** Conta le interazioni dell'utente (click, tasti, scelte) in un percorso. */
function counter(page) {
  const c = { n: 0 }
  const wrap = (obj) =>
    new Proxy(obj, {
      get(t, k) {
        const v = t[k]
        if (['click', 'fill', 'check', 'selectOption', 'press'].includes(k)) return (...a) => (c.n++, v.apply(t, a))
        if (typeof v === 'function' && ['getByRole', 'getByLabel', 'getByText', 'locator', 'first', 'last', 'nth', 'filter'].includes(k)) return (...a) => wrap(v.apply(t, a))
        return typeof v === 'function' ? v.bind(t) : v
      },
    })
  return { p: wrap(page), c }
}

async function axe(page, label) {
  await page.addScriptTag({ content: AXE })
  const r = await page.evaluate(async () =>
    // eslint-disable-next-line no-undef
    window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] } }),
  )
  const v = r.violations.map((x) => `${x.id} (${x.impact}): ${x.nodes.map((n) => n.target.join(' ')).slice(0, 3).join(', ')}`)
  check(`axe WCAG 2.2 A/AA: ${label}`, v.length === 0, v.join('; '))
  return r.violations
}

async function newPage(browser, vp, persona) {
  const ctx = await browser.newContext({ viewport: vp, reducedMotion: 'reduce' })
  const page = await ctx.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto(BASE + '/')
  if (persona) {
    await page.getByRole('button', { name: new RegExp(`^${persona}`) }).click()
    await page.waitForLoadState('networkidle')
  }
  return { page, ctx, errors }
}
const seen = (loc, timeout = 5000) => loc.first().waitFor({ timeout }).then(() => true, () => false)
const toast = (page, re) => page.getByRole('status').filter({ hasText: re }).first().waitFor({ timeout: 5000 }).then(() => true, () => false)

const browser = await pw.chromium.launch()
const MOBILE = { width: 390, height: 844 }
const DESKTOP = { width: 1366, height: 900 }
const steps = {}

// ---------- Percorso 1: nuova iscritta (mobile) ----------
{
  const { page, ctx, errors } = await newPage(browser, MOBILE, 'Giulia')
  const { p, c } = counter(page)
  await page.getByRole('heading', { name: /ecco dove sei/ }).waitFor()
  await axe(page, 'Benvenuto, passo 1')
  check('P1 benvenuto mostra il referente del circolo', await seen(page.getByText(/è coordinatore del tuo circolo/)))
  await p.getByRole('button', { name: 'Continua' }).click()
  await axe(page, 'Benvenuto, passo 2 (notifiche)')
  await p.getByRole('button', { name: 'Continua' }).click()
  await p.getByRole('button', { name: 'Vai a Oggi' }).click()
  await page.getByRole('heading', { name: 'Oggi', level: 1 }).waitFor()
  check('P1 l\'invito all\'assemblea è in Oggi', await page.getByRole('link', { name: /Assemblea del circolo/ }).waitFor().then(() => true, () => false))
  await axe(page, 'Oggi (Giulia, mobile)')
  await p.getByRole('button', { name: 'Partecipo' }).click()
  check('P1 conferma di partecipazione con possibilità di annullare', await toast(page, /Partecipazione confermata/))
  await page.getByText('Tutto in ordine').waitFor()
  check('P1 stato vuoto dopo aver risposto', true)
  steps['Nuova iscritta: dal primo accesso alla conferma di partecipazione'] = c.n
  // Permessi: Giulia non vede i contenuti del progetto
  await page.goto(BASE + '/c/i-locandina')
  check('Permessi: contenuto di un progetto non accessibile a chi non ne fa parte', await page.getByRole('heading', { name: 'Contenuto non trovato' }).waitFor({ timeout: 5000 }).then(() => true, () => false))
  await page.goto(BASE + '/spazi/pr-convegno')
  await page.getByRole('link', { name: 'Bacheca' }).waitFor()
  check('Permessi: scheda Lavoro nascosta a chi non fa parte del progetto', !(await page.getByRole('link', { name: 'Lavoro', exact: true }).count()))
  await page.screenshot({ path: join(OUT, 'p1-giulia.png') })
  check('P1 nessun errore JavaScript', errors.length === 0, errors.join(' | '))
  await ctx.close()
}

// ---------- Percorsi 2 e 3: collaboratore e coordinatrice (stessa sessione) ----------
{
  const { page, ctx, errors } = await newPage(browser, MOBILE, 'Marco')
  const { p, c } = counter(page)
  await p.getByRole('link', { name: /Locandina del convegno/ }).click()
  await page.getByRole('heading', { name: 'Locandina del convegno', level: 1 }).waitFor()
  check('P2 "Compare in" mostra entrambi i contesti dello stesso oggetto', (await page.getByRole('region', { name: 'Compare in' }).getByRole('link').count()) === 2 || (await page.locator('#h-where + ul a').count()) === 2)
  await axe(page, 'Contenuto: attività (Marco, mobile)')
  await p.getByRole('button', { name: 'Carica nuova versione' }).click()
  check('P2 nuova versione caricata', await toast(page, /Nuova versione caricata/))
  await page.getByText('Versione 3').waitFor()
  await p.getByRole('button', { name: 'Invia in revisione' }).click()
  await page.getByRole('dialog', { name: 'Invia in revisione' }).waitFor()
  await axe(page, 'Finestra: invia in revisione')
  await p.getByRole('dialog').getByRole('button', { name: 'Invia', exact: true }).click()
  check('P2 richiesta di revisione inviata', await toast(page, /Richiesta di revisione inviata/))
  steps['Collaboratore: aggiorna la locandina e la invia in revisione'] = c.n
  c.n = 0
  await p.getByRole('link', { name: /^Oggi/ }).click()
  await p.getByRole('link', { name: /Volantini per il banchetto/ }).click()
  await p.getByRole('button', { name: 'Prendi in carico' }).click()
  check('P2 richiesta intergruppo presa in carico', await toast(page, /preso in carico/))
  steps['Collaboratore: prende in carico una richiesta di un altro circolo'] = c.n
  // Permessi: documento riservato e ricerca
  await page.goto(BASE + '/c/i-bilancio')
  check('Permessi: documento riservato non accessibile a un collaboratore', await page.getByRole('heading', { name: 'Contenuto non trovato' }).waitFor({ timeout: 5000 }).then(() => true, () => false))
  await page.goto(BASE + '/cerca?q=bilancio')
  await page.getByRole('heading', { name: 'Cerca' }).waitFor()
  check('Permessi: la ricerca non restituisce il documento riservato', await seen(page.getByText(/Nessun risultato per «bilancio»/)))

  // Cambio profilo nella stessa sessione: Sara vede la richiesta di Marco
  await page.goto(BASE + '/')
  await page.getByRole('button', { name: /Controlli della demo/ }).click()
  await page.getByRole('radio', { name: /Sara/ }).click()
  await page.getByRole('heading', { name: 'Oggi', level: 1 }).waitFor()
  check('P3 la richiesta di revisione di Marco arriva in Oggi di Sara', await seen(page.getByText('Revisione: Locandina del convegno')))
  const s = counter(page)
  await s.p.getByRole('link', { name: /Approvazione del preventivo/ }).click()
  await s.p.getByRole('button', { name: 'Respingi' }).click()
  await s.p.getByRole('dialog').getByRole('button', { name: 'Respingi' }).click()
  check('P3 errore comprensibile se manca il motivo del rifiuto', await seen(page.getByText(/Scrivi il motivo/)))
  await axe(page, 'Finestra con errore di validazione')
  await page.keyboard.press('Escape')
  await s.p.getByRole('button', { name: 'Approva' }).first().click()
  await s.p.getByRole('dialog').getByRole('button', { name: 'Approva' }).click()
  check('P3 approvazione registrata tra le decisioni', await toast(page, /registrata tra le decisioni/))
  steps['Coordinatrice: approva un preventivo registrando la decisione'] = s.c.n - 3 // esclusi i passi della verifica errore
  await page.goto(BASE + '/spazi/pr-convegno/decisioni')
  check('P3 la decisione compare nel registro del progetto', await seen(page.getByText(/Approvazione del preventivo per la sala/)))
  check('P2-3 nessun errore JavaScript', errors.length === 0, errors.join(' | '))
  await ctx.close()
}

// ---------- Percorso 3b: convocazione multi-destinatario (desktop, tastiera) ----------
{
  const { page, ctx } = await newPage(browser, DESKTOP, 'Sara')
  await axe(page, 'Oggi (Sara, desktop)')
  const { p, c } = counter(page)
  await p.getByRole('button', { name: 'Nuovo' }).click()
  await p.getByRole('button', { name: /^Evento/ }).click()
  await p.getByLabel('Titolo').fill('Incontro sui materiali del convegno')
  await p.getByLabel('Pubblica in').selectOption({ label: 'Convegno regionale 2027' })
  const combo = page.getByRole('combobox', { name: 'Aggiungi destinatari' })
  await p.getByRole('combobox', { name: 'Aggiungi destinatari' }).fill('Grafica')
  await combo.press('Enter')
  await p.getByRole('combobox', { name: 'Aggiungi destinatari' }).fill('Lido')
  await combo.press('ArrowDown')
  await combo.press('ArrowUp')
  await combo.press('Enter')
  await p.getByLabel('Accesso per Circolo Lido e Pellestrina').selectOption('vede')
  await p.getByRole('combobox', { name: 'Aggiungi destinatari' }).fill('ORA! Veneto')
  await combo.press('Enter')
  await p.getByLabel('Accesso per ORA! Veneto').selectOption('vede')
  await axe(page, 'Creazione evento con destinatari')
  const before = await page.getByText(/Lo vedranno/).textContent()
  await p.getByRole('checkbox', { name: /strutture sottostanti/ }).check()
  const after = await page.getByText(/Lo vedranno/).textContent()
  check('P3b la stima della portata cresce includendo le strutture sottostanti', before !== after, `${before} → ${after}`)
  check('P3b avviso di diffusione ampia', /diffusione ampia/.test(after ?? ''))
  await p.getByRole('dialog').getByRole('button', { name: 'Pubblica' }).click()
  await page.getByRole('heading', { name: 'Incontro sui materiali del convegno', level: 1 }).waitFor()
  steps['Coordinatrice: convoca un evento per 4 strutture con permessi diversi'] = c.n
  const where = await page.locator('#h-where + ul a').count()
  check('P3b un solo oggetto compare in 4 spazi', where === 4, `${where} spazi`)
  // Tastiera: focus visibile dopo navigazione
  await page.goto(BASE + '/')
  await page.getByRole('heading', { name: 'Oggi', level: 1 }).waitFor()
  await page.keyboard.press('Tab')
  await page.keyboard.press('Tab')
  const outline = await page.evaluate(() => getComputedStyle(document.activeElement).outlineStyle)
  check('Tastiera: elemento a fuoco con indicatore visibile', outline !== 'none', outline)
  await page.keyboard.press('g')
  await page.keyboard.press('a')
  check('Tastiera: scorciatoia g poi a apre Agenda', await seen(page.getByRole('heading', { name: 'Agenda', level: 1 })))
  await axe(page, 'Agenda (desktop)')
  await page.goto(BASE + '/spazi/s-ven/andamento')
  await axe(page, 'Spazio: andamento (dati aggregati)')
  await page.goto(BASE + '/messaggi/c-sara-marco')
  await axe(page, 'Messaggi con conversazione aperta (desktop)')
  await page.screenshot({ path: join(OUT, 'p3-sara-desktop.png') })
  await ctx.close()
}

// ---------- Percorso 4: amministratore ----------
{
  const { page, ctx } = await newPage(browser, DESKTOP, 'Luca')
  const { p, c } = counter(page)
  await p.getByRole('link', { name: 'ORA! Veneto' }).first().click()
  await p.getByRole('link', { name: 'Persone' }).click()
  await axe(page, 'Spazio: persone (amministratore)')
  await p.getByLabel('Ruolo di Paolo Gatti').selectOption('coordinatore')
  check('P4 cambio ruolo confermato e registrato', await toast(page, /Paolo Gatti ora è coordinatore/))
  await p.getByRole('button', { name: /Revoca l'accesso di Paolo Gatti/ }).click()
  await axe(page, 'Finestra: conferma revoca')
  await p.getByRole('dialog').getByRole('button', { name: "Revoca l'accesso" }).click()
  check('P4 revoca confermata', await toast(page, /Accesso revocato/))
  await p.getByRole('link', { name: 'Registro' }).click()
  check('P4 il registro riporta la revoca', await seen(page.getByText(/ha revocato l'accesso di Paolo Gatti/)))
  steps['Amministratore: cambia un ruolo, revoca un accesso, verifica il registro'] = c.n
  await ctx.close()
}

// ---------- Stati: caricamento ed errore ----------
{
  const { page, ctx } = await newPage(browser, MOBILE, 'Marco')
  await page.getByRole('button', { name: /Controlli della demo/ }).click()
  await page.getByRole('checkbox', { name: /Rete lenta/ }).check()
  await page.getByRole('radio', { name: /Luca/ }).click()
  check('Stato di caricamento annunciato (rete lenta)', await seen(page.getByRole('status', { name: /Caricamento/ }), 1500))
  await axe(page, 'Stato di caricamento')
  await page.getByRole('heading', { name: 'Oggi', level: 1 }).waitFor({ timeout: 6000 })
  await page.getByRole('button', { name: /Controlli della demo/ }).click()
  await page.getByRole('button', { name: 'Fai fallire la prossima richiesta' }).click()
  await page.getByRole('alert').filter({ hasText: /Non riusciamo a caricare/ }).waitFor({ timeout: 6000 })
  check('Stato di errore con messaggio e pulsante Riprova', await seen(page.getByRole('button', { name: 'Riprova' })))
  await axe(page, 'Stato di errore')
  await page.getByRole('button', { name: 'Riprova' }).click()
  await page.getByRole('heading', { name: 'Oggi', level: 1 }).waitFor({ timeout: 6000 })
  check('Riprova ripristina la pagina', true)
  await ctx.close()
}

// ---------- Reflow a 320 px e dimensione dei target ----------
{
  const { page, ctx } = await newPage(browser, { width: 320, height: 640 }, 'Sara')
  const pages = ['/', '/messaggi', '/agenda', '/spazi', '/spazi/pr-convegno/lavoro', '/c/i-locandina', '/cerca?q=convegno', '/impostazioni']
  const over = []
  const small = new Set()
  for (const u of pages) {
    await page.goto(BASE + u)
    await page.waitForLoadState('networkidle')
    const w = await page.evaluate(() => document.documentElement.scrollWidth)
    if (w > 320) over.push(`${u}: ${w}px`)
    const s = await page.evaluate(() =>
      [...document.querySelectorAll('a,button,input,select,textarea,summary,[role=option]')]
        .filter((e) => {
          const r = e.getBoundingClientRect()
          const st = getComputedStyle(e)
          if (!r.width || st.visibility === 'hidden' || e.closest('.sr-only,[hidden]')) return false
          if (e.type === 'radio' || e.type === 'checkbox') return false // il target è l'etichetta
          // Eccezione WCAG 2.5.8: link in linea nel testo
          if (e.tagName === 'A' && getComputedStyle(e).display === 'inline') return false
          return r.width < 24 || r.height < 24
        })
        .map((e) => `${e.tagName.toLowerCase()} «${(e.textContent || e.getAttribute('aria-label') || '').trim().slice(0, 30)}»`),
    )
    s.forEach((x) => small.add(`${u} ${x}`))
  }
  check('Reflow a 320 CSS px senza scorrimento orizzontale', over.length === 0, over.join('; '))
  check('Target ≥ 24×24 px (WCAG 2.5.8 AA)', small.size === 0, [...small].join('; '))
  // 44 px: obiettivo di progetto più severo (2.5.5 AAA)
  await page.goto(BASE + '/')
  const under44 = await page.evaluate(() =>
    [...document.querySelectorAll('main a, main button, nav a, nav button, header a, header button')]
      .filter((e) => {
        const r = e.getBoundingClientRect()
        return r.width && r.height && getComputedStyle(e).display !== 'inline' && (r.height < 44 || r.width < 44) && !e.closest('.sr-only-focusable')
      })
      .map((e) => `${(e.textContent || e.getAttribute('aria-label') || '').trim().slice(0, 25)} ${Math.round(e.getBoundingClientRect().width)}×${Math.round(e.getBoundingClientRect().height)}`),
  )
  check('Target ≥ 44 px su Oggi (obiettivo di progetto)', under44.length === 0, under44.join('; '))
  await ctx.close()
}

// ---------- Zoom testo 200% ----------
{
  const { page, ctx } = await newPage(browser, { width: 1280, height: 800 }, 'Marco')
  await page.addStyleTag({ content: 'html{font-size:200%!important}' })
  await page.goto(BASE + '/c/i-locandina')
  await page.addStyleTag({ content: 'html{font-size:200%!important}' })
  const w = await page.evaluate(() => document.documentElement.scrollWidth)
  check('Testo al 200%: nessuno scorrimento orizzontale', w <= 1280, `${w}px`)
  await ctx.close()
}

await browser.close()
const passed = results.filter((r) => r.ok).length
const report = { date: new Date().toISOString(), passed, failed: failures, steps, results }
writeFileSync(join(OUT, 'report.json'), JSON.stringify(report, null, 2))
console.log(`\n${passed}/${results.length} verifiche superate`)
console.log('Interazioni per percorso:', steps)
process.exit(failures ? 1 : 0)
