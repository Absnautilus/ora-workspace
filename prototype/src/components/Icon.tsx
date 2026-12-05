import {
  BellDot, Trash2, Eye, FileText, MessagesSquare, FlaskConical, Handshake, HeartHandshake, ShieldCheck, UserRound,
  CalendarDays, Check, ChevronDown, ChevronLeft, ChevronRight, CircleDot, Clock, Info, Inbox, Lock, MapPin, Orbit, Plus,
  RotateCcw, Search, SendHorizontal, Share2, SlidersHorizontal, SquareCheckBig, Star, Sun, TriangleAlert, Users, X, type LucideIcon,
} from 'lucide-react';

/** Icone Lucide, sempre decorative (aria-hidden): il significato è nel testo accanto. */
const ICONS: Record<string, LucideIcon> = {
  oggi: Sun,
  inbox: Inbox,
  agenda: CalendarDays,
  lavoro: SquareCheckBig,
  spazi: Orbit,
  search: Search,
  star: Star,
  share: Share2,
  close: X,
  back: ChevronLeft,
  chevron: ChevronRight,
  chevronDown: ChevronDown,
  alert: TriangleAlert,
  check: Check,
  clock: Clock,
  place: MapPin,
  users: Users,
  plus: Plus,
  lock: Lock,
  dot: CircleDot,
  info: Info,
  settings: SlidersHorizontal,
  undo: RotateCcw,
  send: SendHorizontal,
  trash: Trash2,
  eye: Eye,
  'kind-documento': FileText,
  'kind-discussione': MessagesSquare,
  'kind-attivita': SquareCheckBig,
  'kind-evento': CalendarDays,
  'kind-progetto': Orbit,
  action: BellDot,
  demo: FlaskConical,
  'ruolo-coordinatore': ShieldCheck,
  'ruolo-collaboratore': Handshake,
  'ruolo-volontario': HeartHandshake,
  'ruolo-iscritto': UserRound,
  'ruolo-amministratore': ShieldCheck,
};

export function Icon({ name, size = 20, filled = false }: { name: string; size?: number; filled?: boolean }) {
  const C = ICONS[name] ?? CircleDot;
  return <C aria-hidden="true" focusable="false" size={size} strokeWidth={1.75} fill={filled ? 'currentColor' : 'none'} className="icon" />;
}
