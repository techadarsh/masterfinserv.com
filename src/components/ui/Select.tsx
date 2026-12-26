import type { ComponentProps } from 'react'
import { cn } from '@/lib/cn'

export type Option = { label: string; value: string }

/** Native list. `placeholder` is an empty first choice. */
export function Select({
  options,
  placeholder,
  className,
  ...rest
}: ComponentProps<'select'> & { options: Option[]; placeholder?: string }) {
  return (
    <select className={cn('control', className)} {...rest}>
      {placeholder !== undefined && <option value="">{placeholder}</option>}
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  )
}
