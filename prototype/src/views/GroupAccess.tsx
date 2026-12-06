import { useState } from 'react';
import { descendantsOf, groupDepth, joinOption, MAX_GROUP_DEPTH, rank } from '../auth/engine';
import type { Grant, JoinMode, JoinPolicy, JoinRule, Right, Role } from '../auth/types';
import { Icon } from '../components/Icon';
import { SpaceChip, SpaceMark } from '../components/Space';
import { Modal, PersonName } from '../components/ui';
import { InviteNotice } from '../components/Invites';
import { accessTemplates, directory as dir } from '../data/fixtures';
import { relative, group, JOIN_MODE, KIND_LABEL, membershipIn, objectSection, person, RIGHT_LABEL, ROLE_LABEL, ruleText, spaceName, SPACE_LABEL, spaceKind, subgroupsOf } from '../data/selectors';
import { useApp } from '../state/app';
import { href } from '../state/router';

/** Persone stimate che una regola fa entrare (numeri sintetici, solo per l'anteprima). */
function ruleReach(r: JoinRule): number {
  if (r.from.type === 'group') return group(r.from.id)?.members ?? 0;
  const ids = [r.from.id, ...(r.from.includeDescendants ? descendantsOf(dir, r.from.id) : [])];
  return dir.orgs.filter((o) => ids.includes(o.id)).reduce((n, o) => n + o.members, 0);
}

// ——— Per tutti: stato di ingresso e regole leggibili ———

export function JoinStatus({ groupId }: { groupId: string }) {
  const app = useApp();
  const opt = joinOption(dir, app.persona, groupId);
  const name = spaceName(groupId);
  const join = (role: Role) => {
    app.joinGroup(groupId, role);
    app.notify(`Ora fai parte di ${name}.`, () => app.leaveGroup(groupId));
  };

  switch (opt.kind) {
    case 'membro': {
      const m = opt.membership;
      return (
        <div className="join-status">
          <p className="pill-line"><Icon name="check" size={16} /> Ne fai parte · {ROLE_LABEL[m.role]}</p>
          {m.derived ? (
            <p className="hint join-why"><Icon name="auto" size={16} /> Automatico perché fai parte di <SpaceChip id={m.derived.sourceId} />. Se ne esci, esci anche da qui.</p>
          ) : m.role !== 'coordinatore' && (
            <button className="btn btn-ghost btn-small" onClick={() => { app.leaveGroup(groupId); app.notify(`Sei uscito/a da ${name}.`, () => app.joinGroup(groupId, m.role)); }}>
              <Icon name="leave" size={16} /> Esci dal gruppo
            </button>
          )}
        </div>
      );
    }
    case 'entra':
      return (
        <div className="notice notice-join">
          <Icon name="direct" />
          <div>
            <p className="notice-title">Puoi entrare subito</p>
            <p>{opt.rule && opt.sourceId ? <>Fai parte di <SpaceChip id={opt.sourceId} />: per questo gruppo non serve approvazione.</> : 'Il gruppo è aperto a tutta la rete.'}</p>
            <button className="btn btn-accent" onClick={() => join(opt.rule?.role ?? 'collaboratore')}><Icon name="join" size={18} /> Entra nel gruppo</button>
          </div>
        </div>
      );
    case 'richiedi':
      return (
        <div className="notice">
          <Icon name="info" />
          <div>
            <p className="notice-title">Si entra su richiesta</p>
            <p>Decide chi coordina il gruppo. Intanto vedi solo ciò che è condiviso con te o con i tuoi spazi.</p>
            <button className="btn btn-secondary" onClick={() => { app.requestJoin(groupId, 'collaboratore'); app.notify('Richiesta inviata. La risposta arriva nell’Inbox.', () => app.leaveGroup(groupId)); }}>
              <Icon name="join" size={18} /> Chiedi di partecipare
            </button>
          </div>
        </div>
      );
    case 'in_attesa':
      return (
        <div className="notice">
          <Icon name="clock" />
          <div>
            <p className="notice-title">Richiesta in attesa</p>
            <p>Chi coordina il gruppo deve approvarla. La risposta arriva nell’Inbox.</p>
            <button className="btn btn-ghost btn-small" onClick={() => { app.leaveGroup(groupId); app.notify('Richiesta ritirata.'); }}>Ritira la richiesta</button>
          </div>
        </div>
      );
    case 'invitato':
      return <InviteNotice groupId={groupId} />;
    case 'invito':
      return (
        <div className="notice">
          <Icon name="invite" />
          <div>
            <p className="notice-title">Si entra solo su invito</p>
            <p>Vedi solo ciò che è stato condiviso con te o con i tuoi spazi.</p>
          </div>
        </div>
      );
    case 'sospeso':
      return (
        <div className="notice notice-error">
          <Icon name="alert" />
          <div>
            <p className="notice-title">La tua partecipazione è sospesa</p>
            <p>Non vedi i contenuti del gruppo finché chi coordina non la riattiva. Le regole automatiche non ti fanno rientrare.</p>
          </div>
        </div>
      );
    default:
      return null;
  }
}

/** Card pubblica: come si entra in questo gruppo (trasparenza delle regole). */
export function EntryCard({ groupId }: { groupId: string }) {
  const g = group(groupId)!;
  return (
    <section aria-labelledby="entry-h" className="aside-card">
      <h2 id="entry-h" className="h-small">Come si entra</h2>
      <p className="entry-mode"><span className={`mode-badge mode-${g.policy.mode}`}>{JOIN_MODE[g.policy.mode].label}</span> {JOIN_MODE[g.policy.mode].help}</p>
      {g.policy.rules.length > 0 && (
        <>
          <p className="hint">Eccezioni decise da chi coordina:</p>
          <ul className="rule-list">
            {g.policy.rules.map((r) => <RuleRow key={r.id} rule={r} />)}
          </ul>
        </>
      )}
    </section>
  );
}

function RuleRow({ rule, onRemove }: { rule: JoinRule; onRemove?: () => void }) {
  const t = ruleText(rule);
  return (
    <li className="rule-row">
      <SpaceMark id={rule.from.id} size="sm" />
      <span className="rule-text">
        <span>{t.who}</span>
        <span className={`effect-badge effect-${rule.effect}`}><Icon name={rule.effect === 'automatico' ? 'auto' : 'direct'} size={12} />{t.effect}</span>
        {onRemove && <span className="hint">Circa {ruleReach(rule)} persone</span>}
      </span>
      {onRemove && (
        <button className="btn btn-secondary btn-small" onClick={onRemove}>
          <Icon name="trash" size={16} /> Rimuovi<span className="sr-only"> la regola per {spaceName(rule.from.id)}</span>
        </button>
      )}
    </li>
  );
}

export function SubgroupsCard({ groupId }: { groupId: string }) {
  const app = useApp();
  const subs = subgroupsOf(groupId);
  if (subs.length === 0) return null;
  return (
    <section aria-labelledby="sub-h" className="aside-card">
      <h2 id="sub-h" className="h-small">Sottogruppi <span className="count">{subs.length}</span></h2>
      <p className="hint">Squadre più piccole dentro il gruppo. Non ereditano i contenuti: ricevono solo ciò che viene condiviso con loro.</p>
      <ul className="nested-list">
        {subs.map((s) => {
          const m = membershipIn(app.persona, s.id);
          return (
            <li key={s.id} className="nested-row">
              <SpaceMark id={s.id} />
              <span className="nested-main">
                <a className="stretched" href={href({ section: 'spazi', id: s.id })}>{s.name}</a>
                <span className="hint">{JOIN_MODE[s.policy.mode].label} · {s.members} persone{m ? ` · ${ROLE_LABEL[m.role]}` : ''}</span>
              </span>
              <Icon name="chevron" size={18} />
            </li>
          );
        })}
      </ul>
    </section>
  );
}

// ——— Per chi coordina il gruppo ———

export function GroupManagement({ groupId }: { groupId: string }) {
  return (
    <>
      <EntrySettings groupId={groupId} />
      <Requests groupId={groupId} />
      <LinkedResources groupId={groupId} />
      <Subgroups groupId={groupId} />
    </>
  );
}

function EntrySettings({ groupId }: { groupId: string }) {
  const app = useApp();
  const g = group(groupId)!;
  const [adding, setAdding] = useState(false);
  const update = (policy: JoinPolicy, msg: string) => {
    const before = structuredClone(g.policy);
    app.setPolicy(groupId, policy);
    app.notify(msg, () => app.setPolicy(groupId, before));
  };
  return (
    <section aria-labelledby="es-h" className="block">
      <h2 id="es-h" className="h-section">Come si entra</h2>
      <div className="card">
        <fieldset>
          <legend>Modalità per chi non rientra in una regola</legend>
          <div className="radio-list">
            {(Object.keys(JOIN_MODE) as JoinMode[]).map((m) => (
              <label key={m} className="radio">
                <input type="radio" name="join-mode" checked={g.policy.mode === m} onChange={() => update({ ...g.policy, mode: m }, `Modalità di ingresso: ${JOIN_MODE[m].label.toLowerCase()}.`)} />
                <span><strong>{JOIN_MODE[m].label}</strong><span className="hint block">{JOIN_MODE[m].help}</span></span>
              </label>
            ))}
          </div>
        </fieldset>
        <h3 className="h-small">Regole di ingresso <span className="count">{g.policy.rules.length}</span></h3>
        <p className="hint">Valgono prima della modalità. Le decidi tu: nessuno spazio superiore può imporle a questo gruppo.</p>
        {g.policy.rules.length === 0 ? <p className="muted">Nessuna regola: vale solo la modalità.</p> : (
          <ul className="rule-list">
            {g.policy.rules.map((r) => (
              <RuleRow key={r.id} rule={r} onRemove={() => update({ ...g.policy, rules: g.policy.rules.filter((x) => x.id !== r.id) }, 'Regola rimossa.')} />
            ))}
          </ul>
        )}
        {adding ? (
          <RuleForm groupId={groupId} onCancel={() => setAdding(false)} onSave={(r) => { update({ ...g.policy, rules: [...g.policy.rules, r] }, 'Regola aggiunta.'); setAdding(false); }} />
        ) : (
          <button className="btn btn-secondary" onClick={() => setAdding(true)}><Icon name="plus" size={18} /> Aggiungi una regola</button>
        )}
      </div>
    </section>
  );
}

function RuleForm({ groupId, onSave, onCancel }: { groupId: string; onSave: (r: JoinRule) => void; onCancel: () => void }) {
  const g = group(groupId)!;
  const [source, setSource] = useState('');
  const [desc, setDesc] = useState(false);
  const [minRole, setMinRole] = useState<Role>('iscritto');
  const [effect, setEffect] = useState<JoinRule['effect']>('diretto');
  const [error, setError] = useState('');
  const isOrg = !!dir.orgs.find((o) => o.id === source);
  const candidateGroups = dir.groups.filter((x) => x.id !== groupId && x.parentGroupId !== groupId);
  const draft: JoinRule | null = source ? {
    id: `r-${Date.now().toString(36)}`,
    from: isOrg ? { type: 'org', id: source, includeDescendants: desc } : { type: 'group', id: source },
    minRole: minRole === 'iscritto' ? undefined : minRole, effect, role: 'collaboratore',
  } : null;
  const dup = draft && g.policy.rules.some((r) => r.from.id === draft.from.id);
  const reach = draft ? ruleReach(draft) : 0;
  return (
    <form className="rule-form" onSubmit={(e) => {
      e.preventDefault();
      if (!draft) { setError('Scegli da quale spazio arrivano le persone.'); return; }
      onSave(draft);
    }} noValidate>
      <div className="field">
        <label htmlFor="rf-src">Chi fa parte di</label>
        <select id="rf-src" className="input" value={source} aria-invalid={!!error} aria-describedby={error ? 'rf-err' : undefined} onChange={(e) => { setSource(e.target.value); setError(''); }}>
          <option value="">Scegli uno spazio…</option>
          <optgroup label="Territorio e circoli">{dir.orgs.map((o) => <option key={o.id} value={o.id}>{o.name} · {SPACE_LABEL[spaceKind(o.id)]}</option>)}</optgroup>
          <optgroup label="Gruppi e progetti">{candidateGroups.map((x) => <option key={x.id} value={x.id}>{x.name} · {SPACE_LABEL[spaceKind(x.id)]}</option>)}</optgroup>
        </select>
        {error && <p className="field-error" id="rf-err"><Icon name="alert" size={16} /> {error}</p>}
      </div>
      {isOrg && (
        <label className="check"><input type="checkbox" checked={desc} onChange={(e) => setDesc(e.target.checked)} /><span>Includi i sotto-livelli<span className="hint block">Per esempio tutti i circoli di un comune.</span></span></label>
      )}
      <div className="field">
        <label htmlFor="rf-role">Con ruolo almeno</label>
        <select id="rf-role" className="input" value={minRole} onChange={(e) => setMinRole(e.target.value as Role)}>
          <option value="iscritto">Qualsiasi ruolo</option>
          <option value="volontario">Volontario/a</option>
          <option value="collaboratore">Collaboratore/trice</option>
          <option value="coordinatore">Coordinatore/trice</option>
        </select>
      </div>
      <fieldset>
        <legend>Cosa succede</legend>
        <label className="radio"><input type="radio" name="rf-eff" checked={effect === 'diretto'} onChange={() => setEffect('diretto')} /><span><strong>Entrano con un tocco</strong><span className="hint block">Vedono «Entra nel gruppo», senza approvazione. Scelgono loro.</span></span></label>
        <label className="radio"><input type="radio" name="rf-eff" checked={effect === 'automatico'} onChange={() => setEffect('automatico')} /><span><strong>Entrano automaticamente</strong><span className="hint block">Sono membri finché fanno parte dello spazio scelto. Ricevono le notifiche del gruppo.</span></span></label>
      </fieldset>
      {draft && (
        <div className={`share-summary ${dup || (effect === 'automatico' && reach > 30) ? 'has-warn' : ''}`} role="status">
          <p><strong>Effetto:</strong> {ruleText(draft).who} {ruleText(draft).effect}. Circa <strong>{reach}</strong> persone.</p>
          {dup && <p className="warn-line"><Icon name="alert" size={16} /> Esiste già una regola per questo spazio: verrà aggiunta una seconda regola.</p>}
          {effect === 'automatico' && reach > 30 && <p className="warn-line"><Icon name="alert" size={16} /> Molte persone entrerebbero senza sceglierlo. Valuta «Entrano con un tocco».</p>}
        </div>
      )}
      <div className="row-actions">
        <button type="submit" className="btn btn-primary">Salva la regola</button>
        <button type="button" className="btn btn-ghost" onClick={onCancel}>Annulla</button>
      </div>
    </form>
  );
}

function Requests({ groupId }: { groupId: string }) {
  const app = useApp();
  const pending = dir.memberships.filter((m) => m.scope.id === groupId && m.status === 'in_attesa');
  return (
    <section aria-labelledby="rq-h" className="block">
      <h2 id="rq-h" className="h-section">Richieste di ingresso <span className="count">{pending.length}</span></h2>
      {pending.length === 0 ? <p className="muted">Nessuna richiesta in attesa.</p> : (
        <ul className="task-list">
          {pending.map((m) => {
            const p = person(m.personId);
            const from = dir.memberships.filter((x) => x.personId === m.personId && x.status === 'attiva' && x.scope.type === 'org').map((x) => x.scope.id);
            return (
              <li key={m.personId} className="task task-row">
                <span className="task-title"><PersonName id={m.personId} /></span>
                <span className="task-meta">{from.length > 0 ? <>Da <SpaceChip id={from[0]} /></> : 'Nessuno spazio territoriale attivo'} · ruolo richiesto: {ROLE_LABEL[m.role]}</span>
                <span className="row-actions">
                  <button className="btn btn-primary btn-small" onClick={() => { app.decideRequest(m.personId, groupId, true); app.notify(`${p.name} ora fa parte del gruppo.`); }}>Accetta<span className="sr-only"> {p.name}</span></button>
                  <button className="btn btn-secondary btn-small" onClick={() => { app.decideRequest(m.personId, groupId, false); app.notify(`Richiesta di ${p.name} rifiutata.`); }}>Rifiuta<span className="sr-only"> {p.name}</span></button>
                </span>
              </li>
            );
          })}
        </ul>
      )}
      <SentInvites groupId={groupId} />
    </section>
  );
}

/** Inviti mandati da chi coordina: si vedono e si ritirano, non si duplicano. */
function SentInvites({ groupId }: { groupId: string }) {
  const app = useApp();
  const sent = dir.memberships.filter((m) => m.scope.id === groupId && m.status === 'invitato' && m.invite);
  return (
    <>
      <h3 className="h-small sub-h">Inviti in attesa di risposta <span className="count">{sent.length}</span></h3>
      {sent.length === 0 ? <p className="muted">Nessun invito aperto. Per invitare qualcuno usa <a href={href({ section: 'spazi', id: 'aiuto', tab: groupId })}>Trova chi può aiutare</a>.</p> : (
        <ul className="task-list">
          {sent.map((m) => {
            const snap = { ...m };
            return (
              <li key={m.personId} className="task task-row">
                <span className="task-title"><PersonName id={m.personId} /></span>
                <span className="task-meta">Invitato/a da {person(m.invite!.by).name} · {relative(m.invite!.at)}{m.invite!.note ? ` · «${m.invite!.note}»` : ''}</span>
                <span className="row-actions">
                  <button className="btn btn-secondary btn-small" onClick={() => { app.withdrawInvite(groupId, m.personId); app.notify(`Invito a ${person(m.personId).name} ritirato.`, () => app.restoreMembership(snap)); }}>
                    Ritira<span className="sr-only"> l’invito a {person(m.personId).name}</span>
                  </button>
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}

const groupRight = (grants: Grant[], groupId: string): Right | null =>
  grants.filter((g) => g.subject.type === 'group' && g.subject.id === groupId).reduce<Right | null>((a, g) => (a && rank(a) >= rank(g.right) ? a : g.right), null);

function LinkedResources({ groupId }: { groupId: string }) {
  const app = useApp();
  const [tplOpen, setTplOpen] = useState(false);
  const linked = [...app.objects.values()].filter((o) => o.homeScope.id !== groupId && groupRight(o.grants, groupId));
  const unlink = (id: string) => {
    const o = app.objects.get(id)!;
    const before = o.grants;
    app.setGrants(id, before.filter((g) => !(g.subject.type === 'group' && g.subject.id === groupId)));
    app.notify(`«${o.title}» scollegato dal gruppo.`, () => app.setGrants(id, before));
  };
  return (
    <section aria-labelledby="lr-h" className="block">
      <h2 id="lr-h" className="h-section">Risorse collegate <span className="count">{linked.length}</span></h2>
      <p className="hint">Contenuti di altri spazi a cui il gruppo ha accesso. Scollegare toglie l’accesso subito a tutte le persone del gruppo.</p>
      {linked.length > 0 && (
        <ul className="task-list">
          {linked.map((o) => (
            <li key={o.id} className="task task-row has-lead">
              <span className="lead" aria-hidden="true"><Icon name={`kind-${o.kind}`} size={20} /></span>
              <a className="task-title" href={href({ section: objectSection(o), id: o.id })}>{o.title}</a>
              <span className="task-meta"><SpaceChip id={o.homeScope.id} /> <span>{KIND_LABEL[o.kind]} · {RIGHT_LABEL[groupRight(o.grants, groupId)!].replace('Puoi', 'il gruppo può')}</span></span>
              <span className="row-actions">
                <button className="btn btn-secondary btn-small" onClick={() => unlink(o.id)}><Icon name="unlink" size={16} /> Scollega<span className="sr-only"> {o.title}</span></button>
              </span>
            </li>
          ))}
        </ul>
      )}
      <button className="btn btn-secondary block-gap" onClick={() => setTplOpen(true)}><Icon name="template" size={18} /> Applica un modello di accesso</button>
      <TemplateDialog groupId={groupId} open={tplOpen} onClose={() => setTplOpen(false)} />
    </section>
  );
}

type Outcome = 'nuovo' | 'aumenta' | 'presente';
const OUTCOME: Record<Outcome, string> = { nuovo: 'Nuovo accesso', aumenta: 'Diritto aumentato', presente: 'Già presente' };

function TemplateDialog({ groupId, open, onClose }: { groupId: string; open: boolean; onClose: () => void }) {
  const app = useApp();
  // Si possono applicare solo i modelli degli spazi che la persona coordina.
  const mine = accessTemplates.filter((t) => membershipIn(app.persona, t.ownerScopeId)?.role === 'coordinatore');
  const [tplId, setTplId] = useState<string>('');
  const tpl = mine.find((t) => t.id === tplId) ?? mine[0];
  const rows = tpl ? tpl.items.map((it) => {
    const o = app.objects.get(it.objectId)!;
    const cur = groupRight(o.grants, groupId);
    const outcome: Outcome = !cur ? 'nuovo' : rank(cur) >= rank(it.right) ? 'presente' : 'aumenta';
    return { it, o, cur, outcome };
  }) : [];
  const changes = rows.filter((r) => r.outcome !== 'presente');
  const apply = () => {
    const before = changes.map((r) => ({ id: r.o.id, grants: r.o.grants }));
    for (const r of changes) {
      const others = r.o.grants.filter((g) => !(g.subject.type === 'group' && g.subject.id === groupId));
      app.setGrants(r.o.id, [...others, { subject: { type: 'group', id: groupId }, right: r.it.right }]);
    }
    onClose();
    app.notify(`Modello «${tpl!.name}» applicato: ${changes.length} ${changes.length === 1 ? 'risorsa aggiornata' : 'risorse aggiornate'}.`, () => before.forEach((b) => app.setGrants(b.id, b.grants)));
  };
  return (
    <Modal open={open} onClose={onClose} title="Applica un modello di accesso" size="lg"
      footer={<>
        <button className="btn btn-ghost" onClick={onClose}>Annulla</button>
        <button className="btn btn-primary" disabled={changes.length === 0} onClick={apply}>
          {changes.length === 0 ? 'Niente da applicare' : `Applica a ${changes.length} ${changes.length === 1 ? 'risorsa' : 'risorse'}`}
        </button>
      </>}
    >
      {mine.length === 0 ? (
        <p>Non coordini spazi con modelli di accesso. I modelli li prepara chi coordina lo spazio che possiede le risorse.</p>
      ) : (
        <>
          <fieldset>
            <legend>Modello</legend>
            <div className="radio-list">
              {mine.map((t) => (
                <label key={t.id} className="radio">
                  <input type="radio" name="tpl" checked={tpl?.id === t.id} onChange={() => setTplId(t.id)} {...(t === mine[0] ? { 'data-autofocus': true } : {})} />
                  <span><strong>{t.name}</strong> <span className="hint">di {spaceName(t.ownerScopeId)}</span><span className="hint block">{t.description}</span></span>
                </label>
              ))}
            </div>
          </fieldset>
          <h3 className="h-small">Anteprima per {spaceName(groupId)}</h3>
          <div className="table-wrap" tabIndex={0} role="region" aria-label="Anteprima del modello, scorrevole">
            <table>
              <caption className="sr-only">Effetto del modello su ciascuna risorsa</caption>
              <thead><tr><th scope="col">Risorsa</th><th scope="col">Oggi</th><th scope="col">Dopo</th><th scope="col">Esito</th></tr></thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.o.id}>
                    <th scope="row">{r.o.title}</th>
                    <td>{r.cur ? r.cur : 'Nessun accesso'}</td>
                    <td>{r.outcome === 'presente' ? r.cur : r.it.right}</td>
                    <td><span className={`badge outcome-${r.outcome}`}>{OUTCOME[r.outcome]}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="hint">Riguarda tutte le persone del gruppo, comprese quelle entrate automaticamente. Un diritto già più alto non viene mai abbassato. Dopo l’applicazione puoi annullare.</p>
        </>
      )}
    </Modal>
  );
}

function Subgroups({ groupId }: { groupId: string }) {
  const app = useApp();
  const subs = subgroupsOf(groupId);
  const depth = groupDepth(dir, groupId);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [mode, setMode] = useState<JoinMode>('su_invito');
  const [fast, setFast] = useState(true);
  const [error, setError] = useState('');
  const canCreate = depth < MAX_GROUP_DEPTH;
  const create = () => {
    if (name.trim().length < 3) { setError('Scrivi un nome di almeno 3 caratteri.'); return; }
    const rules: JoinRule[] = fast ? [{ id: `r-${Date.now().toString(36)}`, from: { type: 'group', id: groupId }, effect: 'diretto', role: 'collaboratore' }] : [];
    const id = app.createSubgroup(groupId, name.trim(), { mode, rules });
    setOpen(false); setName(''); setError('');
    app.notify(`Sottogruppo «${spaceName(id)}» creato. Ne sei coordinatore/trice.`);
  };
  return (
    <section aria-labelledby="sg-h" className="block">
      <h2 id="sg-h" className="h-section">Sottogruppi <span className="count">{subs.length}</span></h2>
      {subs.length > 0 && (
        <ul className="chips">
          {subs.map((s) => <li key={s.id}><a className="chip" href={href({ section: 'spazi', id: s.id })}><SpaceMark id={s.id} size="sm" /> {s.name} <span className="schip-type">· {JOIN_MODE[s.policy.mode].label}</span></a></li>)}
        </ul>
      )}
      {canCreate ? (
        <button className="btn btn-secondary block-gap" onClick={() => setOpen(true)}><Icon name="subgroup" size={18} /> Crea un sottogruppo</button>
      ) : (
        <p className="hint"><Icon name="info" size={16} /> Questo è già un sottogruppo: per restare leggibile la struttura si ferma a {MAX_GROUP_DEPTH} livelli.</p>
      )}
      <Modal open={open} onClose={() => setOpen(false)} title="Crea un sottogruppo"
        footer={<><button className="btn btn-ghost" onClick={() => setOpen(false)}>Annulla</button><button className="btn btn-primary" onClick={create}>Crea il sottogruppo</button></>}>
        <div className="field">
          <label htmlFor="sg-name">Nome</label>
          <input id="sg-name" type="text" className="input" data-autofocus value={name} aria-invalid={!!error} aria-describedby={error ? 'sg-err' : 'sg-help'} onChange={(e) => { setName(e.target.value); setError(''); }} />
          {error ? <p className="field-error" id="sg-err"><Icon name="alert" size={16} /> {error}</p> : <p className="hint" id="sg-help">Per esempio «Grafica · Stampa».</p>}
        </div>
        <fieldset>
          <legend>Come si entra</legend>
          {(Object.keys(JOIN_MODE) as JoinMode[]).map((m) => (
            <label key={m} className="radio"><input type="radio" name="sg-mode" checked={mode === m} onChange={() => setMode(m)} /><span><strong>{JOIN_MODE[m].label}</strong><span className="hint block">{JOIN_MODE[m].help}</span></span></label>
          ))}
        </fieldset>
        <label className="check"><input type="checkbox" checked={fast} onChange={(e) => setFast(e.target.checked)} /><span>Chi è in {spaceName(groupId)} entra con un tocco</span></label>
        <p className="hint">Il sottogruppo nasce vuoto di contenuti: non eredita nulla dal gruppo.</p>
      </Modal>
    </section>
  );
}
