import { PageTitle } from '../layout/Shell'
import { ButtonLink } from '../ui/Button'

export function NotFound({ title = 'Pagina non trovata' }: { title?: string }) {
  return (
    <>
      <PageTitle>{title}</PageTitle>
      <p className="max-w-prose text-ink-2">
        Potrebbe essere stata spostata, oppure non hai i permessi per vederla. Per tutela della riservatezza non distinguiamo i due casi.
      </p>
      <ButtonLink to="/" variant="primary" className="mt-4">
        Torna a Oggi
      </ButtonLink>
    </>
  )
}
