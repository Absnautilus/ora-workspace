import type { NotifyMode } from '../../data/types'

const OPTIONS: { v: NotifyMode; t: string; d: string }[] = [
  { v: 'essenziali', t: 'Solo ciò che mi riguarda (consigliato)', d: 'Inviti, attività assegnate, approvazioni e messaggi diretti. Tutto il resto lo trovi in Oggi quando apri l\'app.' },
  { v: 'riepilogo', t: 'Un riepilogo al giorno', d: 'Un solo avviso alle 18 con le novità. Le scadenze urgenti arrivano comunque.' },
  { v: 'tutto', t: 'Tutto', d: 'Ogni nuovo contenuto e messaggio nei tuoi spazi. Sconsigliato se fai parte di molti gruppi.' },
]

export function NotifyChoice({ value, onChange }: { value: NotifyMode; onChange: (v: NotifyMode) => void }) {
  return (
    <fieldset className="space-y-2">
      <legend className="sr-only">Livello di notifiche</legend>
      {OPTIONS.map((o) => (
        <label key={o.v} className="flex cursor-pointer items-start gap-3 rounded-[10px] border border-line bg-surface p-4 has-[:checked]:border-ink has-[:checked]:bg-signal-soft">
          <input type="radio" name="notify" value={o.v} checked={value === o.v} onChange={() => onChange(o.v)} className="mt-1 size-5 accent-ink" />
          <span>
            <span className="block font-bold">{o.t}</span>
            <span className="block text-sm text-ink-2">{o.d}</span>
          </span>
        </label>
      ))}
    </fieldset>
  )
}
