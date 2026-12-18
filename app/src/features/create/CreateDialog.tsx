import { useEffect, useId, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { membersOf, mySpaces, roleIn } from '../../data/auth'
import { reachPreview, type Draft } from '../../data/api'
import { useAct, useWs } from '../../data/queries'
import type { Access, Grant, ID, ItemKind } from '../../data/types'
import { Button } from '../../ui/Button'
import { Dialog } from '../../ui/Dialog'
import { Icon } from '../../ui/Icon'
import { useToast } from '../../ui/Toast'
import { KIND } from '../../ui/labels'
import { RecipientPicker } from './RecipientPicker'

/** Accesso proposto per lo spazio di pubblicazione: il caso più comune per tipo. */
const DEFAULT_ACCESS: Record<ItemKind, Access> = {
  avviso: 'commenta',
  evento: 'commenta',
  attivita: 'modifica',
  richiesta: 'commenta',
  documento: 'vede',
  decisione: 'vede',
}
const WIDE_REACH = 100

export function CreateDialog({ open, onClose, initialKind, initialSpaceId }: { open: boolean; onClose: () => void; initialKind?: ItemKind; initialSpaceId?: ID }) {
  const ws = useWs()
  const act = useAct()
  const toast = useToast()
  const nav = useNavigate()
  const id = useId()
  const summaryRef = useRef<HTMLDivElement>(null)
  const spaces = mySpaces(ws, ws.me)
  const canDecide = spaces.some((s) => ['coordinatore', 'amministratore'].includes(roleIn(ws, ws.me, s.id) ?? ''))
  const kinds = (Object.keys(KIND) as ItemKind[]).filter((k) => k !== 'decisione' || canDecide)

  const [kind, setKind] = useState<ItemKind | null>(initialKind ?? null)
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [home, setHome] = useState<ID>(initialSpaceId ?? spaces[0]?.id ?? '')
  const [grants, setGrants] = useState<Grant[]>([])
  const [touchedGrants, setTouchedGrants] = useState(false)
  const [date, setDate] = useState('2027-01-15')
  const [from, setFrom] = useState('18:30')
  const [to, setTo] = useState('20:00')
  const [place, setPlace] = useState('')
  const [assignee, setAssignee] = useState<ID>(ws.me)
  const [approver, setApprover] = useState<ID>('')
  const [errors, setErrors] = useState<Record<string, string>>({})

  // Finché l'utente non tocca i destinatari, seguono lo spazio di pubblicazione.
  useEffect(() => {
    if (kind && !touchedGrants) setGrants(home ? [{ target: { type: 'space', id: home }, access: DEFAULT_ACCESS[kind] }] : [])
  }, [home, kind, touchedGrants])

  const homeMembers = membersOf(ws, home)
  const coordinators = homeMembers.filter((m) => m.role === 'coordinatore' && m.personId !== ws.me)
  useEffect(() => setApprover(coordinators[0]?.personId ?? ''), [home]) // eslint-disable-line react-hooks/exhaustive-deps

  const reach = reachPreview(grants)

  const submit = () => {
    const e: Record<string, string> = {}
    if (!title.trim()) e.title = 'Scrivi un titolo.'
    if (!grants.length) e.grants = 'Scegli almeno un destinatario.'
    if (kind === 'evento' && to <= from) e.time = 'L\'orario di fine deve venire dopo l\'inizio.'
    if (kind === 'richiesta' && !approver) e.approver = 'In questo spazio non c\'è un coordinatore a cui chiedere: scegli un altro spazio.'
    setErrors(e)
    if (Object.keys(e).length) {
      requestAnimationFrame(() => summaryRef.current?.focus())
      return
    }
    const draft: Draft = {
      kind: kind!,
      title,
      body,
      homeSpaceId: home,
      grants,
      ...(kind === 'evento' && { start: `${date}T${from}:00`, end: `${date}T${to}:00`, place }),
      ...(kind === 'attivita' && { due: `${date}T18:00:00`, assigneeIds: [assignee] }),
      ...(kind === 'richiesta' && { due: `${date}T18:00:00`, approverIds: [approver] }),
    }
    act.mutate(
      { type: 'create', draft },
      {
        onSuccess: (r) => {
          onClose()
          toast({ tone: 'ok', text: `Pubblicato «${title.trim()}». Lo vedranno circa ${reach.people} persone.` })
          if (r.id) nav(`/c/${r.id}`)
        },
        onError: (er) => {
          setErrors({ server: er.message })
          requestAnimationFrame(() => summaryRef.current?.focus())
        },
      },
    )
  }

  const field = 'mt-1 block min-h-11 w-full rounded-[10px] border border-field bg-surface px-3 aria-[invalid]:border-2 aria-[invalid]:border-danger'
  const err = (k: string) =>
    errors[k] && (
      <p id={`${id}-${k}-err`} className="mt-1 flex items-center gap-1 text-sm font-semibold text-danger">
        <Icon name="allerta" size={16} /> {errors[k]}
      </p>
    )
  const errProps = (k: string) => (errors[k] ? { 'aria-invalid': true as const, 'aria-describedby': `${id}-${k}-err` } : {})

  const chooser = (
        <ul className="grid gap-2 sm:grid-cols-2">
          {kinds.map((k) => (
            <li key={k}>
              <button onClick={() => setKind(k)} className="flex h-full min-h-16 w-full items-start gap-3 rounded-[10px] border border-line p-3 text-left hover:border-ink hover:bg-paper">
                <span className="grid size-9 shrink-0 place-items-center rounded-full bg-signal-soft">
                  <Icon name={KIND[k].icon} size={18} />
                </span>
                <span>
                  <span className="block font-bold">{KIND[k].label}</span>
                  <span className="block text-sm text-ink-2">{KIND[k].hint}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
  )

  return (
    <Dialog
      open={open}
      onClose={onClose}
      wide={!!kind}
      title={kind ? `Nuovo: ${KIND[kind].label.toLowerCase()}` : 'Cosa vuoi creare?'}
      footer={
        kind && (
        <>
          {!initialKind && (
            <Button variant="quiet" className="mr-auto" onClick={() => setKind(null)}>
              Cambia tipo
            </Button>
          )}
          <Button onClick={onClose}>Annulla</Button>
          <Button variant="primary" busy={act.isPending} onClick={submit}>
            Pubblica
          </Button>
        </>
        )
      }
    >
      {!kind ? chooser : (
      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault()
          submit()
        }}
        className="space-y-5"
      >
        {Object.keys(errors).length > 0 && (
          <div ref={summaryRef} tabIndex={-1} role="alert" className="rounded-[10px] border-2 border-danger bg-danger-soft p-3">
            <p className="font-bold text-danger">Prima di pubblicare, correggi:</p>
            <ul className="list-disc pl-5 text-sm">
              {Object.values(errors).map((m) => (
                <li key={m}>{m}</li>
              ))}
            </ul>
          </div>
        )}

        <div>
          <label htmlFor={`${id}-title`} className="block font-semibold">
            Titolo
          </label>
          <input id={`${id}-title`} value={title} onChange={(e) => setTitle(e.target.value)} className={field} autoFocus {...errProps('title')} />
          {err('title')}
        </div>

        {kind === 'evento' && (
          <fieldset className="grid gap-3 sm:grid-cols-[1fr_auto_auto]">
            <legend className="mb-1 font-semibold">Quando e dove</legend>
            <label className="text-sm font-semibold">
              Data
              <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={field} />
            </label>
            <label className="text-sm font-semibold">
              Inizio
              <input type="time" value={from} onChange={(e) => setFrom(e.target.value)} className={field} {...errProps('time')} />
            </label>
            <label className="text-sm font-semibold">
              Fine
              <input type="time" value={to} onChange={(e) => setTo(e.target.value)} className={field} {...errProps('time')} />
            </label>
            <div className="sm:col-span-3">{err('time')}</div>
            <label className="text-sm font-semibold sm:col-span-3">
              Luogo o link
              <input value={place} onChange={(e) => setPlace(e.target.value)} className={field} />
            </label>
          </fieldset>
        )}

        {(kind === 'attivita' || kind === 'richiesta') && (
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-sm font-semibold">
              {kind === 'attivita' ? 'Scadenza' : 'Risposta entro'}
              <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={field} />
            </label>
            {kind === 'attivita' ? (
              <label className="text-sm font-semibold">
                Chi se ne occupa
                <select value={assignee} onChange={(e) => setAssignee(e.target.value)} className={field}>
                  {homeMembers.map((m) => (
                    <option key={m.personId} value={m.personId}>
                      {m.personId === ws.me ? 'Io' : ws.people.find((p) => p.id === m.personId)?.name}
                    </option>
                  ))}
                </select>
              </label>
            ) : (
              <div>
                <label className="text-sm font-semibold" htmlFor={`${id}-appr`}>
                  Chi approva
                </label>
                <select id={`${id}-appr`} value={approver} onChange={(e) => setApprover(e.target.value)} className={field} {...errProps('approver')}>
                  {coordinators.length === 0 && <option value="">Nessun coordinatore disponibile</option>}
                  {coordinators.map((m) => (
                    <option key={m.personId} value={m.personId}>
                      {ws.people.find((p) => p.id === m.personId)?.name}
                    </option>
                  ))}
                </select>
                {err('approver')}
              </div>
            )}
          </div>
        )}

        <div>
          <label htmlFor={`${id}-body`} className="block font-semibold">
            Descrizione <span className="font-normal text-ink-2">(facoltativa)</span>
          </label>
          <textarea id={`${id}-body`} rows={3} value={body} onChange={(e) => setBody(e.target.value)} className={`${field} py-2`} />
        </div>

        <div>
          <label htmlFor={`${id}-home`} className="block font-semibold">
            Pubblica in
          </label>
          <p className="text-sm text-ink-2">Lo spazio che ne è responsabile. Puoi condividerlo anche con altri qui sotto.</p>
          <select id={`${id}-home`} value={home} onChange={(e) => setHome(e.target.value)} className={field}>
            {spaces.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </div>

        <fieldset>
          <legend className="font-semibold">Chi lo riceve</legend>
          <p className="mb-2 text-sm text-ink-2">Puoi combinare territori, gruppi e persone. Nessun altro potrà vederlo.</p>
          <RecipientPicker
            value={grants}
            onChange={(g) => {
              setTouchedGrants(true)
              setGrants(g)
            }}
            defaultAccess={DEFAULT_ACCESS[kind] === 'modifica' ? 'commenta' : DEFAULT_ACCESS[kind]}
          />
          {err('grants')}
          <p
            className={`mt-3 flex items-start gap-2 rounded-[10px] p-3 text-sm ${reach.people > WIDE_REACH ? 'bg-signal-soft ring-1 ring-signal-ink' : 'bg-paper ring-1 ring-line'}`}
            aria-live="polite"
          >
            <Icon name={reach.people > WIDE_REACH ? 'allerta' : 'occhio'} size={18} className="mt-0.5" />
            <span>
              {grants.length === 0 ? (
                'Nessun destinatario: non lo vedrà nessuno oltre a te.'
              ) : (
                <>
                  Lo vedranno <strong>circa {reach.people} persone</strong> in {reach.spaces} {reach.spaces === 1 ? 'spazio' : 'spazi'}.
                  {reach.people > WIDE_REACH && ' È una diffusione ampia: controlla che sia voluta.'}
                </>
              )}
            </span>
          </p>
        </fieldset>
        <button type="submit" hidden />
      </form>
      )}
    </Dialog>
  )
}
