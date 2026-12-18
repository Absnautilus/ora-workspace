import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { demoNet, resetDemo } from '../data/api'
import type { ID } from '../data/types'

export const PERSONAS: { id: ID; label: string; profile: string; journey: string }[] = [
  {
    id: 'p-giulia',
    label: 'Giulia',
    profile: 'Iscritta da pochi giorni a un circolo',
    journey: 'Primo accesso, scopre il circolo e conferma la partecipazione all\'assemblea.',
  },
  {
    id: 'p-marco',
    label: 'Marco',
    profile: 'Collaboratore in un comune, un gruppo e un progetto',
    journey: 'Aggiorna la locandina, la invia in revisione e prende in carico una richiesta di un altro circolo.',
  },
  {
    id: 'p-sara',
    label: 'Sara',
    profile: 'Coordinatrice regionale',
    journey: 'Approva un preventivo registrando la decisione e convoca un incontro per più strutture con permessi diversi.',
  },
  {
    id: 'p-luca',
    label: 'Luca',
    profile: 'Amministratore regionale',
    journey: 'Cambia un ruolo, revoca un accesso e consulta il registro delle operazioni.',
  },
]

interface DemoCtx {
  personaId: ID | null
  setPersona: (id: ID | null) => void
  slow: boolean
  setSlow: (v: boolean) => void
  failNext: () => void
  reset: () => void
  shortcuts: boolean
  setShortcuts: (v: boolean) => void
  surface: Surface
  setSurface: (v: Surface) => void
}

/** Proposta visiva da confrontare: superfici piene o in vetro. */
export type Surface = 'pieno' | 'vetro'


const Ctx = createContext<DemoCtx | null>(null)

const read = (k: string) => {
  try {
    return sessionStorage.getItem(k)
  } catch {
    return null
  }
}
const write = (k: string, v: string | null) => {
  try {
    if (v === null) sessionStorage.removeItem(k)
    else sessionStorage.setItem(k, v)
  } catch {
    /* ignora */
  }
}

export function DemoProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient()
  const [personaId, setP] = useState<ID | null>(() => read('ora-persona'))
  const [slow, setS] = useState(false)
  const [shortcuts, setSc] = useState(() => read('ora-shortcuts') !== 'off')
  const [surface, setSf] = useState<Surface>(() => (read('ora-surface') === 'pieno' ? 'pieno' : 'vetro'))
  useEffect(() => {
    document.documentElement.dataset.surface = surface
  }, [surface])

  const setPersona = useCallback((id: ID | null) => {
    write('ora-persona', id)
    setP(id)
  }, [])
  const setSlow = useCallback((v: boolean) => {
    demoNet.slow = v
    setS(v)
  }, [])
  const failNext = useCallback(() => {
    demoNet.failNext = true
  }, [])
  const reset = useCallback(() => {
    resetDemo()
    qc.invalidateQueries()
  }, [qc])
  const setShortcuts = useCallback((v: boolean) => {
    write('ora-shortcuts', v ? 'on' : 'off')
    setSc(v)
  }, [])

  const setSurface = useCallback((v: Surface) => {
    write('ora-surface', v)
    setSf(v)
  }, [])

  const value = useMemo(
    () => ({ personaId, setPersona, slow, setSlow, failNext, reset, shortcuts, setShortcuts, surface, setSurface }),
    [personaId, setPersona, slow, setSlow, failNext, reset, shortcuts, setShortcuts, surface, setSurface],
  )
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useDemo() {
  const c = useContext(Ctx)
  if (!c) throw new Error('DemoProvider mancante')
  return c
}
