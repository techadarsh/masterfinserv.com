'use client'

import { Fragment, useState } from 'react'
import type { amortisationByYear, AmortisationRow } from '@/lib/calculators'
import { cn } from '@/lib/cn'

const figure = (n: number) => Math.round(n).toLocaleString('en-IN')
const cell = 'figures py-3 pl-2 text-right sm:pl-5'

/** Year totals; each year opens into its months. The last year may be shorter than twelve. */
export function Schedule({ years, months }: { years: ReturnType<typeof amortisationByYear>; months: AmortisationRow[] }) {
  const [open, setOpen] = useState<number[]>([])
  if (!years.length) return null
  return (
    <section className="mt-14" aria-labelledby="schedule">
      <h2 id="schedule" className="display text-heading">
        Repayment schedule
      </h2>
      <p className="mt-2 text-muted">
        Amounts in rupees. Each year runs from your first EMI, not from January.
        <span className="needs-js"> Open a year to see its months.</span>
      </p>
      <table className="mt-5 w-full border-collapse text-small sm:text-body">
        <caption className="sr-only">Principal, interest and balance for each year of the loan, in rupees</caption>
        <thead>
          <tr>
            {['Year', 'Principal', 'Interest', 'Balance'].map((h, i) => (
              <th key={h} scope="col" className={cn('border-b-2 border-deep py-2.5 text-small font-semibold text-muted', i ? 'pl-2 text-right sm:pl-5' : 'text-left')}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {years.map((y) => {
            const isOpen = open.includes(y.year)
            return (
              <Fragment key={y.year}>
                <tr className="border-b border-rule">
                  <th scope="row" className="text-left font-semibold text-deep">
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      onClick={() => setOpen(isOpen ? open.filter((n) => n !== y.year) : [...open, y.year])}
                      className="needs-js tap gap-2 pr-2 text-ink"
                    >
                      <svg viewBox="0 0 16 16" className="size-3.5 shrink-0" aria-hidden="true">
                        <path d={isOpen ? 'M1 8h14' : 'M8 1v14M1 8h14'} stroke="currentColor" strokeWidth="2" />
                      </svg>
                      <span className="whitespace-nowrap">Year {y.year}</span>
                    </button>
                    <noscript>Year {y.year}</noscript>
                  </th>
                  <td className={cell}>{figure(y.principal)}</td>
                  <td className={cell}>{figure(y.interest)}</td>
                  <td className={cell}>{figure(y.balance)}</td>
                </tr>
                {isOpen &&
                  months.slice((y.year - 1) * 12, y.year * 12).map((m) => (
                    <tr key={m.month} className="border-b border-rule bg-wash">
                      <th scope="row" className="py-3 pl-2 text-left font-normal whitespace-nowrap">
                        Month {m.month}
                      </th>
                      <td className={cell}>{figure(m.principal)}</td>
                      <td className={cell}>{figure(m.interest)}</td>
                      <td className={cn(cell, 'pr-2')}>{figure(m.balance)}</td>
                    </tr>
                  ))}
              </Fragment>
            )
          })}
        </tbody>
      </table>
    </section>
  )
}
