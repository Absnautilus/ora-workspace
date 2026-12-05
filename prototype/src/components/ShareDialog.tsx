import { useId, useMemo, useState } from 'react';
import { checkConflicts, descendantsOf, effectiveRight, estimateReach } from '../auth/engine';
import { RIGHTS, type Grant, type Right, type SharedObject, type Subject } from '../auth/types';
import { directory as dir } from '../data/fixtures';
import { useApp } from '../state/app';
import { Icon } from './Icon';
import { Modal } from './ui';

const RIGHT_HELP: Record<Right, string> = {
  lettura: 'vede',
  commento: 'vede e commenta',
  modifica: 'vede, commenta e modifica',
  gestione: 'può anche condividere ed eliminare',
};

const subjectKey = (s: Subject) => `${s.type}:${s.id}`;
const subjectName = (s: Subject) =>
  s.type === 'org' ? dir.orgs.find((o) => o.id === s.id)!.name
    : s.type === 'group' ? dir.groups.find((g) => g.id === s.id)!.name
      : dir.people.find((p) => p.id === s.id)!.name;
const subjectType = (s: Subject) => {
  if (s.type === 'person') return 'Persona';
  if (s.type === 'group') return dir.groups.find((g) => g.id === s.id)!.kind === 'progetto' ? 'Progetto' : 'Gruppo';
  const lvl = dir.orgs.find((o) => o.id === s.id)!.level;
  return lvl.charAt(0).toUpperCase() + lvl.slice(1);
};

export function ShareDialog({ obj, open, onClose }: { obj: SharedObject; open: boolean; onClose: () => void }) {
  const { setGrants, notify } = useApp();
  const [draft, setDraft] = useState<Grant[]>(obj.grants);
  const [query, setQuery] = useState('');
  const [announce, setAnnounce] = useState('');
  const [probe, setProbe] = useState('');
  const qId = useId();

  const candidates = useMemo(() => {
    const taken = new Set(draft.map((g) => subjectKey(g.subject)));
    const all: Subject[] = [
      ...dir.orgs.map((o) => ({ type: 'org' as const, id: o.id, includeDescendants: false })),
      ...dir.groups.map((g) => ({ type: 'group' as const, id: g.id })),
      ...dir.people.filter((p) => p.id !== obj.ownerId).map((p) => ({ type: 'person' as const, id: p.id })),
    ];
    const n = query.trim().toLowerCase();
    return all.filter((s) => !taken.has(subjectKey(s)) && (!n || subjectName(s).toLowerCase().includes(n))).slice(0, 6);
  }, [draft, query, obj.ownerId]);

  const conflicts = checkConflicts(dir, draft, obj.ownerId);
  const reach = estimateReach(dir, draft);
  const probeObj = { ...obj, grants: draft };
  const probeDecision = probe ? effectiveRight(dir, probe, probeObj) : null;

  const update = (i: number, g: Grant) => setDraft((d) => d.map((x, j) => (j === i ? g : x)));
  const add = (s: Subject) => {
    setDraft((d) => [...d, { subject: s, right: 'lettura' }]);
    setAnnounce(`Aggiunto: ${subjectName(s)}, con diritto di lettura.`);
    setQuery('');
  };
  const remove = (i: number) => {
    setAnnounce(`Rimosso: ${subjectName(draft[i].subject)}.`);
    setDraft((d) => d.filter((_, j) => j !== i));
  };
  const save = () => {
    const before = obj.grants;
    setGrants(obj.id, draft);
    notify('Condivisione aggiornata. L’accesso cambia subito per tutte le persone coinvolte.', () => setGrants(obj.id, before));
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Condividi «${obj.title}»`}
      size="lg"
      footer={
        <>
          <button className="btn btn-secondary" onClick={onClose}>Annulla</button>
          <button className="btn btn-primary" onClick={save}>Salva condivisione</button>
        </>
      }
    >
      <p className="muted">
        Un solo contenuto, visibile in più spazi senza copie. Chi non è nell’elenco non lo vede.
        I destinatari si sommano: se una persona rientra in più voci, vale il diritto più alto.
      </p>

      <section aria-labelledby={`${qId}-who`}>
        <h3 id={`${qId}-who`} className="h-small">Chi ha accesso ({draft.length + 1})</h3>
        <ul className="grant-list">
          <li className="grant-row">
            <div className="grant-who">
              <span className="grant-name">{dir.people.find((p) => p.id === obj.ownerId)!.name}</span>
              <span className="grant-type">Proprietario · gestione</span>
            </div>
          </li>
          {draft.map((g, i) => {
            const name = subjectName(g.subject);
            const flagged = conflicts.some((c) => c.grants.includes(i));
            const desc = g.subject.type === 'org' ? descendantsOf(dir, g.subject.id).length : 0;
            return (
              <li key={subjectKey(g.subject) + i} className={`grant-row ${flagged ? 'grant-flagged' : ''}`}>
                <div className="grant-who">
                  <span className="grant-name">
                    {flagged && <><Icon name="alert" size={16} /><span className="sr-only">Da verificare: </span></>}
                    {name}
                  </span>
                  <span className="grant-type">{subjectType(g.subject)}</span>
                </div>
                <div className="grant-controls">
                  <label className="field-inline">
                    <span className="sr-only">Diritto per {name}</span>
                    <select value={g.right} onChange={(e) => update(i, { ...g, right: e.target.value as Right })}>
                      {RIGHTS.map((r) => <option key={r} value={r}>{r.charAt(0).toUpperCase() + r.slice(1)} — {RIGHT_HELP[r]}</option>)}
                    </select>
                  </label>
                  {g.subject.type === 'org' && desc > 0 && (
                    <label className="check">
                      <input
                        type="checkbox"
                        checked={g.subject.includeDescendants}
                        onChange={(e) => update(i, { ...g, subject: { ...g.subject, includeDescendants: e.target.checked } as Subject })}
                      />
                      <span>Includi i {desc} livelli sotto <span className="sr-only">{name}</span></span>
                    </label>
                  )}
                  <button className="btn btn-secondary btn-small" onClick={() => remove(i)}>
                    <Icon name="trash" size={16} /> Rimuovi<span className="sr-only"> {name}</span>
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="add-recipient">
        <label htmlFor={qId} className="label">Aggiungi organizzazioni, gruppi o persone</label>
        <p className="hint" id={`${qId}-hint`}>Puoi aggiungerne quanti vuoi: ognuno riceve inizialmente solo la lettura.</p>
        <input
          id={qId}
          type="search"
          value={query}
          aria-describedby={`${qId}-hint`}
          autoComplete="off"
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Es. Circolo, Gruppo Ambiente, Luca"
        />
        <ul className="candidate-list" aria-label="Suggerimenti">
          {candidates.length === 0 && <li className="muted">Nessun risultato per «{query}».</li>}
          {candidates.map((s) => (
            <li key={subjectKey(s)}>
              <button className="candidate" onClick={() => add(s)}>
                <Icon name="plus" size={18} />
                <span>{subjectName(s)}</span>
                <span className="grant-type">{subjectType(s)}</span>
              </button>
            </li>
          ))}
        </ul>
        <p className="sr-only" role="status" aria-live="polite">{announce}</p>
      </section>

      <section className="share-summary" aria-labelledby={`${qId}-sum`}>
        <h3 id={`${qId}-sum`} className="h-small">Effetto</h3>
        <p><strong>Circa {reach.toLocaleString('it-IT')} persone</strong> potranno vedere questo contenuto.</p>
        {conflicts.length > 0 && (
          <ul className="conflicts">
            {conflicts.map((c, i) => (
              <li key={i}><Icon name="alert" size={18} /><span><span className="sr-only">Attenzione: </span>{c.message}</span></li>
            ))}
          </ul>
        )}
        <div className="probe">
          <label className="label" htmlFor={`${qId}-probe`}>Controlla l’accesso di una persona</label>
          <select id={`${qId}-probe`} value={probe} onChange={(e) => setProbe(e.target.value)}>
            <option value="">Scegli una persona…</option>
            {dir.people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
          {probeDecision && (
            <p className="probe-result" aria-live="polite">
              {probeDecision.owner
                ? 'È la persona proprietaria: gestione.'
                : probeDecision.right
                  ? <>Può <strong>{RIGHT_HELP[probeDecision.right]}</strong>, tramite: {probeDecision.via.map((g) => subjectName(g.subject)).join(', ')}.</>
                  : <><Icon name="lock" size={16} /> Non ha accesso.</>}
            </p>
          )}
        </div>
        <p className="hint">Prototipo: in produzione questi controlli sono calcolati e applicati dal server.</p>
      </section>
    </Modal>
  );
}
