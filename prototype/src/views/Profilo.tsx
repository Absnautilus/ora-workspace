import { useId, useMemo, useRef, useState } from 'react';
import { canSeeProfile, membershipsOf, profileFieldVisible } from '../auth/engine';
import type { Profile, ProfileAudience } from '../auth/types';
import { Icon } from '../components/Icon';
import { SpaceChip, SpaceMark } from '../components/Space';
import { EmptyState, PageHeader, StateView } from '../components/ui';
import { directory as dir } from '../data/fixtures';
import { hostOf, parseLink, person, ROLE_LABEL, serviceNameOf, spaceName } from '../data/selectors';
import { MieiDati } from './MieiDati';
import { messageCheck, reasonText, WriteButton } from '../components/DirectThread';
import { messagesBetween } from '../data/directMessages';
import { useApp } from '../state/app';
import { href } from '../state/router';

type Field = keyof Profile['visibility'];

export const AUDIENCE_LABEL: Record<ProfileAudience, string> = {
  spazi: 'Chi condivide uno spazio con te',
  coordinatori: 'Solo chi coordina i tuoi spazi',
  solo_io: 'Solo tu',
};
const FIELD_LABEL: Record<Field, string> = { bio: 'presentazione', skills: 'competenze', availability: 'disponibilità', phone: 'telefono', links: 'collegamenti' };

export const SKILLS = ['Grafica', 'Social media', 'Scrittura', 'Fotografia', 'Video', 'Logistica', 'Organizzazione eventi', 'Formazione', 'Traduzioni', 'Informatica'];
export const AVAILABILITY = ['Mattine feriali', 'Sere feriali', 'Weekend', 'Occasionalmente'];
export const CONTACT: Record<Profile['contactPref'], string> = { ora: 'Messaggi in ORA!', email: 'Email', telefono: 'Telefono' };
const BIO_MAX = 280;
const MAX_LINKS = 5;

export function blankProfile(id: string): Profile {
  return {
    personId: id, displayName: person(id).name, skills: [], availability: [], contactPref: 'ora', links: [],
    visibility: { bio: 'spazi', skills: 'spazi', availability: 'spazi', phone: 'coordinatori', links: 'spazi' },
  };
}
const emailOf = (id: string) => `${person(id).name.toLowerCase().replace(/[^a-z ]/g, '').trim().replace(/\s+/g, '.')}@esempio.org`;

export function Profilo({ id }: { id?: string }) {
  const app = useApp();
  if (id === 'dati') return <MieiDati />;
  if (id && id !== app.persona) return <OtherProfile id={id} />;
  return <MyProfile key={app.persona} />;
}

// ——— Profilo di un'altra persona: solo i campi che il motore consente ———

function OtherProfile({ id }: { id: string }) {
  const app = useApp();
  const exists = dir.people.some((p) => p.id === id);
  if (!exists || !canSeeProfile(dir, app.persona, id)) {
    return (
      <>
        <PageHeader title="Profilo non disponibile" back={{ href: href({ section: 'spazi' }), label: 'Spazi' }} />
        <EmptyState title="Non puoi vedere questo profilo">
          <p>I profili sono visibili solo a chi condivide almeno uno spazio con la persona o lo coordina.</p>
        </EmptyState>
      </>
    );
  }
  const p = app.profiles[id] ?? blankProfile(id);
  const show = (f: Field) => profileFieldVisible(dir, app.persona, id, p.visibility[f]);
  const mine = new Set(membershipsOf(dir, app.persona).filter((m) => m.status === 'attiva').map((m) => m.scope.id));
  const common = membershipsOf(dir, id).filter((m) => m.status === 'attiva' && mine.has(m.scope.id));
  // Richieste in attesa verso spazi che coordino: il motivo per cui vedo il profilo.
  const requests = dir.memberships.filter((m) => m.personId === id && m.status === 'in_attesa' && dir.memberships.some((c) => c.personId === app.persona && c.status === 'attiva' && c.role === 'coordinatore' && c.scope.id === m.scope.id));
  return (
    <>
      <PageHeader title={p.displayName} back={{ href: href({ section: 'spazi' }), label: 'Spazi' }} />
      <StateView label="il profilo" isEmpty={false} empty={null}>
        <div className="profile-layout profile-layout-view">
          <section aria-labelledby="pc-info">
            <h2 id="pc-info" className="sr-only">Cosa condivide con te</h2>
            <ProfileCard p={p} show={show} />
            <WriteAction id={id} />
          </section>
          <aside className="aside-card" aria-labelledby="pc-common">
            <h2 id="pc-common" className="h-small">Spazi in comune <span className="count">{common.length}</span></h2>
            {requests.map((r) => (
              <div key={r.scope.id} className="notice notice-compact">
                <Icon name="join" />
                <div>
                  <p className="notice-title">Ha chiesto di entrare in {spaceName(r.scope.id)}</p>
                  <p className="hint">Vedi il profilo perché coordini lo spazio e devi decidere.</p>
                  <a className="btn btn-small btn-primary" href={href({ section: 'spazi', id: r.scope.id, tab: 'gestione' })}>Vai alla richiesta</a>
                </div>
              </div>
            ))}
            {common.length === 0 ? <p className="muted">Nessuno spazio in comune.</p> : (
              <ul className="nested-list">
                {common.map((m) => (
                  <li key={m.scope.id} className="nested-row">
                    <SpaceMark id={m.scope.id} />
                    <span className="nested-main">
                      <a className="stretched" href={href({ section: 'spazi', id: m.scope.id })}>{spaceName(m.scope.id)}</a>
                      <span className="hint">{ROLE_LABEL[m.role]}</span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </aside>
        </div>
      </StateView>
    </>
  );
}

/** Scheda del profilo così come la vede qualcuno. I campi nascosti non sono nel DOM. */
function ProfileCard({ p, show, hiddenNote }: { p: Profile; show: (f: Field) => boolean; hiddenNote?: boolean }) {
  const app = useApp();
  const initials = p.displayName.trim().split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase() || '?';
  const hidden = (Object.keys(FIELD_LABEL) as Field[]).filter((f) => !show(f) && hasValue(p, f));
  const nothing = !(['bio', 'skills', 'availability', 'phone', 'links'] as Field[]).some((f) => show(f) && hasValue(p, f));
  return (
    <article className="profile-card" aria-label={`Profilo di ${p.displayName}`}>
      <header className="pc-head">
        <span className="avatar avatar-lg" aria-hidden="true">{initials}</span>
        <div>
          <p className="pc-name">{p.displayName || 'Senza nome'}</p>
          {p.pronouns && <p className="hint">{p.pronouns}</p>}
        </div>
      </header>
      {show('bio') && p.bio && <p className="pc-bio">{p.bio}</p>}
      {show('skills') && p.skills.length > 0 && (
        <div className="pc-block">
          <h3 className="pc-h">Può dare una mano con</h3>
          <ul className="tag-list">{p.skills.map((s) => <li key={s} className="tag">{s}</li>)}</ul>
        </div>
      )}
      {show('availability') && p.availability.length > 0 && (
        <div className="pc-block"><h3 className="pc-h">Disponibilità</h3><p>{p.availability.join(' · ')}</p></div>
      )}
      <div className="pc-block">
        <h3 className="pc-h">Come contattarl{p.pronouns === 'lui' ? 'o' : p.pronouns === 'lei' ? 'a' : 'ə'}</h3>
        <p>Preferisce: {CONTACT[p.contactPref]}</p>
        {show('phone') && p.phone && <p><a href={`tel:${p.phone.replace(/\s/g, '')}`}><Icon name="phone" size={16} /> {p.phone}</a></p>}
      </div>
      {show('links') && p.links.length > 0 && (
        <div className="pc-block">
          <h3 className="pc-h">Collegamenti</h3>
          <ul className="pc-links">
            {p.links.map((l) => (
              <li key={l.id}>
                <a href={l.url} target="_blank" rel="noopener noreferrer" onClick={(e) => { e.preventDefault(); app.notify(`Prototipo: qui si aprirebbe ${hostOf(l.url)} in una nuova scheda.`); }}>
                  {l.label || serviceNameOf(l.url)}<span className="sr-only"> (si apre in una nuova scheda)</span> <Icon name="external" size={14} />
                </a>
                <span className="hint"> {hostOf(l.url)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
      {nothing && <p className="muted">Nessun’altra informazione condivisa.</p>}
      {hiddenNote && hidden.length > 0 && (
        <p className="pc-hidden"><Icon name="lock" size={14} /> Non vede: {hidden.map((f) => FIELD_LABEL[f]).join(', ')}.</p>
      )}
    </article>
  );
}

function hasValue(p: Profile, f: Field) {
  const v = p[f];
  return Array.isArray(v) ? v.length > 0 : !!v;
}

// ——— Il mio profilo: modifica, con anteprima di come mi vedono gli altri ———

type Errors = Partial<Record<'name' | 'bio' | 'phone' | 'link', string>>;

function MyProfile() {
  const app = useApp();
  const uid = useId();
  const saved = app.profiles[app.persona] ?? blankProfile(app.persona);
  const [p, setP] = useState<Profile>(saved);
  const [errors, setErrors] = useState<Errors>({});
  const [linkUrl, setLinkUrl] = useState('');
  const [linkLabel, setLinkLabel] = useState('');
  const [customSkill, setCustomSkill] = useState('');
  const [viewer, setViewer] = useState<'spazi' | 'coordinatori'>('spazi');
  const summaryRef = useRef<HTMLDivElement>(null);
  const dirty = useMemo(() => JSON.stringify(p) !== JSON.stringify(saved), [p, saved]);
  const set = <K extends keyof Profile>(k: K, v: Profile[K]) => setP((x) => ({ ...x, [k]: v }));
  const setVis = (f: Field, a: ProfileAudience) => setP((x) => ({ ...x, visibility: { ...x.visibility, [f]: a } }));
  const toggle = (k: 'skills' | 'availability', v: string) => set(k, p[k].includes(v) ? p[k].filter((x) => x !== v) : [...p[k], v]);
  const memberships = membershipsOf(dir, app.persona).filter((m) => m.status === 'attiva');

  const validate = (): Errors => {
    const e: Errors = {};
    if (p.displayName.trim().length < 2) e.name = 'Scrivi il nome con cui vuoi comparire (almeno 2 caratteri).';
    if ((p.bio ?? '').length > BIO_MAX) e.bio = `La presentazione supera di ${(p.bio ?? '').length - BIO_MAX} caratteri il massimo di ${BIO_MAX}.`;
    if (p.phone && !/^\+?[0-9 ]{6,20}$/.test(p.phone.trim())) e.phone = 'Scrivi solo cifre e spazi, con il prefisso se serve. Esempio: +39 333 000 0000.';
    return e;
  };
  const save = (ev: React.FormEvent) => {
    ev.preventDefault();
    const e = validate();
    setErrors(e);
    if (Object.keys(e).length) { requestAnimationFrame(() => summaryRef.current?.focus()); return; }
    const before = saved;
    app.saveProfile({ ...p, displayName: p.displayName.trim(), bio: p.bio?.trim() || undefined, phone: p.phone?.trim() || undefined });
    app.notify('Profilo salvato.', () => app.saveProfile(before));
  };
  const addLink = () => {
    const r = parseLink(linkUrl);
    if (!r.ok) { setErrors((x) => ({ ...x, link: r.error })); document.getElementById(`${uid}-lurl`)?.focus(); return; }
    if (p.links.some((l) => parseLink(l.url).ok && (parseLink(l.url) as { url: string }).url === r.url)) { setErrors((x) => ({ ...x, link: 'Questo collegamento c’è già.' })); return; }
    set('links', [...p.links, { id: `pl-${Date.now().toString(36)}`, url: r.url, label: linkLabel.trim() || r.serviceName }]);
    setLinkUrl(''); setLinkLabel(''); setErrors((x) => ({ ...x, link: undefined }));
  };
  const addSkill = () => {
    const s = customSkill.trim();
    if (s.length < 2 || p.skills.some((x) => x.toLowerCase() === s.toLowerCase())) return;
    set('skills', [...p.skills, s]); setCustomSkill('');
  };
  const errList = Object.entries(errors).filter(([, v]) => v) as [keyof Errors, string][];
  const fieldId: Record<keyof Errors, string> = { name: `${uid}-name`, bio: `${uid}-bio`, phone: `${uid}-phone`, link: `${uid}-lurl` };
  const bioLen = (p.bio ?? '').length;
  const previewShow = (f: Field) => p.visibility[f] === 'spazi' || (viewer === 'coordinatori' && p.visibility[f] === 'coordinatori');

  return (
    <>
      <PageHeader title="Il tuo profilo" subtitle="Solo il nome è necessario. Tutto il resto è facoltativo e decidi tu chi lo vede." />
      <a className="more-link preview-jump" href={`#${uid}-pv`} onClick={(e) => { e.preventDefault(); const h = document.getElementById(`${uid}-pv`); h?.scrollIntoView({ block: 'start' }); h?.focus(); }}><Icon name="eye" size={16} /> Vedi come ti vedono gli altri</a>
      <StateView label="il profilo" isEmpty={false} empty={null}>
        <form className="profile-layout" onSubmit={save} noValidate>
          <div className="profile-form">
            {errList.length > 0 && (
              <div className="notice notice-error" role="alert" tabIndex={-1} ref={summaryRef} aria-labelledby={`${uid}-errh`}>
                <Icon name="alert" />
                <div>
                  <p className="notice-title" id={`${uid}-errh`}>Da correggere prima di salvare</p>
                  <ul className="err-list">{errList.map(([k, v]) => <li key={k}><a href={`#${fieldId[k]}`} onClick={(e) => { e.preventDefault(); document.getElementById(fieldId[k])?.focus(); }}>{v}</a></li>)}</ul>
                </div>
              </div>
            )}

            <section className="card form-card" aria-labelledby={`${uid}-s1`}>
              <h2 id={`${uid}-s1`} className="h-section">Chi sei</h2>
              <div className="field">
                <label htmlFor={`${uid}-name`}>Nome visualizzato</label>
                <input id={`${uid}-name`} type="text" autoComplete="name" value={p.displayName} onChange={(e) => set('displayName', e.target.value)}
                  aria-invalid={!!errors.name} aria-describedby={errors.name ? `${uid}-name-err` : `${uid}-name-h`} />
                <p id={`${uid}-name-h`} className="hint">Lo vede chi condivide uno spazio con te.</p>
                {errors.name && <p id={`${uid}-name-err`} className="field-error"><Icon name="alert" size={16} /> {errors.name}</p>}
              </div>
              <div className="field">
                <label htmlFor={`${uid}-pron`}>Pronomi <span className="optional">facoltativo</span></label>
                <input id={`${uid}-pron`} type="text" list={`${uid}-pron-l`} value={p.pronouns ?? ''} maxLength={20} onChange={(e) => set('pronouns', e.target.value || undefined)} placeholder="Es. lei, lui, loro" />
                <datalist id={`${uid}-pron-l`}><option value="lei" /><option value="lui" /><option value="loro" /></datalist>
              </div>
              <div className="field field-wide">
                <div className="label-row">
                  <label htmlFor={`${uid}-bio`}>Presentazione <span className="optional">facoltativa</span></label>
                  <VisSelect f="bio" value={p.visibility.bio} onChange={setVis} uid={uid} />
                </div>
                <textarea id={`${uid}-bio`} rows={3} value={p.bio ?? ''} onChange={(e) => set('bio', e.target.value)}
                  placeholder="Due righe su di te: da dove vieni, cosa ti piace fare nell’associazione."
                  aria-invalid={!!errors.bio} aria-describedby={`${uid}-bio-c${errors.bio ? ` ${uid}-bio-err` : ''}`} />
                <p id={`${uid}-bio-c`} className={`hint counter ${bioLen > BIO_MAX ? 'is-over' : ''}`}>
                  {bioLen > BIO_MAX ? `${bioLen - BIO_MAX} caratteri di troppo` : `${BIO_MAX - bioLen} caratteri disponibili`}
                </p>
                {/* Annuncio solo vicino al limite, per non parlare a ogni tasto. */}
                <span className="sr-only" aria-live="polite">{bioLen > BIO_MAX - 20 ? (bioLen > BIO_MAX ? `${bioLen - BIO_MAX} caratteri di troppo` : `${BIO_MAX - bioLen} caratteri disponibili`) : ''}</span>
                {errors.bio && <p id={`${uid}-bio-err`} className="field-error"><Icon name="alert" size={16} /> {errors.bio}</p>}
              </div>
            </section>

            <section className="card form-card" aria-labelledby={`${uid}-s2`}>
              <h2 id={`${uid}-s2`} className="h-section">Come puoi dare una mano</h2>
              <p className="hint">Serve a chi coordina per trovare chi può aiutare in un gruppo. Non viene usato per altro.</p>
              <fieldset>
                <div className="label-row"><legend>Competenze</legend><VisSelect f="skills" value={p.visibility.skills} onChange={setVis} uid={uid} /></div>
                <div className="chip-checks">
                  {[...SKILLS, ...p.skills.filter((s) => !SKILLS.includes(s))].map((s) => (
                    <label key={s} className="chip-check"><input type="checkbox" checked={p.skills.includes(s)} onChange={() => toggle('skills', s)} /><span>{s}</span></label>
                  ))}
                </div>
                <div className="inline-add">
                  <label htmlFor={`${uid}-sk`} className="sr-only">Altra competenza</label>
                  <input id={`${uid}-sk`} type="text" value={customSkill} maxLength={30} placeholder="Altra competenza" onChange={(e) => setCustomSkill(e.target.value)}
                    onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addSkill(); } }} />
                  <button type="button" className="btn btn-secondary" onClick={addSkill} disabled={customSkill.trim().length < 2}><Icon name="plus" size={18} /> Aggiungi</button>
                </div>
              </fieldset>
              <fieldset>
                <div className="label-row"><legend>Quando sei disponibile</legend><VisSelect f="availability" value={p.visibility.availability} onChange={setVis} uid={uid} /></div>
                <div className="chip-checks">
                  {AVAILABILITY.map((s) => (
                    <label key={s} className="chip-check"><input type="checkbox" checked={p.availability.includes(s)} onChange={() => toggle('availability', s)} /><span>{s}</span></label>
                  ))}
                </div>
              </fieldset>
            </section>

            <section className="card form-card" aria-labelledby={`${uid}-s3`}>
              <h2 id={`${uid}-s3`} className="h-section">Contatti</h2>
              <div className="field field-wide">
                <span className="label">Email dell’account</span>
                <p className="readonly-value">{emailOf(app.persona)} <span className="hint">· visibile solo a te e alla segreteria</span></p>
              </div>
              <div className="field field-wide">
                <div className="label-row">
                  <label htmlFor={`${uid}-phone`}>Telefono <span className="optional">facoltativo</span></label>
                  <VisSelect f="phone" value={p.visibility.phone} onChange={setVis} uid={uid} />
                </div>
                <input id={`${uid}-phone`} type="tel" autoComplete="tel" inputMode="tel" value={p.phone ?? ''} onChange={(e) => set('phone', e.target.value || undefined)}
                  aria-invalid={!!errors.phone} aria-describedby={errors.phone ? `${uid}-phone-err` : undefined} />
                {errors.phone && <p id={`${uid}-phone-err`} className="field-error"><Icon name="alert" size={16} /> {errors.phone}</p>}
              </div>
              <fieldset className="radio-list radio-inline">
                <legend>Come preferisci essere contattat{p.pronouns === 'lui' ? 'o' : p.pronouns === 'lei' ? 'a' : 'ə'}</legend>
                {(Object.keys(CONTACT) as Profile['contactPref'][]).map((c) => (
                  <label key={c} className="radio"><input type="radio" name={`${uid}-cp`} checked={p.contactPref === c} onChange={() => set('contactPref', c)} /><span>{CONTACT[c]}</span></label>
                ))}
              </fieldset>
            </section>

            <MessagesSettings uid={uid} value={p.messagesFrom ?? 'spazi'} onChange={(v) => set('messagesFrom', v)} />

            <section className="card form-card" aria-labelledby={`${uid}-s4`}>
              <div className="label-row">
                <h2 id={`${uid}-s4`} className="h-section">Collegamenti personali</h2>
                <VisSelect f="links" value={p.visibility.links} onChange={setVis} uid={uid} />
              </div>
              <p className="hint">Portfolio, sito, profili social che vuoi mostrare. Massimo {MAX_LINKS}.</p>
              {p.links.length > 0 && (
                <ul className="link-list link-list-compact">
                  {p.links.map((l) => (
                    <li key={l.id} className="link-row">
                      <span className="link-main"><span className="link-title">{l.label}</span><span className="link-meta">{hostOf(l.url)}</span></span>
                      <span className="link-actions">
                        <button type="button" className="icon-btn" aria-label={`Rimuovi ${l.label}`} onClick={() => set('links', p.links.filter((x) => x.id !== l.id))}><Icon name="trash" size={18} /></button>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
              {p.links.length < MAX_LINKS ? (
                <div className="link-add">
                  <div className="field">
                    <label htmlFor={`${uid}-lurl`}>Indirizzo</label>
                    <input id={`${uid}-lurl`} type="url" inputMode="url" value={linkUrl} placeholder="https://…" onChange={(e) => { setLinkUrl(e.target.value); setErrors((x) => ({ ...x, link: undefined })); }}
                      onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addLink(); } }}
                      aria-invalid={!!errors.link} aria-describedby={errors.link ? `${uid}-l-err` : undefined} />
                  </div>
                  <div className="field">
                    <label htmlFor={`${uid}-llab`}>Etichetta <span className="optional">facoltativa</span></label>
                    <input id={`${uid}-llab`} type="text" value={linkLabel} maxLength={30} placeholder={(() => { const r = parseLink(linkUrl); return r.ok ? r.serviceName : 'Es. Portfolio'; })()} onChange={(e) => setLinkLabel(e.target.value)}
                      onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addLink(); } }} />
                  </div>
                  <button type="button" className="btn btn-secondary" onClick={addLink}><Icon name="plus" size={18} /> Aggiungi</button>
                  {errors.link && <p id={`${uid}-l-err`} className="field-error"><Icon name="alert" size={16} /> {errors.link}</p>}
                </div>
              ) : <p className="hint">Hai raggiunto il massimo di {MAX_LINKS} collegamenti.</p>}
            </section>

            <section className="card form-card" aria-labelledby={`${uid}-s5`}>
              <h2 id={`${uid}-s5`} className="h-section">I tuoi spazi <span className="count">{memberships.length}</span></h2>
              <p className="hint">Per uscire da uno spazio aprilo. Le appartenenze automatiche dipendono dalle regole del gruppo.</p>
              <ul className="nested-list">
                {memberships.map((m) => (
                  <li key={m.scope.id} className="nested-row">
                    <SpaceMark id={m.scope.id} />
                    <span className="nested-main">
                      <a className="stretched" href={href({ section: 'spazi', id: m.scope.id })}>{spaceName(m.scope.id)}</a>
                      <span className="hint">{ROLE_LABEL[m.role]}{m.derived && <> · automatico tramite <SpaceChip id={m.derived.sourceId} /></>}</span>
                    </span>
                    <Icon name="chevron" size={18} />
                  </li>
                ))}
              </ul>
            </section>

            <a className="helper-callout" href={href({ section: 'profilo', id: 'dati' })}>
              <span className="helper-callout-icon" aria-hidden="true"><Icon name="lock" size={20} /></span>
              <span><strong>I tuoi dati</strong><span className="hint block">Cosa conserviamo e perché, scarica una copia, cancella l’account.</span></span>
              <Icon name="chevron" size={18} />
            </a>
            <p className="privacy-note"><Icon name="lock" size={16} /> Non chiediamo né mostriamo opinioni politiche, appartenenze ad altre organizzazioni o dati sanitari. Le statistiche usano solo dati aggregati, mai il tuo profilo.</p>
          </div>

          <aside className="profile-preview" aria-labelledby={`${uid}-pv`}>
            <h2 id={`${uid}-pv`} className="h-small" tabIndex={-1}>Come ti vedono</h2>
            <fieldset className="seg">
              <legend className="sr-only">Anteprima per</legend>
              {([['spazi', 'Chi è nei tuoi spazi'], ['coordinatori', 'Chi li coordina']] as const).map(([v, l]) => (
                <label key={v} className="seg-opt"><input type="radio" name={`${uid}-viewer`} checked={viewer === v} onChange={() => setViewer(v)} /><span>{l}</span></label>
              ))}
            </fieldset>
            <ProfileCard p={p} show={previewShow} hiddenNote />
            <p className="hint">Chi non condivide spazi con te non vede il tuo profilo, nemmeno il nome.</p>
          </aside>

          <div className={`save-bar ${dirty ? 'is-dirty' : ''}`}>
            <p className="save-state" role="status">{dirty ? 'Modifiche non salvate' : 'Tutto salvato'}</p>
            <div className="row-actions">
              <button type="button" className="btn btn-secondary" disabled={!dirty} onClick={() => { setP(saved); setErrors({}); }}>Annulla modifiche</button>
              <button type="submit" className="btn btn-primary" disabled={!dirty}>Salva</button>
            </div>
          </div>
        </form>
      </StateView>
    </>
  );
}

function VisSelect({ f, value, onChange, uid }: { f: Field; value: ProfileAudience; onChange: (f: Field, a: ProfileAudience) => void; uid: string }) {
  const id = `${uid}-vis-${f}`;
  return (
    <span className="vis-select">
      <Icon name="eye" size={14} />
      <label htmlFor={id} className="sr-only">Chi vede {FIELD_LABEL[f]}</label>
      <select id={id} value={value} onChange={(e) => onChange(f, e.target.value as ProfileAudience)}>
        {(Object.keys(AUDIENCE_LABEL) as ProfileAudience[]).map((a) => <option key={a} value={a}>{AUDIENCE_LABEL[a]}</option>)}
      </select>
    </span>
  );
}

/** Sotto il profilo di un'altra persona: scrivere, oppure il motivo per cui non si può. */
function WriteAction({ id }: { id: string }) {
  const app = useApp();
  const c = messageCheck(app, id);
  const existing = messagesBetween(app.persona, id, app.dms).length > 0;
  return (
    <div className="write-action">
      {c.ok || existing ? <WriteButton to={id} className="btn btn-primary" /> : <p className="muted"><Icon name="lock" size={16} /> {reasonText(c, id)}</p>}
    </div>
  );
}

const MESSAGES_FROM: Record<ProfileAudience, string> = {
  spazi: 'Chi condivide uno spazio con te',
  coordinatori: 'Solo chi coordina i tuoi spazi',
  solo_io: 'Nessuno',
};

/** Chi può iniziare una conversazione diretta, e le persone bloccate (lo sblocco vale subito, non serve salvare). */
function MessagesSettings({ uid, value, onChange }: { uid: string; value: ProfileAudience; onChange: (v: ProfileAudience) => void }) {
  const app = useApp();
  const blocked = app.blocks.filter((b) => b.blockerId === app.persona);
  return (
    <section className="card form-card" aria-labelledby={`${uid}-sm`}>
      <h2 id={`${uid}-sm`} className="h-section">Messaggi diretti</h2>
      <fieldset className="radio-list" aria-describedby={`${uid}-smh`}>
        <legend>Chi può iniziare una conversazione con te</legend>
        {(Object.keys(MESSAGES_FROM) as ProfileAudience[]).map((a) => (
          <label key={a} className="radio"><input type="radio" name={`${uid}-mf`} checked={value === a} onChange={() => onChange(a)} /><span>{MESSAGES_FROM[a]}</span></label>
        ))}
      </fieldset>
      <p id={`${uid}-smh`} className="hint">A chi ti ha già scritto puoi sempre rispondere. Nessuno può scrivere a più persone insieme.</p>
      <h3 className="pc-h">Persone bloccate <span className="count">{blocked.length}</span></h3>
      {blocked.length === 0 ? (
        <p className="hint">Nessuna. Puoi bloccare una persona dalla conversazione con lei: non potrà scriverti e non riceverà avvisi.</p>
      ) : (
        <ul className="blocked-list">
          {blocked.map((b) => (
            <li key={b.blockedId}>
              <span>{person(b.blockedId).name}</span>
              <button type="button" className="btn btn-secondary btn-small" onClick={() => { app.unblockPerson(b.blockedId); app.notify(`Hai sbloccato ${person(b.blockedId).name}.`, () => app.blockPerson(b.blockedId)); }}>
                Sblocca<span className="sr-only"> {person(b.blockedId).name}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
