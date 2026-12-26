'use client'

import { useState } from 'react'
import { RangeField } from '@/components/ui/RangeField'
import {
  applyHref, clamp, eligibilityResult, PROPERTY_LOAN,
  type EligibilityRanges, type EligibilityValues, type LoanPreset,
} from '@/lib/calculators/inputs'
import { formatINR, formatLakhCrore, formatMonths, formatPercent } from '@/lib/format'
import { CalculatorFrame, Footnote, Headline, Lines, LoanSelect } from '../_components/parts'

const rupees = (n: number) => formatINR(Math.round(n))

export function EligibilityCalculator({
  ranges,
  loans,
  initial,
  disclaimer,
  asOf,
}: {
  ranges: EligibilityRanges
  loans: LoanPreset[]
  initial: EligibilityValues
  disclaimer: string
  asOf: string | null
}) {
  const [v, setV] = useState(initial)
  const set = (patch: Partial<EligibilityValues>) => setV((old) => ({ ...old, ...patch }))
  const loan = loans.find((l) => l.slug === v.loan)
  const r = eligibilityResult(v, ranges, loan)
  const self = v.type === 'self'
  const figure = formatLakhCrore(r.amount)

  const why =
    r.amount > 0
      ? null
      : r.months === 0
        ? `A loan has to end by age ${r.maxAge} in this estimate, so no repayment time is left at age ${v.age}.`
        : `Your current EMIs already use the ${formatPercent(v.foir)} of income allowed here, so there is no room for a new EMI. Closing or reducing a loan can change this.`

  const steps: [string, string][] = [
    [self ? 'Your average monthly profit' : 'Your monthly take-home pay', rupees(v.income)],
    [`${formatPercent(v.foir)} of it may go to all EMIs`, rupees(r.allEmis)],
    ['Less the EMIs you already pay', rupees(v.existingEmi)],
    ['Room for a new EMI', rupees(r.maxEmi)],
    ['Time to repay used', formatMonths(r.months) || 'None'],
    [`Loan that EMI can repay at ${formatPercent(v.rate)}`, formatLakhCrore(Math.floor(r.byIncome / 1000) * 1000)],
    ...(r.secured ? ([[`${formatPercent(v.ltv)} of the property value`, formatLakhCrore(r.byProperty)]] as [string, string][]) : []),
    ...(loan?.amountMax ? ([[`Usual upper limit, ${loan.name}`, formatLakhCrore(loan.amountMax)]] as [string, string][]) : []),
  ]

  const notes = [
    r.shortenedByAge && `Time to repay is cut to ${formatMonths(r.months) || 'nothing'}, because this estimate ends the loan by age ${r.maxAge}.`,
    r.shortenedByProduct && loan?.maxMonths && `${loan.name} usually runs for ${formatMonths(loan.maxMonths)} at most.`,
    r.amount > 0 && r.limitedBy === 'property' && 'The property value sets the limit here, not your income.',
    r.amount > 0 && r.limitedBy === 'product' && 'The usual upper limit for this loan type sets the figure here.',
    r.belowMinimum && loan?.amountMin && `This is below the usual smallest ${loan.name} of ${formatLakhCrore(loan.amountMin)}.`,
    loan?.slug === 'business-loan' && 'Business lenders may look at turnover and banking instead of profit, so treat this as very rough.',
  ].filter((n): n is string => !!n)

  return (
    <>
      <CalculatorFrame
        label="You may be able to borrow"
        figure={figure}
        announce={why ?? `Rough loan amount ${figure}, with an EMI of ${rupees(r.emi)} a month.`}
        inputs={
          <>
            <fieldset>
              <legend className="mb-1.5 font-semibold text-deep">How do you earn?</legend>
              <div className="grid gap-2 sm:grid-cols-2">
                {(
                  [
                    ['salaried', 'Salaried'],
                    ['self', 'Self-employed or business'],
                  ] as const
                ).map(([value, label]) => (
                  <label key={value} className="flex min-h-13 cursor-pointer items-center gap-3 rounded-field border border-line px-3.5 has-checked:border-ink has-checked:bg-wash">
                    <input type="radio" name="type" value={value} checked={v.type === value} onChange={() => set({ type: value })} className="size-5 accent-ink" />
                    {label}
                  </label>
                ))}
              </div>
            </fieldset>
            <LoanSelect
              loans={loans}
              value={v.loan}
              onChange={(l) =>
                set(l ? { loan: l.slug, rate: clamp(l.rate, ranges.rate), months: clamp(l.months, ranges.months) } : { loan: '' })
              }
            />
            <RangeField
              label={self ? 'Average monthly profit' : 'Monthly take-home pay'}
              help={self ? 'Yearly net profit in your income tax return, divided by 12.' : 'What reaches your bank account each month.'}
              name="income"
              format="amount"
              {...ranges.income}
              value={v.income}
              onChange={(income) => set({ income })}
            />
            <RangeField label="EMIs you pay now, a month" help="Add 5% of any unpaid credit card balance." name="emis" format="amount" {...ranges.existingEmi} value={v.existingEmi} onChange={(existingEmi) => set({ existingEmi })} />
            <RangeField label="Your age" name="age" {...ranges.age} value={v.age} onChange={(age) => set({ age: Math.round(age) })} />
            <RangeField label="Time to repay" name="months" format="months" {...ranges.months} value={v.months} onChange={(months) => set({ months: Math.round(months) })} />
            <RangeField label="Interest rate a year" name="rate" format="percent" {...ranges.rate} value={v.rate} onChange={(rate) => set({ rate })} />
            <RangeField label="Share of income allowed for EMIs" help="Lenders set their own limit, often near half." name="foir" format="percent" {...ranges.foirPercent} value={v.foir} onChange={(foir) => set({ foir })} />
            {v.loan === PROPERTY_LOAN && (
              <>
                <RangeField label="Property value" help="What the property would sell for today." name="property" format="amount" {...ranges.propertyValue} value={v.property} onChange={(property) => set({ property })} />
                <RangeField label="Share of property value lent" name="ltv" format="percent" {...ranges.ltvPercent} value={v.ltv} onChange={(ltv) => set({ ltv })} />
              </>
            )}
          </>
        }
        result={
          <>
            <Headline label="You may be able to borrow about" figure={figure} />
            {why ? (
              <p className="mt-3 font-semibold text-deep">{why}</p>
            ) : (
              <p className="figures mt-2.5">
                EMI about <strong className="text-deep">{rupees(r.emi)}</strong> a month for {formatMonths(r.months)}
              </p>
            )}
            {notes.map((n) => (
              <p key={n} className="mt-3 border-l-4 border-ink pl-3 text-small">
                {n}
              </p>
            ))}
            <Footnote disclaimer={disclaimer} asOf={loan?.asOf ?? asOf} href={applyHref(v.loan, r.amount, r.months)} />
          </>
        }
      />
      <section className="mt-14 max-w-[46rem]" aria-labelledby="how">
        <h2 id="how" className="display text-heading">
          How we reached this
        </h2>
        <Lines rows={steps} />
        <p className="mt-3 text-small text-muted">
          The result is the {r.secured || loan?.amountMax ? 'smallest of the loan figures in the last lines' : 'figure in the last line'}, rounded down to the thousand.
        </p>
      </section>
    </>
  )
}
