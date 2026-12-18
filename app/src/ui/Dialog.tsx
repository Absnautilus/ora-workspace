import { useEffect, useId, useRef, type ReactNode } from 'react'
import { IconButton } from './Button'

// Finestra modale basata su <dialog> nativo: focus intrappolato, sfondo inerte
// e tasto Esc gestiti dal browser. Al termine il focus torna dove era.
export function Dialog({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  wide = false,
}: {
  open: boolean
  onClose: () => void
  title: string
  description?: string
  children: ReactNode
  footer?: ReactNode
  wide?: boolean
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const ret = useRef<HTMLElement | null>(null)
  const titleId = useId()
  const descId = useId()

  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (open && !d.open) {
      ret.current = document.activeElement as HTMLElement
      d.showModal()
    } else if (!open && d.open) {
      d.close()
    }
  }, [open])

  useEffect(() => {
    const d = ref.current
    if (!d) return
    const handle = () => {
      onClose()
      ret.current?.focus?.()
    }
    d.addEventListener('close', handle)
    return () => d.removeEventListener('close', handle)
  }, [onClose])

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      aria-describedby={description ? descId : undefined}
      className={`sheet m-0 mt-auto max-h-[92dvh] w-full max-w-none rounded-t-[20px] bg-surface p-0 text-ink shadow-2xl sm:m-auto sm:rounded-[18px] ${wide ? 'sm:max-w-2xl' : 'sm:max-w-lg'}`}
    >
      {open && (
        <div className="flex max-h-[92dvh] flex-col">
          <header className="flex items-start gap-3 border-b border-line px-5 pb-3 pt-4">
            <div className="min-w-0 flex-1">
              <h2 id={titleId} className="text-lg font-bold">
                {title}
              </h2>
              {description && (
                <p id={descId} className="text-sm text-ink-2">
                  {description}
                </p>
              )}
            </div>
            <IconButton icon="chiudi" label="Chiudi" onClick={() => ref.current?.close()} className="-mr-2 -mt-1" />
          </header>
          <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">{children}</div>
          {footer && <footer className="flex flex-wrap justify-end gap-2 border-t border-line px-5 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">{footer}</footer>}
        </div>
      )}
    </dialog>
  )
}
