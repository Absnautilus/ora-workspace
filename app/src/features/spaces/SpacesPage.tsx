import { useState } from 'react'
import { Link } from 'react-router'
import { lineage, mySpaces, roleIn } from '../../data/auth'
import { useWs } from '../../data/queries'
import type { Space, SpaceKind } from '../../data/types'
import { PageTitle } from '../../layout/Shell'
import { SpaceMark } from '../../ui/SpaceMark'
import { LEVEL, ROLE, SPACE_KIND } from '../../ui/labels'
import { Icon } from '../../ui/Icon'

const ORDER: SpaceKind[] = ['territorio', 'gruppo', 'progetto']
const HEAD: Record<SpaceKind, string> = { territorio: 'Territori', gruppo: 'Gruppi di lavoro', progetto: 'Progetti' }

export function SpacesPage() {
  const ws = useWs()
  const mine = mySpaces(ws, ws.me)
  const roots = ws.spaces.filter((s) => !s.parentId)
  return (
    <>
      <PageTitle>Spazi</PageTitle>
      <p className="-mt-3 mb-6 max-w-prose text-ink-2">Gli spazi di cui fai parte. La forma del segno indica il tipo: ● territorio, ○ gruppo, ◉ progetto.</p>
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="space-y-6">
          {ORDER.map((k) => {
            const list = mine.filter((s) => s.kind === k)
            if (!list.length) return null
            return (
              <section key={k} aria-labelledby={`h-${k}`}>
                <h2 id={`h-${k}`} className="mb-1 text-lg font-bold">
                  {HEAD[k]}
                </h2>
                <ul className="rounded-[16px] bg-surface px-2">
                  {list.map((s) => (
                    <SpaceRow key={s.id} s={s} />
                  ))}
                </ul>
              </section>
            )
          })}
        </div>
        <section aria-labelledby="h-tree">
          <h2 id="h-tree" className="mb-1 text-lg font-bold">
            Esplora l'organizzazione
          </h2>
          <p className="mb-2 text-sm text-ink-2">Facoltativo: serve solo se cerchi un'altra struttura. Vedrai i contenuti che ti sono stati condivisi.</p>
          <div className="rounded-[16px] bg-surface p-2">
            <Tree nodes={roots} />
          </div>
        </section>
      </div>
    </>
  )
}

function SpaceRow({ s }: { s: Space }) {
  const ws = useWs()
  const role = roleIn(ws, ws.me, s.id)
  const path = lineage(ws, s.id).slice(0, -1).slice(-2).map((x) => x.name.replace('ORA! ', ''))
  return (
    <li className="border-b border-line last:border-b-0">
      <Link to={`/spazi/${s.id}`} className="flex min-h-16 items-center gap-3 rounded-[10px] px-2 py-2 hover:bg-paper">
        <SpaceMark kind={s.kind} size={18} />
        <span className="min-w-0 flex-1">
          <span className="block font-bold">{s.name}</span>
          <span className="block text-sm text-ink-2">
            {s.level ? LEVEL[s.level] : SPACE_KIND[s.kind]}
            {path.length ? ` · ${path.join(' › ')}` : ''}
          </span>
        </span>
        {role && <span className="rounded-full bg-paper px-2.5 py-0.5 text-xs font-semibold ring-1 ring-line">{ROLE[role]}</span>}
        <Icon name="avanti" size={18} />
      </Link>
    </li>
  )
}

function Tree({ nodes, depth = 0 }: { nodes: Space[]; depth?: number }) {
  return (
    <ul className={depth ? 'ml-5 border-l border-line pl-1' : ''}>
      {nodes.map((n) => (
        <TreeNode key={n.id} n={n} depth={depth} />
      ))}
    </ul>
  )
}

function TreeNode({ n, depth }: { n: Space; depth: number }) {
  const ws = useWs()
  const kids = ws.spaces.filter((s) => s.parentId === n.id)
  const [open, setOpen] = useState(depth < 1)
  const mine = !!roleIn(ws, ws.me, n.id)
  return (
    <li>
      <div className="flex items-center">
        {kids.length ? (
          <button
            aria-expanded={open}
            aria-label={`${open ? 'Nascondi' : 'Mostra'} le strutture di ${n.name}`}
            onClick={() => setOpen(!open)}
            className="grid size-11 shrink-0 place-items-center rounded-[8px] hover:bg-ink/[0.06]"
          >
            <Icon name="avanti" size={16} className={`transition-transform duration-200 ${open ? 'rotate-90' : ''}`} />
          </button>
        ) : (
          <span className="size-11 shrink-0" />
        )}
        <Link to={`/spazi/${n.id}`} className="inline-flex min-h-11 min-w-0 items-center gap-2 rounded-[8px] px-1 underline-offset-2 hover:underline">
          <SpaceMark kind={n.kind} size={12} />
          <span className="truncate">{n.name}</span>
          {mine && <span className="rounded-full bg-signal px-1.5 text-xs font-bold text-ink">tu<span className="sr-only">, ne fai parte</span></span>}
        </Link>
      </div>
      {open && kids.length > 0 && <Tree nodes={kids} depth={depth + 1} />}
    </li>
  )
}
