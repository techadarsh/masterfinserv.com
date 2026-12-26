'use client'

import { useState } from 'react'
import { RangeField } from '@/components/ui/RangeField'
import { loanSummary } from '@/lib/calculators'
import { formatINR, formatLakhCrore, formatMonths, formatPercent, startingRateNote } from '@/lib/format'

export type Range = { min: number; max: number; step: number; start: number }

/** The monthly payment for one loan type, starting from the figures set for it in the panel. */
export function EmiEstimate({
  amount,
  rate,
  months,
  loan,
}: {
  amount: Range
  rate: Range
  months: Range
  loan: { name: string; rateMin?: number | null; rateMax?: number | null }
}) {
  const [p, setAmount] = useState(amount.start)
  const [r, setRate] = useState(rate.start)
  const [n, setMonths] = useState(months.start)
  const sum = loanSummary(p, r, n)
  const starting = startingRateNote(r, loan)
  return (
    <div className="grid gap-8 md:grid-cols-[7fr_5fr] md:items-start">
      <div className="grid gap-5">
        <RangeField label="Loan amount" format="amount" {...pick(amount)} value={p} onChange={setAmount} />
        <RangeField label="Interest rate a year" format="percent" {...pick(rate)} value={r} onChange={setRate} />
        <RangeField label="Time to repay" format="months" {...pick(months)} value={n} onChange={setMonths} />
      </div>
      <output aria-live="polite" className="block border-2 border-ink bg-paper px-5 py-4">
        <span className="block text-small text-muted">Estimated EMI</span>
        <span className="display figures mt-1 block text-[2.25rem] leading-none text-ink">
          {formatINR(Math.round(sum.emi))}
        </span>
        <span className="block font-semibold text-deep">a month</span>
        <span className="figures mt-3 block border-t border-rule pt-3 text-small">
          {formatLakhCrore(p)} over {formatMonths(n)}, assuming {formatPercent(r)} a year. Total interest{' '}
          {formatINR(Math.round(sum.totalInterest))}.
        </span>
        {starting && <span className="mt-2 block text-small">{starting}</span>}
      </output>
    </div>
  )
}

const pick = ({ min, max, step }: Range) => ({ min, max, step })
