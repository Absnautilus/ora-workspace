import { PERSONAS, useDemo } from '../../state/demo'

export function PersonaPicker() {
  const { setPersona } = useDemo()
  return (
    <main className="mx-auto max-w-3xl px-4 py-10 lg:py-16">
      <p className="inline-block rounded-md bg-ink px-2 py-0.5 text-2xl font-extrabold tracking-tight text-signal">ORA!</p>
      <h1 className="mt-6 text-3xl font-extrabold leading-tight lg:text-4xl">Proposta di workspace — anteprima navigabile</h1>
      <p className="mt-3 max-w-prose text-ink-2">
        Tutti i nomi e i contenuti sono inventati. Scegli un profilo: vedrai solo ciò che quella persona è autorizzata a vedere. Puoi cambiare profilo in ogni momento dal pulsante «Demo».
      </p>
      <ul className="mt-8 grid gap-3 sm:grid-cols-2">
        {PERSONAS.map((p) => (
          <li key={p.id}>
            <button
              onClick={() => setPersona(p.id)}
              className="flex h-full w-full flex-col items-start gap-1 rounded-[16px] border border-line bg-surface p-5 text-left hover:border-ink"
            >
              <span className="text-xl font-extrabold">{p.label}</span>
              <span className="font-semibold">{p.profile}</span>
              <span className="mt-1 text-sm text-ink-2">{p.journey}</span>
            </button>
          </li>
        ))}
      </ul>
    </main>
  )
}
