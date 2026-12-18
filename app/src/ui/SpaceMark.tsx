import type { SpaceKind } from '../data/types'

// Il motivo "nodo" della rete civica, usato con una funzione precisa:
// la FORMA distingue il tipo di spazio (non solo il colore).
// territorio = nodo pieno · gruppo = anello · progetto = anello con punto.
export function SpaceMark({ kind, size = 14, onDark = false }: { kind: SpaceKind; size?: number; onDark?: boolean }) {
  const c = onDark ? '#FFDB59' : '#242620'
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" aria-hidden="true" focusable="false" className="shrink-0">
      {kind === 'territorio' && <circle cx="8" cy="8" r="6" fill={c} />}
      {kind === 'gruppo' && <circle cx="8" cy="8" r="5.2" fill="none" stroke={c} strokeWidth="2.2" />}
      {kind === 'progetto' && (
        <>
          <circle cx="8" cy="8" r="5.2" fill="none" stroke={c} strokeWidth="2.2" />
          <circle cx="8" cy="8" r="1.8" fill={c} />
        </>
      )}
    </svg>
  )
}
