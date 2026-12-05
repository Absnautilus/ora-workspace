import { useId, useState } from 'react';
import { can } from '../auth/engine';
import type { Grant, LinkItem, LinkService } from '../auth/types';
import { directory as dir } from '../data/fixtures';
import { EXTERNAL_PERMISSIONS, group, hostOf, linksIn, membershipIn, org, parseLink, SERVICE_LABEL, serviceNameOf, spaceName } from '../data/selectors';
import { useApp } from '../state/app';
import { Icon } from './Icon';
import { Modal } from './ui';

const ICON: Record<LinkService, string> = {
  archivio: 'svc-archivio', social: 'svc-social', riunione: 'svc-riunione', modulo: 'svc-modulo', chat: 'svc-chat', sito: 'svc-sito',
};
/** Canali verso l'esterno prima, strumenti di lavoro dopo: due domande diverse («dove ci trovano?», «dove lavoriamo?»). */
const GROUPS: { id: string; title: string; services: LinkService[] }[] = [
  { id: 'lavoro', title: 'Strumenti di lavoro', services: ['archivio', 'riunione', 'chat', 'modulo'] },
  { id: 'pubblici', title: 'Canali pubblici', services: ['social', 'sito'] },
];

type Audience = 'spazio' | 'discendenti' | 'rete';

/** Chi vede il collegamento, tradotto in concessioni di sola lettura. */
function grantsFor(spaceId: string, a: Audience): Grant[] {
  if (a === 'rete') return [{ subject: { type: 'org', id: 'naz', includeDescendants: true }, right: 'lettura' }];
  if (group(spaceId)) return [{ subject: { type: 'group', id: spaceId }, right: 'lettura' }];
  return [{ subject: { type: 'org', id: spaceId, includeDescendants: a === 'discendenti' }, right: 'lettura' }];
}

function audienceText(l: LinkItem): string {
  const g = l.grants.filter((x) => x.subject.type !== 'person');
  if (g.length === 0) return 'Solo chi l’ha aggiunto';
  if (g.some((x) => x.subject.type === 'org' && x.subject.id === 'naz' && x.subject.includeDescendants)) return 'Tutta la rete';
  return g.map((x) => spaceName(x.subject.id) + (x.subject.type === 'org' && x.subject.includeDescendants ? ' e spazi sotto' : '')).join(' e ');
}

/** Nel prototipo gli indirizzi sono inventati: non si aprono, un avviso dice dove porterebbero. */
function useOpen() {
  const app = useApp();
  return (e: React.MouseEvent, l: LinkItem) => {
    e.preventDefault();
    app.notify(`Prototipo: qui si aprirebbe ${hostOf(l.url)} in una nuova scheda.`);
  };
}

export function LinksSection({ spaceId }: { spaceId: string }) {
  const app = useApp();
  const open = useOpen();
  const [adding, setAdding] = useState(false);
  const list = linksIn(app.persona, spaceId, app.links);
  const m = membershipIn(app.persona, spaceId);
  const canAdd = !!m && m.status === 'attiva' && (m.role === 'coordinatore' || m.role === 'collaboratore');
  const isCoord = m?.status === 'attiva' && m.role === 'coordinatore';

  const copy = async (l: LinkItem) => {
    try { await navigator.clipboard.writeText(l.url); app.notify('Indirizzo copiato.'); }
    catch { app.notify('Non è stato possibile copiare. Tieni premuto sul collegamento per copiarlo.'); }
  };
  const remove = (l: LinkItem) => {
    const removed = app.removeLink(l.id);
    if (removed) app.notify(`«${l.title}» rimosso.`, () => app.restoreLink(removed));
  };

  return (
    <section aria-labelledby={`ln-h-${spaceId}`} className="block">
      <div className="section-head">
        <h2 id={`ln-h-${spaceId}`} className="h-section">Collegamenti <span className="count">{list.length}</span></h2>
        {canAdd && <button className="btn btn-secondary btn-small" onClick={() => setAdding(true)}><Icon name="plus" size={18} /> Aggiungi</button>}
      </div>
      {list.length === 0 ? (
        <div className="links-empty">
          <p className="muted">{canAdd ? 'Ancora nessun collegamento. Aggiungi la cartella condivisa, i social o la stanza delle riunioni: chi entra li trova qui.' : 'Nessun collegamento visibile per te.'}</p>
        </div>
      ) : GROUPS.map((gr) => {
        const items = list.filter((l) => gr.services.includes(l.service));
        if (items.length === 0) return null;
        return (
          <div key={gr.id} className="links-group">
            <h3 className="links-group-h">{gr.title}</h3>
            <ul className="link-list">
              {items.map((l) => {
                const mine = l.ownerId === app.persona;
                const canRemove = (mine || (isCoord && l.homeScope.id === spaceId)) && can(dir, app.persona, l, 'lettura');
                return (
                  <li key={l.id} className={`link-row svc-${l.service}`}>
                    <span className="link-icon" aria-hidden="true"><Icon name={ICON[l.service]} size={20} /></span>
                    <span className="link-main">
                      <a className="link-title stretched" href={l.url} target="_blank" rel="noopener noreferrer" onClick={(e) => open(e, l)}>
                        {l.title}<span className="sr-only"> ({serviceNameOf(l.url)}, si apre in una nuova scheda)</span>
                        <Icon name="external" size={14} />
                      </a>
                      <span className="link-meta">
                        <span className="link-svc">{serviceNameOf(l.url)}</span>
                        <span aria-hidden="true">·</span>
                        <span><span className="sr-only">Visibile a: </span><Icon name="eye" size={13} /> {audienceText(l)}</span>
                        {l.homeScope.id !== spaceId && <><span aria-hidden="true">·</span><span>da {spaceName(l.homeScope.id)}</span></>}
                      </span>
                      {l.note && <span className="link-note">{l.note}</span>}
                    </span>
                    <span className="link-actions">
                      <button className="icon-btn" onClick={() => copy(l)} aria-label={`Copia l’indirizzo di ${l.title}`}><Icon name="copy" size={18} /></button>
                      {canRemove && <button className="icon-btn" onClick={() => remove(l)} aria-label={`Rimuovi ${l.title}`}><Icon name="trash" size={18} /></button>}
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
      {canAdd && <AddLinkDialog open={adding} onClose={() => setAdding(false)} spaceId={spaceId} />}
    </section>
  );
}

function AddLinkDialog({ open, onClose, spaceId }: { open: boolean; onClose: () => void; spaceId: string }) {
  const app = useApp();
  const uid = useId();
  const [url, setUrl] = useState('');
  const [title, setTitle] = useState('');
  const [note, setNote] = useState('');
  const [aud, setAud] = useState<Audience | null>(null);
  const [errors, setErrors] = useState<{ url?: string; title?: string }>({});
  const parsed = url.trim() ? parseLink(url) : null;
  const service = parsed?.ok ? parsed.service : null;
  // Pubblico di default suggerito dal tipo: i canali pubblici a tutta la rete, il resto allo spazio.
  const audience: Audience = aud ?? (service === 'social' || service === 'sito' ? 'rete' : 'spazio');
  const isOrg = !!org(spaceId);
  const existing = parsed?.ok ? app.links.find((l) => parseLink(l.url).ok && (parseLink(l.url) as { url: string }).url === parsed.url) : undefined;
  const existingHere = existing && (existing.homeScope.id === spaceId || existing.grants.some((g) => g.subject.id === spaceId));
  const canLinkExisting = existing && !existingHere && can(dir, app.persona, existing, 'gestione');

  const reset = () => { setUrl(''); setTitle(''); setNote(''); setAud(null); setErrors({}); };
  const close = () => { reset(); onClose(); };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const er: typeof errors = {};
    if (!parsed || !parsed.ok) er.url = parsed && !parsed.ok ? parsed.error : 'Incolla un indirizzo.';
    else if (existingHere) er.url = `Questo collegamento c’è già in questo spazio: «${existing!.title}».`;
    else if (existing && !canLinkExisting) er.url = `Questo collegamento esiste già in ${spaceName(existing.homeScope.id)}. Chiedi a chi l’ha aggiunto di mostrarlo anche qui, così resta uno solo.`;
    const t = title.trim() || (parsed?.ok ? suggestTitle(parsed.serviceName, parsed.service) : '');
    if (!existing && t.length < 3) er.title = 'Scrivi un titolo di almeno 3 caratteri.';
    setErrors(er);
    if (er.url || er.title) {
      // Il focus va al primo campo con errore; il messaggio è collegato con aria-describedby.
      requestAnimationFrame(() => document.getElementById(er.url ? `${uid}-url` : `${uid}-title`)?.focus());
      return;
    }
    if (existing && canLinkExisting) {
      grantsFor(spaceId, 'spazio').forEach((g) => app.addLinkGrant(existing.id, g));
      app.notify(`«${existing.title}» ora compare anche qui. È lo stesso collegamento: se cambia, cambia ovunque.`);
      close();
      return;
    }
    const p = parsed as Extract<typeof parsed, { ok: true }>;
    const l: LinkItem = {
      id: `ln-${Date.now().toString(36)}`, url: p.url, title: t, note: note.trim() || undefined, service: p.service,
      ownerId: app.persona, homeScope: { type: isOrg ? 'org' : 'group', id: spaceId }, grants: grantsFor(spaceId, audience),
    };
    app.addLink(l);
    app.notify(`Collegamento «${t}» aggiunto.`, () => app.removeLink(l.id));
    close();
  };

  const urlErrId = `${uid}-url-err`;
  const titleErrId = `${uid}-title-err`;
  return (
    <Modal open={open} onClose={close} title="Aggiungi un collegamento"
      footer={<>
        <button className="btn btn-secondary" onClick={close}>Annulla</button>
        <button className="btn btn-primary" type="submit" form={`${uid}-form`}>{existing && canLinkExisting && !existingHere ? 'Mostra anche qui' : 'Aggiungi'}</button>
      </>}>
      <form id={`${uid}-form`} onSubmit={submit} noValidate>
        <div className="field">
          <label htmlFor={`${uid}-url`}>Indirizzo</label>
          <input id={`${uid}-url`} type="url" inputMode="url" autoComplete="url" data-autofocus value={url}
            placeholder="https://drive.google.com/…"
            onChange={(e) => { setUrl(e.target.value); setErrors((x) => ({ ...x, url: undefined })); }}
            aria-invalid={!!errors.url} aria-describedby={`${uid}-url-help${errors.url ? ` ${urlErrId}` : ''}`} />
          <p id={`${uid}-url-help`} className="hint">Cartelle, documenti, social, gruppi chat, stanze per le riunioni, moduli.</p>
          {errors.url && <p id={urlErrId} className="field-error"><Icon name="alert" size={16} /> {errors.url}</p>}
          {parsed?.ok && !errors.url && (
            <p className="detected" role="status"><Icon name={ICON[parsed.service]} size={16} /> Riconosciuto: <strong>{parsed.serviceName}</strong> · {SERVICE_LABEL[parsed.service]}</p>
          )}
        </div>

        {existing && canLinkExisting && !existingHere ? (
          <div className="notice">
            <Icon name="link" />
            <div>
              <p className="notice-title">Esiste già in {spaceName(existing.homeScope.id)}: «{existing.title}»</p>
              <p>Invece di crearne una copia, lo mostriamo anche in questo spazio. Se cambia l’indirizzo, si aggiorna ovunque.</p>
            </div>
          </div>
        ) : (
          <>
            <div className="field">
              <label htmlFor={`${uid}-title`}>Titolo</label>
              <input id={`${uid}-title`} type="text" value={title} maxLength={80}
                placeholder={parsed?.ok ? suggestTitle(parsed.serviceName, parsed.service) : 'Es. Cartella dei volantini'}
                onChange={(e) => { setTitle(e.target.value); setErrors((x) => ({ ...x, title: undefined })); }}
                aria-invalid={!!errors.title} aria-describedby={`${uid}-title-help${errors.title ? ` ${titleErrId}` : ''}`} />
              <p id={`${uid}-title-help`} className="hint">Se lo lasci vuoto usiamo il suggerimento.</p>
              {errors.title && <p id={titleErrId} className="field-error"><Icon name="alert" size={16} /> {errors.title}</p>}
            </div>
            <div className="field">
              <label htmlFor={`${uid}-note`}>Nota <span className="optional">facoltativa</span></label>
              <input id={`${uid}-note`} type="text" value={note} maxLength={140} onChange={(e) => setNote(e.target.value)} placeholder="Es. Chiedi l’accesso in modifica a Luca" />
            </div>
            <fieldset className="radio-list">
              <legend>Chi lo vede in ORA!</legend>
              {([
                ['spazio', `Chi fa parte di ${spaceName(spaceId)}`, 'Consigliato per cartelle, chat e riunioni.'],
                ...(isOrg ? [['discendenti', `${spaceName(spaceId)} e gli spazi sotto`, 'Anche i circoli e i livelli inferiori.']] : []),
                ['rete', 'Tutta la rete', 'Per canali già pubblici: social e sito.'],
              ] as [Audience, string, string][]).map(([v, l, h]) => (
                <label key={v} className="radio">
                  <input type="radio" name={`${uid}-aud`} checked={audience === v} onChange={() => setAud(v)} />
                  <span><strong>{l}</strong><span className="hint block">{h}</span></span>
                </label>
              ))}
            </fieldset>
            {service && EXTERNAL_PERMISSIONS.includes(service) && (
              <div className="notice notice-warn">
                <Icon name="lock" />
                <div>
                  <p className="notice-title">I permessi di {parsed?.ok ? parsed.serviceName : 'quel servizio'} restano separati</p>
                  <p>ORA! decide chi vede il collegamento, non chi può aprire il contenuto. Concedi l’accesso anche lì a chi deve leggerlo o modificarlo.</p>
                </div>
              </div>
            )}
          </>
        )}
      </form>
    </Modal>
  );
}

function suggestTitle(serviceName: string, s: LinkService): string {
  if (s === 'social') return `${serviceName} dello spazio`;
  if (s === 'riunione') return 'Stanza per le riunioni';
  if (s === 'chat') return `Gruppo ${serviceName}`;
  if (s === 'modulo') return 'Modulo';
  if (s === 'archivio') return `Cartella ${serviceName}`;
  return serviceName;
}
