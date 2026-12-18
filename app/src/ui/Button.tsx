import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { Link, type LinkProps } from 'react-router'
import { Icon, type IconName } from './Icon'

type Variant = 'primary' | 'secondary' | 'quiet' | 'danger'
const base =
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-[10px] px-4 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-55 select-none'
const variants: Record<Variant, string> = {
  // Il giallo è riservato all'azione principale della schermata: uno solo per vista.
  primary: 'bg-signal text-ink hover:bg-[#f5cf45] border border-ink/10',
  secondary: 'bg-surface text-ink border border-field hover:bg-paper',
  quiet: 'text-ink hover:bg-ink/[0.06]',
  danger: 'bg-danger text-white hover:bg-[#8a1f16]',
}

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant
  icon?: IconName
  busy?: boolean
  children?: ReactNode
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'secondary', icon, busy, children, className = '', disabled, ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      className={`${base} ${variants[variant]} ${className}`}
      disabled={disabled || busy}
      aria-busy={busy || undefined}
      {...rest}
    >
      {icon && <Icon name={icon} size={18} />}
      {children}
      {busy && <span className="sr-only"> (in corso)</span>}
    </button>
  )
})

export function ButtonLink({ variant = 'secondary', icon, className = '', children, ...rest }: LinkProps & { variant?: Variant; icon?: IconName }) {
  return (
    <Link className={`${base} ${variants[variant]} ${className}`} {...rest}>
      {icon && <Icon name={icon} size={18} />}
      {children}
    </Link>
  )
}

/** Pulsante con sola icona: l'etichetta testuale è obbligatoria. */
export function IconButton({ icon, label, className = '', ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { icon: IconName; label: string }) {
  return (
    <button aria-label={label} title={label} className={`inline-grid size-11 place-items-center rounded-[10px] hover:bg-ink/[0.06] ${className}`} {...rest}>
      <Icon name={icon} />
    </button>
  )
}
