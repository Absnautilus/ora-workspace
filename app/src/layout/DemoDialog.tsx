import { useNavigate } from 'react-router'
import { useQueryClient } from '@tanstack/react-query'
import { PERSONAS, useDemo } from '../state/demo'
import { Button } from '../ui/Button'
import { Dialog } from '../ui/Dialog'
import { useToast } from '../ui/Toast'

// Controlli che esistono solo nella demo: non fanno parte del prodotto.
export function DemoDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const d = useDemo()
  const nav = useNavigate()
  const qc = useQueryClient()
  const toast = useToast()
  return (
    <Dialog open={open} onClose={onClose} title="Controlli della demo" description="Servono a provare la proposta. Non fanno parte del prodotto.">
      <fieldset>
        <legend className="mb-2 font-bold">Vedi l'applicazione come</legend>
        <div className="space-y-2">
          {PERSONAS.map((p) => (
            <label key={p.id} className="flex min-h-11 cursor-pointer items-start gap-3 rounded-[10px] border border-line p-3 has-[:checked]:border-ink has-[:checked]:bg-signal-soft">
              <input
                type="radio"
                name="persona"
                className="mt-1 size-5 accent-ink"
                checked={d.personaId === p.id}
                onChange={() => {
                  d.setPersona(p.id)
                  nav('/')
                  onClose()
                }}
              />
              <span>
                <span className="font-bold">{p.label}</span> — {p.profile}
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset className="mt-5">
        <legend className="mb-1 font-bold">Stile delle superfici</legend>
        <p className="mb-2 text-sm text-ink-2">Proposta da confrontare: il vetro si applica solo a barre, finestre e conferme.</p>
        <div className="grid grid-cols-2 gap-2">
          {(
            [
              ['vetro', 'Vetro', 'Barre e finestre traslucide'],
              ['pieno', 'Pieno', 'Superfici opache'],
            ] as const
          ).map(([v, label, hint]) => (
            <label key={v} className="flex min-h-11 cursor-pointer items-start gap-3 rounded-[10px] border border-line p-3 hover:border-field has-[:checked]:border-ink has-[:checked]:bg-signal-soft">
              <input type="radio" name="surface" className="mt-1 size-5 accent-ink" checked={d.surface === v} onChange={() => d.setSurface(v)} />
              <span>
                <span className="block font-bold">{label}</span>
                <span className="block text-sm text-ink-2">{hint}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset className="mt-5 space-y-3">
        <legend className="mb-2 font-bold">Simula le condizioni di rete</legend>
        <label className="flex min-h-11 items-center gap-3">
          <input type="checkbox" className="size-5 accent-ink" checked={d.slow} onChange={(e) => d.setSlow(e.target.checked)} />
          Rete lenta (mostra gli stati di caricamento)
        </label>
        <Button
          onClick={() => {
            d.failNext()
            qc.invalidateQueries()
            onClose()
          }}
        >
          Fai fallire la prossima richiesta
        </Button>
      </fieldset>
      <div className="mt-5 flex flex-wrap gap-2 border-t border-line pt-4">
        <Button
          variant="quiet"
          onClick={() => {
            d.reset()
            toast({ text: 'Dati della demo ripristinati.', tone: 'ok' })
          }}
        >
          Ripristina i dati
        </Button>
        <Button
          variant="quiet"
          onClick={() => {
            d.setPersona(null)
            onClose()
            nav('/')
          }}
        >
          Torna alla scelta del profilo
        </Button>
      </div>
    </Dialog>
  )
}
