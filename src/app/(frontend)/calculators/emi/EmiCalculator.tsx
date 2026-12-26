'use client'

import { useState } from 'react'
import { RangeField } from '@/components/ui/RangeField'
import { amortisation, amortisationByYear, loanSummary } from '@/lib/calculators'
import { applyHref, clamp, type EmiRanges, type EmiValues, type LoanPreset } from '@/lib/calculators/inputs'
import { formatINR, formatLakhCrore, formatMonths, formatPercent, startingRateNote } from '@/lib/format'
import { CalculatorFrame, Footnote, Headline, Lines, LoanSelect, useShareUrl } from '../_components/parts'
import { Schedule } from './Schedule'

const rupees = (n: number) => formatINR(Math.round(n))

export function EmiCalculator({
  ranges,
  loans,
  initial,
  disclaimer,
  asOf,
}: {
  ranges: EmiRanges
  loans: LoanPreset[]
  initial: EmiValues
  disclaimer: string
  asOf: string | null
}) {
  const [v, setV] = useState(initial)
  const [changed, setChanged] = useState(false)
  const set = (patch: Partial<EmiValues>) => {
    setChanged(true)
    setV((old) => ({ ...old, ...patch }))
  }
  useShareUrl(v, changed)

  const loan = loans.find((l) => l.slug === v.loan)
  // With no loan type chosen the figures are those of a personal loan, so say whose starting rate it is.
  const starting = startingRateNote(v.rate, loan ?? loans.find((l) => l.slug === 'personal-loan'))
  const sum = loanSummary(v.amount, v.rate, v.months)
  const rows = amortisation(v.amount, v.rate, v.months)
  const share = sum.totalPayment ? (v.amount / sum.totalPayment) * 100 : 100
  const split = [
    { label: 'Principal', value: v.amount, share: Math.round(share), colour: 'bg-ink' },
    { label: 'Interest', value: sum.totalInterest, share: 100 - Math.round(share), colour: 'bg-[#6b93e6]' },
  ]

  return (
    <>
      <CalculatorFrame
        label="EMI a month"
        figure={rupees(sum.emi)}
        announce={`EMI ${rupees(sum.emi)} a month. Total interest ${rupees(sum.totalInterest)}. Total payment ${rupees(sum.totalPayment)}.`}
        inputs={
          <>
            <LoanSelect
              loans={loans}
              value={v.loan}
              onChange={(l) =>
                set(
                  l
                    ? {
                        loan: l.slug,
                        amount: clamp(l.amount, ranges.amount),
                        rate: clamp(l.rate, ranges.rate),
                        months: clamp(l.months, ranges.months),
                      }
                    : { loan: '' },
                )
              }
            />
            <RangeField label="Loan amount" name="amount" format="amount" {...ranges.amount} value={v.amount} onChange={(amount) => set({ amount })} />
            <RangeField label="Interest rate a year" name="rate" format="percent" {...ranges.rate} value={v.rate} onChange={(rate) => set({ rate })} />
            <RangeField label="Time to repay" name="months" format="months" {...ranges.months} value={v.months} onChange={(months) => set({ months: Math.round(months) })} />
          </>
        }
        result={
          <>
            <Headline label="Estimated EMI" figure={rupees(sum.emi)} after="a month" />
            <p className="figures mt-2.5 text-small">
              {formatLakhCrore(v.amount)} over {formatMonths(v.months)}, assuming {formatPercent(v.rate)} a year
            </p>
            {starting && <p className="mt-1 text-small">{starting}</p>}
            <Lines
              rows={[
                ['Total interest', rupees(sum.totalInterest)],
                ['Total payment', rupees(sum.totalPayment)],
              ]}
            />
            <div className="mt-5">
              <div className="flex h-4 gap-0.5" aria-hidden="true">
                {split.map((s) => (s.value > 0 ? <span key={s.label} className={s.colour} style={{ flexGrow: s.value, flexBasis: 0 }} /> : null))}
              </div>
              <ul className="mt-2 flex flex-wrap justify-between gap-x-4 gap-y-1 text-small">
                {split.map((s) => (
                  <li key={s.label} className="flex items-center gap-2">
                    <span className={`size-3 ${s.colour}`} aria-hidden="true" />
                    {s.label} <span className="figures font-semibold text-deep">{s.share}%</span>
                  </li>
                ))}
              </ul>
            </div>
            <Footnote disclaimer={disclaimer} asOf={loan?.asOf ?? asOf} href={applyHref(v.loan, v.amount, v.months)} />
          </>
        }
      />
      <Schedule years={amortisationByYear(rows)} months={rows} />
    </>
  )
}
