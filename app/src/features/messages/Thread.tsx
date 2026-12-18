import { useId, useState } from 'react'
import { useWs } from '../../data/queries'
import type { Message } from '../../data/types'
import { Avatar } from '../../ui/Avatar'
import { Button } from '../../ui/Button'
import { relDay, time } from '../../ui/format'

export function Thread({
  messages,
  canWrite,
  readOnlyNote,
  onSend,
  sending,
  label,
}: {
  messages: Message[]
  canWrite: boolean
  readOnlyNote?: string
  onSend: (text: string, done: () => void) => void
  sending?: boolean
  label: string
}) {
  const ws = useWs()
  const [text, setText] = useState('')
  const [err, setErr] = useState('')
  const id = useId()
  const submit = () => {
    if (!text.trim()) {
      setErr('Scrivi qualcosa prima di inviare.')
      return
    }
    onSend(text, () => setText(''))
  }
  return (
    <div className="rounded-[16px] bg-surface">
      {messages.length === 0 ? (
        <p className="px-4 py-5 text-ink-2">Nessun messaggio. {canWrite ? 'Puoi iniziare tu la conversazione.' : ''}</p>
      ) : (
        <ol className="divide-y divide-line" aria-label="Messaggi">
          {messages.map((m) => {
            const p = ws.people.find((x) => x.id === m.authorId)
            return (
              <li key={m.id} className="flex gap-3 px-4 py-3">
                <Avatar person={p} />
                <div className="min-w-0 flex-1">
                  <p className="text-sm">
                    <strong>{m.authorId === ws.me ? 'Tu' : p?.name ?? 'Persona'}</strong>{' '}
                    <span className="text-ink-2">
                      · {relDay(m.at)}, {time(m.at)}
                    </span>
                  </p>
                  <p className="whitespace-pre-line break-words">{m.text}</p>
                </div>
              </li>
            )
          })}
        </ol>
      )}
      {canWrite ? (
        <form
          className="flex items-end gap-2 border-t border-line p-3"
          onSubmit={(e) => {
            e.preventDefault()
            submit()
          }}
        >
          <div className="flex-1">
            <label htmlFor={id} className="sr-only">
              {label}
            </label>
            <textarea
              id={id}
              rows={1}
              value={text}
              placeholder="Scrivi un messaggio"
              aria-invalid={!!err || undefined}
              aria-describedby={err ? `${id}-err` : `${id}-hint`}
              onChange={(e) => {
                setText(e.target.value)
                setErr('')
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) submit()
              }}
              className="block max-h-40 min-h-11 w-full resize-y rounded-[10px] border border-field px-3 py-2.5"
            />
            <p id={`${id}-hint`} className="sr-only">
              Ctrl più Invio per inviare.
            </p>
            {err && (
              <p id={`${id}-err`} className="mt-1 text-sm font-semibold text-danger">
                {err}
              </p>
            )}
          </div>
          <Button type="submit" variant="primary" icon="invia" busy={sending}>
            Invia
          </Button>
        </form>
      ) : (
        <p className="border-t border-line px-4 py-3 text-sm text-ink-2">{readOnlyNote}</p>
      )}
    </div>
  )
}
