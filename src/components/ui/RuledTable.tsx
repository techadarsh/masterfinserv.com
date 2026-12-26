import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'

/**
 * Lines like a passbook, no boxes. The first cell of each row is its name.
 * `stack` turns each row into a small list on phones; without it a wide table scrolls sideways.
 */
export function RuledTable({
  caption,
  showCaption = false,
  head,
  rows,
  numeric = [],
  stack = false,
  className,
}: {
  caption: string
  showCaption?: boolean
  head?: string[]
  rows: ReactNode[][]
  /** Columns with figures, counted from 0: right aligned, digits of equal width. */
  numeric?: number[]
  stack?: boolean
  className?: string
}) {
  const figures = (i: number) => numeric.includes(i) && cn('figures', stack ? 'sm:text-right' : 'text-right')
  return (
    <div
      className={cn(!stack && 'overflow-x-auto', className)}
      {...(stack ? {} : { tabIndex: 0, role: 'region', 'aria-label': caption })}
    >
      <table role="table" className={cn('w-full border-collapse text-left', stack && 'max-sm:block')}>
        <caption className={showCaption ? 'pb-3 text-left font-semibold text-deep' : 'sr-only'}>{caption}</caption>
        {head && (
          <thead role="rowgroup" className={cn(stack && 'max-sm:sr-only')}>
            <tr role="row">
              {head.map((h, i) => (
                <th
                  key={h}
                  role="columnheader"
                  scope="col"
                  className={cn('border-b-2 border-deep py-2.5 pr-5 align-bottom text-small font-semibold text-muted last:pr-0', figures(i))}
                >
                  {h}
                </th>
              ))}
            </tr>
          </thead>
        )}
        <tbody role="rowgroup" className={cn(stack && 'max-sm:block max-sm:border-t-2 max-sm:border-deep')}>
          {rows.map((row, r) => (
            <tr key={r} role="row" className={cn('border-b border-rule', stack && 'max-sm:block max-sm:py-3.5')}>
              {row.map((cell, i) => {
                const Cell = i ? 'td' : 'th'
                return (
                  <Cell
                    key={i}
                    role={i ? 'cell' : 'rowheader'}
                    {...(i ? {} : { scope: 'row' as const })}
                    className={cn(
                      'py-3.5 pr-5 align-baseline last:pr-0',
                      i === 0 && 'font-semibold text-deep',
                      stack && 'max-sm:flex max-sm:justify-between max-sm:gap-6 max-sm:py-1 max-sm:pr-0',
                      figures(i),
                    )}
                  >
                    {stack && i > 0 && head?.[i] && (
                      <span className="text-small text-muted sm:hidden" aria-hidden="true">
                        {head[i]}
                      </span>
                    )}
                    {/* With no column names there is nothing on the left to set the value against, so it stays left. */}
                    {stack && i > 0 && head?.[i] ? <span className="max-sm:text-right">{cell}</span> : cell}
                  </Cell>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
