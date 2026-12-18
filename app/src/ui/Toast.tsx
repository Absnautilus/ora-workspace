import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react'
import { Icon } from './Icon'

// Conferme non bloccanti, annunciate ai lettori di schermo (role=status).
// Restano visibili 8 secondi; se c'è "Annulla" restano finché non si agisce
// o si chiudono, per non mettere fretta (WCAG 2.2.1).
interface Toast {
  id: number
  text: string
  tone: 'ok' | 'error'
  action?: { label: string; run: () => void }
}
const Ctx = createContext<(t: Omit<Toast, 'id'>) => void>(() => {})

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Toast[]>([])
  const n = useRef(0)
  const dismiss = (id: number) => setItems((xs) => xs.filter((x) => x.id !== id))
  const push = useCallback((t: Omit<Toast, 'id'>) => {
    const id = ++n.current
    setItems((xs) => [...xs.slice(-2), { ...t, id }])
    if (!t.action) setTimeout(() => dismiss(id), 8000)
  }, [])
  return (
    <Ctx.Provider value={push}>
      {children}
      <div
        role="status"
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-50 flex flex-col items-center gap-2 px-3 lg:bottom-6"
      >
        {items.map((t) => (
          <div
            key={t.id}
            className={`pointer-events-auto flex w-full max-w-md items-center gap-3 animate-toast-in rounded-[12px] px-4 py-2.5 text-sm shadow-lg ${t.tone === 'ok' ? 'glass-toast text-white' : 'bg-danger text-white'}`}
          >
            <Icon name={t.tone === 'ok' ? 'spunta' : 'allerta'} className={t.tone === 'ok' ? 'text-signal' : ''} />
            <span className="flex-1">{t.text}</span>
            {t.action && (
              <button
                className="on-dark press min-h-11 rounded px-2 font-bold hover:bg-white/10 text-signal underline underline-offset-2"
                onClick={() => {
                  t.action!.run()
                  dismiss(t.id)
                }}
              >
                {t.action.label}
              </button>
            )}
            <button className="on-dark press inline-grid size-11 place-items-center rounded hover:bg-white/10" aria-label="Chiudi notifica" onClick={() => dismiss(t.id)}>
              <Icon name="chiudi" size={16} />
            </button>
          </div>
        ))}
      </div>
    </Ctx.Provider>
  )
}
export const useToast = () => useContext(Ctx)
