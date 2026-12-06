import { useEffect, useId, useState } from 'react';
import { SpaceMark } from './Space';
import { SPACE_LABEL, spaceKind, searchAll, KIND_LABEL, objectSection, contextsOf } from '../data/selectors';
import { useApp } from '../state/app';
import { href } from '../state/router';
import { Modal } from './ui';

export function SearchDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { persona, objects } = useApp();
  const [q, setQ] = useState('');
  const id = useId();
  useEffect(() => { if (!open) setQ(''); }, [open]);
  const res = searchAll(persona, objects, q);
  const total = res.objects.length + res.spaces.length;

  return (
    <Modal open={open} onClose={onClose} title="Cerca">
      <label htmlFor={id} className="label">Cerca in eventi, attività, documenti e spazi</label>
      <input id={id} type="search" value={q} onChange={(e) => setQ(e.target.value)}
        // Esc chiude sempre la ricerca (in Chrome, su un campo search, svuoterebbe solo il testo).
        onKeyDown={(e) => { if (e.key === 'Escape') { e.preventDefault(); onClose(); } }}
        data-autofocus autoComplete="off" placeholder="Es. parco, assemblea, Navigli" />
      <p className="sr-only" role="status" aria-live="polite">
        {q.trim() ? (total ? `${total} risultati` : 'Nessun risultato') : ''}
      </p>
      {q.trim() === '' && <p className="hint">Suggerimento: apri la ricerca da ogni pagina con <kbd>/</kbd> oppure <kbd>Ctrl</kbd>+<kbd>K</kbd>.</p>}
      {q.trim() !== '' && total === 0 && (
        <p className="muted">Nessun risultato per «{q}». Vedi solo i contenuti condivisi con te o con i tuoi spazi.</p>
      )}
      {res.objects.length > 0 && (
        <section>
          <h3 className="h-small">Contenuti</h3>
          <ul className="result-list">
            {res.objects.map((o) => (
              <li key={o.id}>
                <a href={href({ section: objectSection(o), id: o.id })} onClick={onClose} className="result">
                  <span className="result-title">{o.title}</span>
                  <span className="result-meta">{KIND_LABEL[o.kind]} · {contextsOf(o)[0]}</span>
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}
      {res.spaces.length > 0 && (
        <section>
          <h3 className="h-small">Spazi</h3>
          <ul className="result-list">
            {res.spaces.map((s) => (
              <li key={s.id}>
                <a href={href({ section: 'spazi', id: s.id })} onClick={onClose} className="result">
                  <span className="result-title"><SpaceMark id={s.id} size="sm" /> {s.name} <span className="schip-type">· {SPACE_LABEL[spaceKind(s.id)]}</span></span>
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}
    </Modal>
  );
}
