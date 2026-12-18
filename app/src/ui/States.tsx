import type { ReactNode } from 'react'
import { Button } from './Button'
import { Icon, type IconName } from './Icon'

export function SkeletonList({ rows = 4, label = 'Caricamento in corso' }: { rows?: number; label?: string }) {
  return (
    <div role="status" aria-label={label} className="space-y-4 py-2">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex gap-3" aria-hidden="true">
          <div className="skeleton size-9 rounded-full" />
          <div className="flex-1 space-y-2 pt-1">
            <div className="skeleton h-3.5 w-3/5" />
            <div className="skeleton h-3 w-2/5" />
          </div>
        </div>
      ))}
    </div>
  )
}

export function EmptyState({ icon = 'spunta', title, children, action }: { icon?: IconName; title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-2 rounded-[10px] border border-dashed border-field/60 px-5 py-6">
      <span className="grid size-10 place-items-center rounded-full bg-signal-soft">
        <Icon name={icon} />
      </span>
      <p className="font-bold">{title}</p>
      {children && <div className="text-sm text-ink-2">{children}</div>}
      {action}
    </div>
  )
}

export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const msg = error instanceof Error ? error.message : 'Qualcosa non ha funzionato.'
  return (
    <div role="alert" className="flex flex-col items-start gap-3 rounded-[10px] border border-danger/40 bg-danger-soft px-5 py-5">
      <p className="flex items-center gap-2 font-bold text-danger">
        <Icon name="allerta" /> Non riusciamo a caricare questa pagina
      </p>
      <p className="text-sm">{msg}</p>
      {onRetry && (
        <Button onClick={onRetry} icon="ricarica" className="hover:[&>svg]:rotate-90 [&>svg]:transition-transform [&>svg]:duration-300">
          Riprova
        </Button>
      )}
    </div>
  )
}
