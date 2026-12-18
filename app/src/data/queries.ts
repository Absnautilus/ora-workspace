import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { fetchWorkspace, mutate, type Action, type Snapshot } from './api'
import { useDemo } from '../state/demo'

export function useWorkspace() {
  const { personaId } = useDemo()
  return useQuery({
    queryKey: ['workspace', personaId],
    queryFn: () => fetchWorkspace(personaId!),
    enabled: !!personaId,
  })
}

/** Variante per i componenti che stanno sotto <WorkspaceGate>: i dati ci sono. */
export function useWs(): Snapshot {
  const q = useWorkspace()
  if (!q.data) throw new Error('useWs usato fuori da WorkspaceGate')
  return q.data
}

export function useAct() {
  const { personaId } = useDemo()
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (a: Action) => mutate(personaId!, a),
    onSettled: () => qc.invalidateQueries({ queryKey: ['workspace'] }),
  })
}
