import { useEffect, useRef, useState } from 'react'
import { lineage, membersOf, mySpaces } from '../../data/auth'
import { useAct, useWs } from '../../data/queries'
import type { NotifyMode } from '../../data/types'
import { Button } from '../../ui/Button'
import { SpaceMark } from '../../ui/SpaceMark'
import { ROLE } from '../../ui/labels'
import { NotifyChoice } from '../settings/NotifyChoice'

// Benvenuto in 3 passi, saltabile. Obiettivo: far capire "dove sono" e
// "chi mi aiuta" senza dover conoscere l'organigramma.
export function Welcome() {
  const ws = useWs()
  const act = useAct()
  const [step, setStep] = useState(0)
  const [mode, setMode] = useState<NotifyMode>(ws.notify[ws.me] ?? 'essenziali')
  const h = useRef<HTMLHeadingElement>(null)
  useEffect(() => h.current?.focus(), [step])
  const me = ws.people.find((p) => p.id === ws.me)!
  const spaces = mySpaces(ws, ws.me)
  const first = spaces[0]
  const referent = first && membersOf(ws, first.id).find((m) => m.role === 'coordinatore')
  const refPerson = referent && ws.people.find((p) => p.id === referent.personId)

  const finish = () => act.mutate({ type: 'notify', mode }, { onSuccess: () => act.mutate({ type: 'onboarded' }) })

  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col px-5 py-8">
      <div className="flex items-center justify-between">
        <span className="rounded-md bg-ink px-2 py-0.5 text-lg font-extrabold tracking-tight text-signal">ORA!</span>
        <Button variant="quiet" onClick={() => act.mutate({ type: 'onboarded' })}>
          Salta, lo farò dopo
        </Button>
      </div>
      <p className="mt-8 text-sm font-semibold text-ink-2">
        Passo {step + 1} di 3
      </p>
      <div className="mt-2 flex gap-1.5" aria-hidden="true">
        {[0, 1, 2].map((i) => (
          <span key={i} className={`h-1.5 flex-1 rounded-full ${i <= step ? 'bg-ink' : 'bg-line'}`} />
        ))}
      </div>

      {step === 0 && (
        <section className="mt-8">
          <h1 ref={h} tabIndex={-1} className="text-3xl font-extrabold leading-tight outline-none">
            Ciao {me.name.split(' ')[0]}, ecco dove sei.
          </h1>
          <p className="mt-3 text-ink-2">Non serve conoscere tutta l'organizzazione: qui trovi ciò che ti riguarda, il resto arriva quando serve.</p>
          <ul className="mt-6 space-y-4">
            {spaces.map((s) => (
              <li key={s.id} className="rounded-[16px] bg-surface p-5">
                <div className="flex items-center gap-2 text-lg font-bold">
                  <SpaceMark kind={s.kind} /> {s.name}
                </div>
                <ol className="mt-3 flex flex-wrap items-center gap-x-1 gap-y-1 text-sm text-ink-2" aria-label="Fa parte di">
                  {lineage(ws, s.id).slice(0, -1).map((a) => (
                    <li key={a.id} className="after:ml-1 after:content-['›']">
                      {a.name}
                    </li>
                  ))}
                </ol>
              </li>
            ))}
          </ul>
          {refPerson && (
            <p className="mt-5 rounded-[10px] bg-signal-soft p-4">
              <strong>{refPerson.name}</strong> è {ROLE[referent!.role].toLowerCase()} del tuo circolo: è la persona a cui chiedere se hai dubbi.
            </p>
          )}
        </section>
      )}

      {step === 1 && (
        <section className="mt-8">
          <h1 ref={h} tabIndex={-1} className="text-3xl font-extrabold leading-tight outline-none">
            Quante notifiche vuoi ricevere?
          </h1>
          <p className="mt-3 text-ink-2">Puoi cambiarlo quando vuoi da «Profilo e notifiche».</p>
          <div className="mt-6">
            <NotifyChoice value={mode} onChange={setMode} />
          </div>
        </section>
      )}

      {step === 2 && (
        <section className="mt-8">
          <h1 ref={h} tabIndex={-1} className="text-3xl font-extrabold leading-tight outline-none">
            Tutto parte da «Oggi».
          </h1>
          <ul className="mt-6 space-y-4 text-lg">
            <li>
              <strong>Oggi</strong> — ciò che ti chiede una risposta: inviti, attività, approvazioni.
            </li>
            <li>
              <strong>Messaggi</strong> — le conversazioni, comprese quelle dentro eventi e attività.
            </li>
            <li>
              <strong>Agenda</strong> — gli appuntamenti di tutti i tuoi spazi in un'unica lista.
            </li>
            <li>
              <strong>Spazi</strong> — il tuo circolo, i gruppi e i progetti, ognuno con la sua pagina.
            </li>
          </ul>
        </section>
      )}

      <div className="mt-auto flex gap-2 pt-10">
        {step > 0 && <Button onClick={() => setStep(step - 1)}>Indietro</Button>}
        {step < 2 ? (
          <Button variant="primary" className="flex-1" onClick={() => setStep(step + 1)}>
            Continua
          </Button>
        ) : (
          <Button variant="primary" className="flex-1" busy={act.isPending} onClick={finish}>
            Vai a Oggi
          </Button>
        )}
      </div>
    </main>
  )
}
