import { useEffect, useRef, type ReactNode } from 'react';
import { useApp } from '../state/app';
import { Icon } from './Icon';
import { person } from '../data/selectors';
import { canSeeProfile } from '../auth/engine';
import { directory } from '../data/fixtures';
import { href } from '../state/router';
import type { TaskStatus } from '../data/fixtures';

export function PageHeader({ title, subtitle, actions, back }: { title: string; subtitle?: ReactNode; actions?: ReactNode; back?: { href: string; label: string } }) {
  return (
    <header className="page-header">
      {back && (
        <a className="back-link" href={back.href}>
          <Icon name="back" size={18} /> {back.label}
        </a>
      )}
      <div className="page-header-row">
        <div>
          <h1 tabIndex={-1} className="page-title">{title}</h1>
          {subtitle && <p className="page-subtitle">{subtitle}</p>}
        </div>
        {actions && <div className="page-actions">{actions}</div>}
      </div>
    </header>
  );
}

/** Nome di una persona: link al profilo solo se il motore consente di vederlo. */
export function PersonName({ id }: { id: string }) {
  const { persona } = useApp();
  const p = person(id);
  if (id !== persona && canSeeProfile(directory, persona, id)) return <a className="person-link" href={href({ section: 'profilo', id })}>{p.name}</a>;
  return <>{p.name}</>;
}

export function Avatar({ id, size = 'md' }: { id: string; size?: 'sm' | 'md' }) {
  const p = person(id);
  return <span className={`avatar avatar-${size}`} aria-hidden="true">{p.initials}</span>;
}

/**
 * Gestisce i quattro stati di ogni vista. Lo stato "vuoto" forzato dal
 * pannello demo sostituisce i dati con l'empty state reale della vista.
 */
export function StateView({ label, empty, isEmpty, children, onRetry }: {
  label: string; empty: ReactNode; isEmpty: boolean; children: ReactNode; onRetry?: () => void;
}) {
  const { demoState, setDemoState } = useApp();
  if (demoState === 'caricamento') {
    return (
      <div aria-busy="true">
        <p role="status" className="sr-only">Caricamento di {label} in corso…</p>
        <div className="skeleton-list" aria-hidden="true">
          {[0, 1, 2].map((i) => <div key={i} className="skeleton-row"><span /><span /></div>)}
        </div>
      </div>
    );
  }
  if (demoState === 'errore') {
    return (
      <div className="notice notice-error" role="alert">
        <Icon name="alert" />
        <div>
          <p className="notice-title">Non riusciamo a caricare {label}.</p>
          <p>Controlla la connessione. I dati già salvati non sono andati persi.</p>
          <button className="btn btn-secondary" onClick={() => { setDemoState('reale'); onRetry?.(); }}>Riprova</button>
        </div>
      </div>
    );
  }
  if (demoState === 'vuoto' || isEmpty) return <>{empty}</>;
  return <>{children}</>;
}

export function EmptyState({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="empty">
      <svg className="empty-mark" aria-hidden="true" viewBox="0 0 64 64" width="56" height="56">
        <circle cx="32" cy="32" r="28" fill="none" stroke="currentColor" strokeWidth="1.5" />
        <circle cx="32" cy="32" r="17" fill="none" stroke="currentColor" strokeWidth="1.5" />
        <circle cx="32" cy="32" r="6" fill="var(--c-yellow)" stroke="currentColor" strokeWidth="1.5" />
      </svg>
      <p className="empty-title">{title}</p>
      {children && <div className="empty-body">{children}</div>}
      {action}
    </div>
  );
}

const STATUS: Record<TaskStatus, { label: string; icon: string }> = {
  da_fare: { label: 'Da fare', icon: 'dot' },
  in_corso: { label: 'In corso', icon: 'clock' },
  in_revisione: { label: 'In revisione', icon: 'info' },
  fatto: { label: 'Fatto', icon: 'check' },
};
export const STATUS_ORDER: TaskStatus[] = ['da_fare', 'in_corso', 'in_revisione', 'fatto'];
export const statusLabel = (s: TaskStatus) => STATUS[s].label;

export function StatusBadge({ status }: { status: TaskStatus }) {
  return (
    <span className={`badge badge-${status}`}>
      <Icon name={STATUS[status].icon} size={14} /> {STATUS[status].label}
    </span>
  );
}

/** Toast: annuncio in live region sempre presente, chiusura manuale, azione Annulla. */
export function ToastRegion() {
  const { toast, dismissToast } = useApp();
  return (
    <div className="toast-region" role="status" aria-live="polite">
      {toast && (
        <div className="toast" key={toast.id}>
          <Icon name="check" />
          <span>{toast.text}</span>
          {toast.undo && <button className="btn-link" onClick={() => { toast.undo!(); dismissToast(); }}>Annulla</button>}
          <button className="icon-btn" onClick={dismissToast} aria-label="Chiudi notifica"><Icon name="close" size={18} /></button>
        </div>
      )}
    </div>
  );
}

/** <dialog> nativo: trappola del focus, Esc e inert gestiti dal browser. */
export function Modal({ open, onClose, title, children, size = 'md', footer }: {
  open: boolean; onClose: () => void; title: string; children: ReactNode; size?: 'md' | 'lg'; footer?: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const opener = useRef<Element | null>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) {
      opener.current = document.activeElement;
      d.showModal();
      // Il primo campo marcato con data-autofocus riceve il focus (es. la ricerca).
      d.querySelector<HTMLElement>('[data-autofocus]')?.focus();
    } else if (!open && d.open) {
      d.close();
    }
  }, [open]);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    const onClosed = () => {
      onClose();
      (opener.current as HTMLElement | null)?.focus?.();
    };
    d.addEventListener('close', onClosed);
    return () => d.removeEventListener('close', onClosed);
  }, [onClose]);
  const titleId = `dlg-${title.replace(/\W+/g, '-')}`;
  return (
    <dialog ref={ref} className={`modal modal-${size}`} aria-labelledby={titleId}>
      {open && (
        <>
          <div className="modal-head">
            <h2 id={titleId}>{title}</h2>
            <button className="icon-btn" onClick={() => ref.current?.close()} aria-label="Chiudi"><Icon name="close" /></button>
          </div>
          <div className="modal-body">{children}</div>
          {footer && <div className="modal-foot">{footer}</div>}
        </>
      )}
    </dialog>
  );
}
