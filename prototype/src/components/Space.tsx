import { House, Landmark, Rocket, Users, type LucideIcon } from 'lucide-react';
import { levelOf, LEVELS, PRIORITY_HELP, PRIORITY_LABEL, SPACE_LABEL, spaceKind, spaceName, type Priority, type SpaceKind } from '../data/selectors';
import { Icon } from './Icon';

/**
 * Identità visiva degli spazi: FORMA + ICONA + ETICHETTA (mai solo colore).
 *  - territoriali (nazionale → comunale): quadrato carbone, icona istituzione, livello a tacche
 *  - circolo: cerchio giallo, icona casa (la sede locale)
 *  - gruppo: esagono blu, icona persone (tematico, stabile)
 *  - progetto: forma a etichetta viola, icona razzo (trasversale, a termine)
 */
const ICON: Record<SpaceKind, LucideIcon> = {
  nazionale: Landmark, regionale: Landmark, provinciale: Landmark, comunale: Landmark,
  circolo: House, gruppo: Users, progetto: Rocket,
};
const family = (k: SpaceKind) => (k === 'circolo' || k === 'gruppo' || k === 'progetto' ? k : 'territorio');

export function SpaceMark({ id, size = 'md' }: { id: string; size?: 'sm' | 'md' | 'lg' }) {
  const k = spaceKind(id);
  const C = ICON[k];
  const px = size === 'sm' ? 14 : size === 'lg' ? 24 : 18;
  return (
    <span className={`smark smark-${family(k)} smark-${size}`} aria-hidden="true">
      <C size={px} strokeWidth={2} />
    </span>
  );
}

/** Tacche di livello: 5 per la scala territoriale, piene fino al livello dello spazio. */
export function LevelPips({ id }: { id: string }) {
  const lvl = levelOf(id);
  if (!lvl) return <span className="pips pips-cross">Trasversale</span>;
  return (
    <span className="pips" title={`Livello ${lvl} di 5`}>
      <span className="pips-dots" aria-hidden="true">
        {LEVELS.map((_, i) => <i key={i} className={i < lvl ? 'on' : ''} />)}
      </span>
      <span className="sr-only">Livello {lvl} di 5</span>
    </span>
  );
}

export function SpaceTypeLabel({ id }: { id: string }) {
  const k = spaceKind(id);
  return <span className={`stype stype-${family(k)}`}>{SPACE_LABEL[k]}</span>;
}

/** Riferimento compatto a uno spazio, da usare ovunque compaia un contesto. */
export function SpaceChip({ id, withType = false }: { id: string; withType?: boolean }) {
  return (
    <span className="schip">
      <SpaceMark id={id} size="sm" />
      <span className="schip-name">{spaceName(id)}</span>
      {withType && <span className="schip-type">· {SPACE_LABEL[spaceKind(id)]}</span>}
    </span>
  );
}

const PICON: Record<Priority, string> = { urgente: 'alert', da_fare: 'action', da_leggere: 'eye' };
export function PriorityBadge({ p, help = false }: { p: Priority; help?: boolean }) {
  return (
    <span className={`prio-badge prio-${p}`} title={PRIORITY_HELP[p]}>
      <Icon name={PICON[p]} size={12} />
      {PRIORITY_LABEL[p]}
      {help && <span className="sr-only">: {PRIORITY_HELP[p]}</span>}
    </span>
  );
}
