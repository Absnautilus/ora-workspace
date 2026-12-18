import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { Link, type LinkProps } from 'react-router'
import { Icon, type IconName } from './Icon'

type Variant = 'primary' | 'secondary' | 'quiet' | 'danger'
const base =
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-[10px] px-4 text-sm font-semibold press disabled:cursor-not-allowed disabled:opacity-55 select-none'
const variants: Record<Variant, string> = {
  // Il giallo è riservato all'azione principale della schermata: uno solo per vista.
  primary: 'bg-signal text-ink border border-ink/10 shadow-[0_1px_0_rgb(36_38_32/0.12)] hover:bg-[#f5cf45] hover:-translate-y-px hover:shadow-[0_8px_18px_-8px_rgb(122_96_0/0.55)]',
  secondary: 'bg-surface text-ink border border-field hover:border-ink hover:bg-paper',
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
    <button aria-label={label} title={label} className={`inline-grid size-11 place-items-center rounded-[10px] press hover:bg-ink/[0.07] ${className}`} {...rest}>
      <Icon name={icon} />
    </button>
  )
}
