import type { ReactNode } from 'react'
import { Link } from 'react-router'
import type { Item, Space } from '../data/types'
import { Icon } from './Icon'
import { KIND } from './labels'

// Riga di elenco: l'unità base dell'interfaccia (al posto delle card).
// Il tipo è sempre detto a parole, l'icona è un rinforzo visivo.
export function ItemRow({ item, meta, tag, actions, unread }: { item: Item; meta?: ReactNode; tag?: ReactNode; actions?: ReactNode; unread?: boolean }) {
  const k = KIND[item.kind]
  return (
    <li className="group flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-line py-3 last:border-b-0 sm:flex-nowrap">
      <Link to={`/c/${item.id}`} className="flex min-h-11 min-w-0 flex-1 basis-60 items-start gap-3 rounded-[10px] py-0.5 hover:[&_.t]:underline">
        <span className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-full bg-paper ring-1 ring-line">
          <Icon name={k.icon} size={18} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-xs font-semibold uppercase tracking-wide text-ink-2">
            {tag ?? k.label}
            {unread && (
              <span className="ml-2 inline-flex items-center gap-1 normal-case tracking-normal text-ink">
                <span className="size-2 rounded-full bg-ink" aria-hidden="true" />
                nuovo
              </span>
            )}
          </span>
          <span className="t block font-bold leading-snug underline-offset-2">{item.title}</span>
          {meta && <span className="block text-sm text-ink-2">{meta}</span>}
        </span>
      </Link>
      {actions && <div className="flex shrink-0 gap-2 pl-12 sm:pl-0">{actions}</div>}
    </li>
  )
}

export function spaceName(spaces: Space[], id: string) {
  return spaces.find((s) => s.id === id)?.name ?? ''
}
