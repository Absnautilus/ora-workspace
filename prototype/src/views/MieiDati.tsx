import { useEffect, useId, useRef, useState } from 'react';
import { Icon } from '../components/Icon';
import { PageHeader, StateView } from '../components/ui';
import { directory as dir, messages, NOW } from '../data/fixtures';
import { ANON_NAME, buildExport, COOLING_OFF_DAYS, deletionImpact, exportCounts, exportHtml } from '../data/myData';
import { person, spaceName } from '../data/selectors';
import { useApp } from '../state/app';
import { href } from '../state/router';

const longDate = new Intl.DateTimeFormat('it-IT', { day: 'numeric', month: 'long', year: 'numeric' });
export const deletionDate = (iso: string) => longDate.format(new Date(iso));

type Format = 'html' | 'json';
type Phase = { s: 'idle' } | { s: 'preparing' } | { s: 'ready'; url: string; name: string; format: Format };

/**
 * I tuoi dati (B-29): informativa a livelli, copia dei dati, cancellazione con ripensamento.
 * L'ordine segue la frequenza: capire → scaricare → cancellare (l'azione irreversibile per ultima).
 */
export function MieiDati() {
  const app = useApp();
  const uid = useId();
  const allMessages = [...messages, ...app.extraMessages];
  const data = buildExport({
    dir, personId: app.persona, profile: app.profiles[app.persona], objects: [...app.objects.values()], links: app.links,
    messages: allMessages, dms: app.dms, rsvp: app.rsvp, favorites: app.favorites, audit: app.audit, generatedAt: NOW.toISOString(),
  });
  const counts = exportCounts(data);

  return (
    <>
      <PageHeader title="I tuoi dati" back={{ href: href({ section: 'profilo' }), label: 'Profilo' }}
        subtitle="Cosa conserviamo, una copia da scaricare, la cancellazione dell’account." />
      <StateView label="i tuoi dati" isEmpty={false} empty={null}>

        <section aria-labelledby={`${uid}-inf`} className="card form-card">
          <h2 id={`${uid}-inf`} className="h-section">Cosa conserviamo e perché</h2>
          <ul className="data-promises">
            <li><Icon name="check" size={16} /> Solo ciò che serve a lavorare insieme: il tuo nome, i tuoi spazi, ciò che scrivi e condividi.</li>
            <li><Icon name="check" size={16} /> Le statistiche sono per spazio, mai per persona, e sotto 5 persone non si mostrano.</li>
            <li><Icon name="lock" size={16} /> Non deduciamo opinioni politiche, non profiliamo, non tracciamo per pubblicità né la tua posizione.</li>
          </ul>
          <details className="disclosure">
            <summary>Leggi l’informativa completa <Icon name="chevronDown" size={18} /></summary>
            <div className="table-wrap" tabIndex={0} role="region" aria-label="Dati trattati, scorrevole">
              <table>
                <caption className="sr-only">Dati trattati, finalità, chi li vede e per quanto tempo</caption>
                <thead><tr><th scope="col">Dato</th><th scope="col">Perché</th><th scope="col">Chi lo vede</th><th scope="col">Per quanto</th></tr></thead>
                <tbody>
                  <tr><th scope="row">Nome e profilo</th><td>Farti riconoscere nei tuoi spazi</td><td>Chi è nei tuoi spazi, campo per campo come scegli tu</td><td>Finché hai l’account</td></tr>
                  <tr><th scope="row">Appartenenze e ruoli</th><td>Decidere cosa puoi vedere e fare</td><td>Chi coordina quegli spazi</td><td>Finché hai l’account</td></tr>
                  <tr><th scope="row">Contenuti e messaggi</th><td>Il lavoro comune</td><td>Chi ha accesso al contenuto</td><td>Se cancelli l’account restano, senza il tuo nome</td></tr>
                  <tr><th scope="row">Modifiche ai permessi</th><td>Sicurezza e responsabilità di chi decide</td><td>Solo chi coordina gli spazi coinvolti</td><td><span className="tag tag-draft">Da definire</span> con il responsabile della protezione dei dati</td></tr>
                </tbody>
              </table>
            </div>
            <h3 className="h-small">I tuoi diritti</h3>
            <ul className="rights">
              <li><strong>Accedere e portare altrove</strong> i tuoi dati: qui sotto, «Scarica una copia».</li>
              <li><strong>Correggere</strong>: dal <a href={href({ section: 'profilo' })}>tuo profilo</a>.</li>
              <li><strong>Cancellare</strong>: qui sotto, «Cancella l’account».</li>
              <li><strong>Opporti o limitare</strong> un trattamento: scrivi al titolare.</li>
              <li><strong>Reclamo</strong> al Garante per la protezione dei dati personali.</li>
            </ul>
            <p className="notice notice-warn placeholder-note"><Icon name="info" /><span><strong>Bozza del prototipo.</strong> Titolare del trattamento, contatti del responsabile della protezione dei dati e basi giuridiche vanno completati e validati dall’organizzazione.</span></p>
          </details>
        </section>

        <ExportCard data={data} counts={counts} />
        <DeletionCard />
      </StateView>
    </>
  );
}

function ExportCard({ data, counts }: { data: ReturnType<typeof buildExport>; counts: ReturnType<typeof exportCounts> }) {
  const uid = useId();
  const [format, setFormat] = useState<Format>('html');
  const [phase, setPhase] = useState<Phase>({ s: 'idle' });
  const timer = useRef<number | undefined>(undefined);
  const link = useRef<HTMLAnchorElement>(null);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  // Il file vive in memoria solo finché serve: si libera quando cambia o si lascia la pagina.
  useEffect(() => () => { if (phase.s === 'ready') URL.revokeObjectURL(phase.url); }, [phase]);
  useEffect(() => { if (phase.s === 'ready') link.current?.focus(); }, [phase.s]);

  const prepare = () => {
    setPhase({ s: 'preparing' });
    // Nel prodotto: RPC my_data_export. Qui una breve attesa rende visibile lo stato di preparazione.
    timer.current = window.setTimeout(() => {
      const body = format === 'json' ? JSON.stringify(data, null, 2) : exportHtml(data);
      const blob = new Blob([body], { type: format === 'json' ? 'application/json' : 'text/html' });
      setPhase({ s: 'ready', url: URL.createObjectURL(blob), name: `ora-i-miei-dati-${NOW.toISOString().slice(0, 10)}.${format}`, format });
    }, 900);
  };

  const rows: [string, number][] = [
    ['Appartenenze', counts.appartenenze], ['Contenuti e collegamenti creati', counts.contenuti], ['Messaggi nelle discussioni', counts.messaggi], ['Messaggi diretti scritti', counts.diretti],
    ['Risposte agli eventi', counts.risposte], ['Preferiti', counts.preferiti], ['Azioni sui permessi', counts.azioni],
  ];
  return (
    <section aria-labelledby={`${uid}-h`} className="card form-card">
      <h2 id={`${uid}-h`} className="h-section">Scarica una copia</h2>
      <p>Il tuo profilo e, in più:</p>
      <dl className="data-counts">
        {rows.map(([l, n]) => <div key={l}><dt>{l}</dt><dd>{n}</dd></div>)}
      </dl>
      <p className="hint">I nomi delle altre persone non sono inclusi: dove qualcuno ha un accesso personale leggerai «un’altra persona».</p>
      <fieldset className="radio-list">
        <legend>Formato</legend>
        {([['html', 'Pagina da leggere', 'Si apre nel browser e si stampa.'], ['json', 'File per altri servizi (JSON)', 'Per trasferire i dati a un altro servizio.']] as const).map(([v, l, h]) => (
          <label key={v} className="radio">
            <input type="radio" name={`${uid}-f`} checked={format === v} onChange={() => { setFormat(v); setPhase({ s: 'idle' }); }} />
            <span><strong>{l}</strong><span className="hint block">{h}</span></span>
          </label>
        ))}
      </fieldset>
      <div className="row-actions">
        <button type="button" className="btn btn-primary" onClick={prepare} disabled={phase.s === 'preparing'}>
          <Icon name="download" size={16} /> {phase.s === 'preparing' ? 'Preparazione…' : 'Prepara il file'}
        </button>
        {phase.s === 'ready' && (
          <a ref={link} className="btn btn-secondary" href={phase.url} download={phase.name}>
            <Icon name="download" size={16} /> Scarica il file
          </a>
        )}
      </div>
      <p role="status" className="hint">
        {phase.s === 'preparing' ? 'Preparazione del file in corso…' : phase.s === 'ready' ? `File pronto: ${phase.name}. Resta disponibile finché non lasci questa pagina.` : ''}
      </p>
    </section>
  );
}

function DeletionCard() {
  const app = useApp();
  const uid = useId();
  const [ok, setOk] = useState(false);
  const [err, setErr] = useState('');
  const impact = deletionImpact(dir, app.persona, [...app.objects.values(), ...app.links], [...messages, ...app.extraMessages]);
  const blocked = impact.soleCoordinator.length > 0;
  const myDms = app.dms.filter((m) => m.fromId === app.persona).length;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!ok) {
      setErr('Conferma di aver letto cosa succede.');
      requestAnimationFrame(() => document.getElementById(`${uid}-ok`)?.focus());
      return;
    }
    app.requestDeletion();
    app.notify(`Cancellazione programmata tra ${COOLING_OFF_DAYS} giorni. Puoi annullarla fino ad allora.`, () => app.cancelDeletion());
    setOk(false);
  };

  return (
    <section aria-labelledby={`${uid}-h`} className="card form-card danger-card">
      <h2 id={`${uid}-h`} className="h-section">Cancella l’account</h2>
      {app.deletion ? (
        <>
          <p>Hai chiesto la cancellazione: avverrà il <strong>{deletionDate(app.deletion.scheduledFor)}</strong>. Fino ad allora puoi annullarla.</p>
          <button type="button" className="btn btn-secondary" onClick={() => { app.cancelDeletion(); app.notify('Cancellazione annullata. Il tuo account resta attivo.'); }}>Annulla la cancellazione</button>
        </>
      ) : blocked ? (
        <div className="notice notice-warn">
          <Icon name="alert" />
          <div>
            <p className="notice-title">Prima passa il coordinamento</p>
            <p>Sei l’unica persona che coordina {impact.soleCoordinator.map((s, i) => <span key={s}>{i > 0 && (i === impact.soleCoordinator.length - 1 ? ' e ' : ', ')}{spaceName(s)}</span>)}. Senza qualcuno che coordina, le richieste e le regole resterebbero senza risposta.</p>
            <ul className="tips">
              {impact.soleCoordinator.map((s) => (
                <li key={s}><a href={href({ section: 'spazi', id: s, tab: 'gestione' })}>Gestione di {spaceName(s)}</a></li>
              ))}
            </ul>
          </div>
        </div>
      ) : (
        <form onSubmit={submit} noValidate>
          <p>Hai {COOLING_OFF_DAYS} giorni per ripensarci: fino ad allora tutto resta com’è e puoi annullare.</p>
          <div className="impact-grid">
            <div>
              <h3 className="h-small"><Icon name="trash" size={16} /> Si cancella</h3>
              <ul>
                <li>Profilo, contatti e preferenze</li>
                <li>{impact.memberships === 1 ? '1 appartenenza' : `${impact.memberships} appartenenze`} a spazi</li>
                <li>Risposte agli eventi, preferiti e persone bloccate</li>
                {impact.privateItems.length > 0 && <li>{impact.privateItems.length === 1 ? 'La bozza' : `${impact.privateItems.length} bozze`} visibili solo a te: {impact.privateItems.map((x) => `«${x.title}»`).join(', ')}</li>}
              </ul>
            </div>
            <div>
              <h3 className="h-small"><Icon name="users" size={16} /> Resta, senza il tuo nome</h3>
              <ul>
                {impact.messages > 0 && <li>{impact.messages === 1 ? '1 messaggio, firmato' : `${impact.messages} messaggi, firmati`} «{ANON_NAME}»: le discussioni restano comprensibili</li>}
                {impact.transferred.map((x) => (
                  <li key={x.id}>«{x.title}» passa a {x.to.length > 0 ? x.to.map((p) => person(p).name).join(' o ') : `chi coordinerà ${spaceName(x.toScope)}`}</li>
                ))}
                {myDms > 0 && <li>{myDms === 1 ? '1 messaggio diretto' : `${myDms} messaggi diretti`}, solo per chi li ha ricevuti, firmati «{ANON_NAME}»</li>}
                {app.audit.some((e) => e.actorId === app.persona) && <li>Le modifiche ai permessi che hai fatto, nel registro, con l’autore anonimo</li>}
                {impact.messages === 0 && myDms === 0 && impact.transferred.length === 0 && !app.audit.some((e) => e.actorId === app.persona) && <li>Nulla: non hai contributi condivisi</li>}
              </ul>
            </div>
          </div>
          <p className="hint">Ti consigliamo di scaricare prima una copia.</p>
          <div className="confirm-field">
            <label className="check">
              <input id={`${uid}-ok`} type="checkbox" checked={ok} onChange={(e) => { setOk(e.target.checked); setErr(''); }}
                aria-invalid={!!err} aria-describedby={err ? `${uid}-err` : undefined} />
              <span>Ho capito che dopo {COOLING_OFF_DAYS} giorni la cancellazione non si può annullare</span>
            </label>
            {err && <p id={`${uid}-err`} className="field-error"><Icon name="alert" size={16} /> {err}</p>}
          </div>
          <button type="submit" className="btn btn-danger"><Icon name="trash" size={16} /> Richiedi la cancellazione</button>
        </form>
      )}
    </section>
  );
}

/** Avviso visibile ovunque finché la cancellazione è in sospeso: l'annullamento è sempre a un tocco. */
export function DeletionPending() {
  const app = useApp();
  if (!app.deletion) return null;
  return (
    <div className="notice notice-warn deletion-banner">
      <Icon name="clock" />
      <div>
        <p className="notice-title">Il tuo account sarà cancellato il {deletionDate(app.deletion.scheduledFor)}</p>
        <p>Fino ad allora puoi usare ORA! come sempre.</p>
        <button type="button" className="btn btn-secondary btn-small" onClick={() => { app.cancelDeletion(); app.notify('Cancellazione annullata. Il tuo account resta attivo.'); }}>
          Annulla la cancellazione
        </button>
      </div>
    </div>
  );
}
