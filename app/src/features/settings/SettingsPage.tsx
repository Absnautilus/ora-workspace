import { useAct, useWs } from '../../data/queries'
import type { NotifyMode } from '../../data/types'
import { PageTitle } from '../../layout/Shell'
import { useDemo } from '../../state/demo'
import { ShortcutsTable } from '../../layout/ShortcutsDialog'
import { useToast } from '../../ui/Toast'
import { NotifyChoice } from './NotifyChoice'
import { mySpaces, roleIn } from '../../data/auth'
import { ROLE } from '../../ui/labels'

export function SettingsPage() {
  const ws = useWs()
  const act = useAct()
  const toast = useToast()
  const { shortcuts, setShortcuts } = useDemo()
  const me = ws.people.find((p) => p.id === ws.me)!
  return (
    <>
      <PageTitle eyebrow="Profilo e notifiche">{me.name}</PageTitle>
      <div className="grid max-w-5xl gap-10 lg:grid-cols-2">
        <section aria-labelledby="h-n">
          <h2 id="h-n" className="mb-2 text-lg font-bold">
            Notifiche
          </h2>
          <NotifyChoice
            value={ws.notify[ws.me]}
            onChange={(m: NotifyMode) => act.mutate({ type: 'notify', mode: m }, { onSuccess: () => toast({ tone: 'ok', text: 'Preferenza salvata.' }) })}
          />
          <p className="mt-3 text-sm text-ink-2">Le notifiche non contengono mai il testo dei messaggi: solo «Hai un nuovo messaggio da Sara». Il contenuto si legge dopo lo sblocco.</p>
        </section>
        <div className="space-y-10">
          <section aria-labelledby="h-s">
            <h2 id="h-s" className="mb-2 text-lg font-bold">
              I tuoi ruoli
            </h2>
            <ul className="rounded-[16px] bg-surface px-4">
              {mySpaces(ws, ws.me).map((s) => (
                <li key={s.id} className="flex justify-between gap-3 border-b border-line py-3 last:border-b-0">
                  <span>{s.name}</span>
                  <span className="text-ink-2">{ROLE[roleIn(ws, ws.me, s.id)!]}</span>
                </li>
              ))}
            </ul>
            <p className="mt-2 text-sm text-ink-2">I ruoli li assegnano gli amministratori. Ogni modifica è registrata.</p>
          </section>
          <section aria-labelledby="h-sec">
            <h2 id="h-sec" className="mb-2 text-lg font-bold">
              Sicurezza
            </h2>
            <p className="rounded-[16px] bg-surface p-4">
              Verifica in due passaggi: <strong>attiva</strong> (app di autenticazione). Obbligatoria per coordinatori e amministratori.
            </p>
          </section>
          <section aria-labelledby="h-k">
            <h2 id="h-k" className="mb-2 text-lg font-bold">
              Tastiera
            </h2>
            <label className="mb-3 flex min-h-11 items-center gap-3">
              <input type="checkbox" className="size-5 accent-ink" checked={shortcuts} onChange={(e) => setShortcuts(e.target.checked)} />
              Scorciatoie a un tasto attive
            </label>
            <ShortcutsTable />
          </section>
        </div>
      </div>
    </>
  )
}
