import { createContext, Suspense, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router'
import { useWorkspace } from '../data/queries'
import { mySpaces, roleIn } from '../data/auth'
import { todos, unreadMessages } from '../data/selectors'
import type { ID, ItemKind } from '../data/types'
import { useDemo, PERSONAS } from '../state/demo'
import { Icon, type IconName } from '../ui/Icon'
import { SpaceMark } from '../ui/SpaceMark'
import { ErrorState, SkeletonList } from '../ui/States'
import { CreateDialog } from '../features/create/CreateDialog'
import { DemoDialog } from './DemoDialog'
import { ShortcutsDialog } from './ShortcutsDialog'

// --- Creazione: unico punto d'ingresso, con contesto precompilato ---
interface CreateOpts {
  kind?: ItemKind
  spaceId?: ID
}
const CreateCtx = createContext<(o?: CreateOpts) => void>(() => {})
export const useCreate = () => useContext(CreateCtx)

const NAV: { to: string; label: string; icon: IconName; hotkey: string }[] = [
  { to: '/', label: 'Oggi', icon: 'oggi', hotkey: 'o' },
  { to: '/messaggi', label: 'Messaggi', icon: 'messaggi', hotkey: 'm' },
  { to: '/agenda', label: 'Agenda', icon: 'agenda', hotkey: 'a' },
  { to: '/spazi', label: 'Spazi', icon: 'spazi', hotkey: 's' },
]

export function Shell() {
  const { personaId, shortcuts } = useDemo()
  const ws = useWorkspace()
  const nav = useNavigate()
  const loc = useLocation()
  const [create, setCreate] = useState<CreateOpts | null>(null)
  const [demo, setDemo] = useState(false)
  const [help, setHelp] = useState(false)
  const mainRef = useRef<HTMLElement>(null)
  const openCreate = useCallback((o: CreateOpts = {}) => setCreate(o), [])

  // Cambio pagina: il focus va al titolo della nuova vista, come per un
  // caricamento di pagina tradizionale (lettori di schermo e tastiera).
  const first = useRef(true)
  useEffect(() => {
    if (first.current) {
      first.current = false
      return
    }
    const h1 = mainRef.current?.querySelector('h1')
    if (h1) {
      h1.setAttribute('tabindex', '-1')
      h1.focus({ preventScroll: true })
    }
    window.scrollTo(0, 0)
  }, [loc.pathname])

  // Scorciatoie da tastiera (desattivabili: WCAG 2.1.4). Attive solo fuori dai campi di testo.
  useEffect(() => {
    if (!shortcuts) return
    let g = false
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement
      if (e.metaKey || e.ctrlKey || e.altKey || t.closest('input,textarea,select,[contenteditable],dialog')) return
      if (e.key === '/') {
        e.preventDefault()
        nav('/cerca')
      } else if (e.key === 'n') {
        e.preventDefault()
        openCreate()
      } else if (e.key === '?') setHelp(true)
      else if (e.key === 'g') {
        g = true
        setTimeout(() => (g = false), 1200)
      } else if (g) {
        const target = NAV.find((n) => n.hotkey === e.key)
        if (target) nav(target.to)
        g = false
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [shortcuts, nav, openCreate])

  const persona = PERSONAS.find((p) => p.id === personaId)
  const data = ws.data
  const me = data?.people.find((p) => p.id === personaId)
  const counts: Record<string, number> = data ? { '/': todos(data).length, '/messaggi': unreadMessages(data) } : {}
  const pinned = data ? mySpaces(data, data.me).slice(0, 6) : []

  return (
    <CreateCtx.Provider value={openCreate}>
      <a href="#contenuto" className="sr-only-focusable fixed left-2 top-2 z-[60] rounded bg-surface px-4 py-3 font-bold shadow">
        Vai al contenuto
      </a>
      <div className="min-h-dvh lg:grid lg:grid-cols-[264px_1fr]">
        {/* Desktop: barra laterale scura con navigazione, spazi e profilo */}
        <aside className="on-dark sticky top-0 hidden h-dvh flex-col bg-night text-white lg:flex" aria-label="Barra laterale">
          <Link to="/" className="mx-5 mt-5 flex items-baseline gap-2 rounded">
            <span className="text-[1.9rem] font-extrabold leading-none tracking-tight text-signal">ORA!</span>
            <span className="text-xs font-semibold uppercase tracking-[0.12em] text-[#c9ccc2]">Workspace</span>
          </Link>
          <nav aria-label="Principale" className="mt-6 px-3">
            <ul className="space-y-0.5">
              {NAV.map((n) => (
                <li key={n.to}>
                  <NavLink
                    to={n.to}
                    end={n.to === '/'}
                    className={({ isActive }) =>
                      `group/nav flex min-h-11 items-center gap-3 rounded-[10px] px-3 font-semibold ${isActive ? 'bg-signal text-ink shadow-[0_6px_16px_-8px_rgb(255_219_89/0.6)]' : 'text-[#e0e2d9] hover:bg-white/10 hover:text-white'}`
                    }
                  >
                    <Icon name={n.icon} className="transition-transform duration-200 group-hover/nav:scale-110" />
                    <span className="flex-1">{n.label}</span>
                    {!!counts[n.to] && (
                      <span className="rounded-full bg-white/15 px-2 text-xs font-bold [.bg-signal_&]:bg-ink [.bg-signal_&]:text-signal">
                        {counts[n.to]}
                        <span className="sr-only">{n.to === '/' ? ' da fare' : ' non letti'}</span>
                      </span>
                    )}
                  </NavLink>
                </li>
              ))}
            </ul>
          </nav>
          <div className="mt-7 min-h-0 flex-1 overflow-y-auto px-3">
            <h2 className="px-3 text-xs font-bold uppercase tracking-[0.12em] text-[#c9ccc2]">I tuoi spazi</h2>
            <ul className="mt-2 space-y-0.5">
              {pinned.map((s) => (
                <li key={s.id}>
                  <NavLink
                    to={`/spazi/${s.id}`}
                    className={({ isActive }) =>
                      `flex min-h-11 items-center gap-3 rounded-[10px] px-3 text-sm ${isActive ? 'bg-white/12 font-bold text-white' : 'text-[#e0e2d9] hover:translate-x-0.5 hover:bg-white/10 hover:text-white'}`
                    }
                  >
                    <SpaceMark kind={s.kind} onDark />
                    <span className="min-w-0 flex-1 truncate">{s.name}</span>
                  </NavLink>
                </li>
              ))}
            </ul>
          </div>
          <div className="border-t border-white/10 p-3">
            <NavLink to="/impostazioni" className="flex min-h-11 items-center gap-3 rounded-[10px] px-3 text-sm text-[#e0e2d9] hover:bg-white/10">
              <span className="grid size-8 place-items-center rounded-full bg-signal text-xs font-bold text-ink" aria-hidden="true">
                {me?.initials}
              </span>
              <span className="flex-1">
                <span className="block font-semibold text-white">{me?.name ?? '—'}</span>
                <span className="block text-xs">Profilo e notifiche</span>
              </span>
            </NavLink>
          </div>
        </aside>

        <div className="flex min-w-0 flex-col">
          {/* Barra superiore: ricerca sempre a portata, un solo pulsante "Nuovo" */}
          <header className="glass-bar sticky top-0 z-30 border-b border-line">
            <div className="mx-auto flex h-14 max-w-6xl items-center gap-2 px-4 lg:h-16 lg:px-8">
              <Link to="/" className="flex min-h-11 items-center rounded lg:hidden" aria-label="ORA! Workspace, vai a Oggi">
                <span className="rounded-md bg-ink px-2 py-0.5 text-lg font-extrabold tracking-tight text-signal">ORA!</span>
              </Link>
              <Link
                to="/cerca"
                className="ml-auto flex min-h-11 items-center gap-2 rounded-[10px] px-3 text-ink-2 hover:bg-ink/[0.06] lg:ml-0 lg:w-[22rem] lg:border lg:border-field lg:bg-surface/80 lg:hover:border-ink lg:hover:bg-surface lg:hover:text-ink"
              >
                <Icon name="cerca" />
                <span className="sr-only lg:not-sr-only">Cerca in ciò che puoi vedere</span>
                {shortcuts && (
                  <kbd className="ml-auto hidden rounded border border-line px-1.5 text-xs lg:inline" aria-hidden="true">
                    /
                  </kbd>
                )}
              </Link>
              <button
                onClick={() => setDemo(true)}
                className="press flex min-h-11 items-center gap-2 rounded-[10px] border border-dashed border-field px-3 text-sm hover:border-ink hover:bg-ink/[0.04] lg:ml-auto"
              >
                <span aria-hidden="true" className="font-bold">
                  Demo
                </span>
                <span className="sr-only">Controlli della demo, profilo attuale: </span>
                <span className="max-w-[7rem] truncate text-ink-2">{persona?.label ?? 'scegli'}</span>
              </button>
              <button
                onClick={() => openCreate()}
                className="press hidden min-h-11 items-center gap-2 rounded-[10px] border border-ink/10 bg-signal px-4 font-semibold text-ink hover:-translate-y-px hover:bg-[#f5cf45] hover:shadow-[0_8px_18px_-8px_rgb(122_96_0/0.55)] lg:inline-flex [&>svg]:transition-transform [&>svg]:duration-300 hover:[&>svg]:rotate-90"
              >
                <Icon name="piu" /> Nuovo
              </button>
              <Link to="/impostazioni" className="press grid size-11 place-items-center rounded-[10px] hover:bg-ink/[0.06] lg:hidden" aria-label={`${me?.initials ?? ''} — profilo e notifiche`}>
                <span className="grid size-8 place-items-center rounded-full bg-ink text-xs font-bold text-signal" aria-hidden="true">
                  {me?.initials}
                </span>
              </Link>
            </div>
          </header>

          <main id="contenuto" ref={mainRef} tabIndex={-1} className="mx-auto w-full max-w-6xl flex-1 px-4 pb-32 pt-5 outline-none lg:px-8 lg:pb-16 lg:pt-8">
            {ws.isPending ? (
              <>
                <h1 className="mb-4 text-2xl font-bold">Caricamento…</h1>
                <SkeletonList rows={6} />
              </>
            ) : ws.isError ? (
              <>
                <h1 className="mb-4 text-2xl font-bold">Connessione non riuscita</h1>
                <ErrorState error={ws.error} onRetry={() => ws.refetch()} />
              </>
            ) : (
              <Suspense fallback={<SkeletonList rows={5} label="Caricamento della pagina" />}>
                {/* Entrata morbida a ogni cambio di sezione (non tra le schede della stessa pagina). */}
                <div key={section(loc.pathname)} className="animate-page-in">
                  <Outlet />
                </div>
              </Suspense>
            )}
          </main>
        </div>
      </div>

      {/* Mobile: 4 destinazioni + "Nuovo" al centro, raggiungibili col pollice */}
      <nav aria-label="Principale" className="glass-nav fixed inset-x-0 bottom-0 z-40 border-t border-line pb-[env(safe-area-inset-bottom)] lg:hidden">
        <ul className="mx-auto grid max-w-lg grid-cols-5">
          {NAV.slice(0, 2).map((n) => (
            <BottomItem key={n.to} to={n.to} label={n.label} icon={n.icon} count={counts[n.to]} />
          ))}
          <li className="grid place-items-center">
            <button onClick={() => openCreate()} className="press grid size-14 -translate-y-3 place-items-center rounded-full bg-signal text-ink shadow-[0_10px_22px_-8px_rgb(122_96_0/0.6)] ring-4 ring-paper" aria-label="Nuovo contenuto">
              <Icon name="piu" size={26} />
            </button>
          </li>
          {NAV.slice(2).map((n) => (
            <BottomItem key={n.to} to={n.to} label={n.label} icon={n.icon} count={counts[n.to]} />
          ))}
        </ul>
      </nav>

      {data && create && (
        <CreateDialog
          open
          onClose={() => setCreate(null)}
          initialKind={create.kind}
          initialSpaceId={create.spaceId ?? (data ? defaultSpace(data, loc.pathname) : undefined)}
        />
      )}
      <DemoDialog open={demo} onClose={() => setDemo(false)} />
      <ShortcutsDialog open={help} onClose={() => setHelp(false)} />
    </CreateCtx.Provider>
  )
}

function section(path: string) {
  return path.split('/').slice(0, 3).join('/')
}

function defaultSpace(data: NonNullable<ReturnType<typeof useWorkspace>['data']>, path: string): ID | undefined {
  const m = path.match(/^\/spazi\/([^/]+)/)
  if (m && roleIn(data, data.me, m[1])) return m[1]
  return mySpaces(data, data.me)[0]?.id
}

function BottomItem({ to, label, icon, count }: { to: string; label: string; icon: IconName; count?: number }) {
  return (
    <li>
      <NavLink
        to={to}
        end={to === '/'}
        className={({ isActive }) =>
          `group/b press relative flex min-h-14 flex-col items-center justify-center gap-0.5 text-xs font-semibold ${isActive ? 'text-ink' : 'text-ink-2 hover:text-ink'}`
        }
      >
        {({ isActive }) => (
          <>
            <span
              className={`grid h-7 place-items-center rounded-full transition-[width,background-color] duration-300 ease-[var(--ease-pop)] ${isActive ? 'w-14 bg-signal' : 'w-9 group-hover/b:bg-ink/[0.06]'}`}
            >
              <Icon name={icon} />
            </span>
            {label}
            {!!count && (
              <span className="absolute right-[calc(50%-1.6rem)] top-1 min-w-5 rounded-full bg-ink px-1 text-center text-[0.7rem] leading-5 text-white">
                {count}
                <span className="sr-only">{to === '/' ? ' da fare' : ' non letti'}</span>
              </span>
            )}
          </>
        )}
      </NavLink>
    </li>
  )
}

export function PageTitle({ children, eyebrow, actions }: { children: ReactNode; eyebrow?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-end gap-3">
      <div className="min-w-0 flex-1">
        {eyebrow && <div className="mb-1 text-sm text-ink-2">{eyebrow}</div>}
        <h1 className="text-[1.75rem] font-extrabold leading-tight lg:text-[2.1rem]">{children}</h1>
      </div>
      {actions}
    </div>
  )
}
