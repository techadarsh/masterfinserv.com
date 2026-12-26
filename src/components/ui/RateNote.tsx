import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'
import { formatDate } from '@/lib/format'

/** Must stand next to every interest rate. The wording is fixed on purpose. */
export function RateNote({
  asOf,
  className,
  children,
}: {
  asOf?: string | null
  className?: string
  /** A further sentence in the same paragraph. */
  children?: ReactNode
}) {
  const date = formatDate(asOf)
  return (
    <p className={cn('text-small text-muted', className)}>
      Indicative{date && `, as of ${date}`}. The lender decides the final rate and charges. {children}
    </p>
  )
}

/** The oldest date in a list, so one note under a table is true for every row. */
export const oldestDate = (dates: (string | null | undefined)[]): string | null =>
  dates.filter((d): d is string => !!d).sort()[0] ?? null
