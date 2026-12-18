import { useDemo } from '../state/demo'
import { Dialog } from '../ui/Dialog'

const ROWS = [
  ['/', 'Cerca'],
  ['n', 'Nuovo contenuto'],
  ['g poi o', 'Vai a Oggi'],
  ['g poi m', 'Vai a Messaggi'],
  ['g poi a', 'Vai ad Agenda'],
  ['g poi s', 'Vai a Spazi'],
  ['?', 'Mostra questo elenco'],
]

export function ShortcutsDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { shortcuts, setShortcuts } = useDemo()
  return (
    <Dialog open={open} onClose={onClose} title="Scorciatoie da tastiera">
      <ShortcutsTable />
      <label className="mt-4 flex min-h-11 items-center gap-3">
        <input type="checkbox" className="size-5 accent-ink" checked={shortcuts} onChange={(e) => setShortcuts(e.target.checked)} />
        Scorciatoie a un tasto attive
      </label>
    </Dialog>
  )
}

export function ShortcutsTable() {
  return (
    <table className="w-full text-left text-sm">
      <caption className="sr-only">Scorciatoie disponibili</caption>
      <thead>
        <tr className="border-b border-line">
          <th scope="col" className="py-2">Tasti</th>
          <th scope="col" className="py-2">Azione</th>
        </tr>
      </thead>
      <tbody>
        {ROWS.map(([k, v]) => (
          <tr key={k} className="border-b border-line/70">
            <td className="py-2">
              <kbd className="rounded border border-field bg-paper px-1.5 py-0.5 font-sans">{k}</kbd>
            </td>
            <td className="py-2">{v}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}
