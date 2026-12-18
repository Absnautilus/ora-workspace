import type { Person } from '../data/types'

export function Avatar({ person, size = 32 }: { person?: Person; size?: number }) {
  return (
    <span
      aria-hidden="true"
      className="inline-grid shrink-0 place-items-center rounded-full bg-ink text-[0.72rem] font-bold text-signal"
      style={{ width: size, height: size }}
    >
      {person?.initials ?? '?'}
    </span>
  )
}
