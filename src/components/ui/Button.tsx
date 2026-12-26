import type { ComponentProps } from 'react'
import { cn } from '@/lib/cn'
import { SiteLink } from './SiteLink'

export type ButtonVariant = 'primary' | 'secondary' | 'whatsapp' | 'light'

const base =
  'inline-flex min-h-13 items-center justify-center gap-2.5 rounded-field px-6 py-2.5 text-center text-body font-bold leading-tight transition-[background-color,scale] duration-150 ease-out active:scale-[0.98] disabled:cursor-progress disabled:opacity-70'

const variants: Record<ButtonVariant, string> = {
  primary: 'bg-ink text-white hover:bg-deep',
  secondary: 'bg-paper text-ink ring-2 ring-inset ring-ink hover:bg-wash',
  // Only for buttons that open WhatsApp.
  whatsapp: 'bg-whatsapp text-white hover:bg-whatsapp-dark',
  // On the deep background.
  light: 'bg-paper text-deep hover:bg-wash',
}

type Look = { variant?: ButtonVariant }

export function Button({ variant = 'primary', className, type = 'button', ...rest }: ComponentProps<'button'> & Look) {
  return <button type={type} className={cn(base, variants[variant], className)} {...rest} />
}

export function LinkButton({
  variant = 'primary',
  className,
  ...rest
}: Omit<ComponentProps<'a'>, 'href'> & { href: string } & Look) {
  return <SiteLink className={cn(base, variants[variant], className)} {...rest} />
}
