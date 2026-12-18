import { DEMO_NOW } from '../data/seed'

const day = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
const DAY = 86_400_000

export function relDay(iso: string): string {
  const d = new Date(iso)
  const diff = Math.round((day(d) - day(DEMO_NOW)) / DAY)
  if (diff === 0) return 'oggi'
  if (diff === 1) return 'domani'
  if (diff === -1) return 'ieri'
  if (diff > 1 && diff < 7) return d.toLocaleDateString('it-IT', { weekday: 'long' })
  return d.toLocaleDateString('it-IT', { day: 'numeric', month: 'long', ...(d.getFullYear() !== DEMO_NOW.getFullYear() ? { year: 'numeric' } : {}) })
}
export const time = (iso: string) => new Date(iso).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })
export const longDate = (iso: string) =>
  new Date(iso).toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
export const dayKey = (iso: string) => iso.slice(0, 10)
export const isPast = (iso: string) => new Date(iso).getTime() < DEMO_NOW.getTime()
export const daysFromNow = (iso: string) => Math.round((day(new Date(iso)) - day(DEMO_NOW)) / DAY)

export function dueLabel(iso: string): string {
  const n = daysFromNow(iso)
  if (n < 0) return `scaduta ${relDay(iso)}`
  if (n === 0) return `entro oggi, ${time(iso)}`
  return `entro ${relDay(iso)}`
}
export function plural(n: number, one: string, many: string) {
  return `${n} ${n === 1 ? one : many}`
}
