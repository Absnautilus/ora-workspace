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
      <Link
        to={`/c/${item.id}`}
        className="group/row -mx-2 flex min-h-11 min-w-0 flex-1 basis-60 items-start gap-3 rounded-[12px] px-2 py-1.5 hover:bg-surface hover:shadow-[0_1px_0_rgb(36_38_32/0.06),0_6px_18px_-12px_rgb(36_38_32/0.35)] active:bg-surface"
      >
        <span className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-full bg-paper ring-1 ring-line transition-[background-color,box-shadow,scale] duration-200 group-hover/row:scale-105 group-hover/row:bg-signal-soft group-hover/row:ring-signal">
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
          <span className="t block font-bold leading-snug underline-offset-2 group-focus-visible/row:underline">{item.title}</span>
          {meta && <span className="block text-sm text-ink-2">{meta}</span>}
        </span>
        <Icon
          name="freccia"
          size={18}
          className="mt-2.5 hidden -translate-x-1 text-ink-2 opacity-0 transition-[opacity,translate] duration-200 group-hover/row:translate-x-0 group-hover/row:opacity-100 group-focus-visible/row:opacity-100 sm:block"
        />
      </Link>
      {actions && <div className="flex shrink-0 gap-2 pl-12 sm:pl-0">{actions}</div>}
    </li>
  )
}

export function spaceName(spaces: Space[], id: string) {
  return spaces.find((s) => s.id === id)?.name ?? ''
}
