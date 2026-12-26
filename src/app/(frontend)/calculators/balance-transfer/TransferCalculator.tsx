'use client'

import { useState } from 'react'
import { RangeField } from '@/components/ui/RangeField'
import { RuledTable } from '@/components/ui/RuledTable'
import { applyHref, paidMax, transferResult, type TransferRanges, type TransferValues } from '@/lib/calculators/inputs'
import { formatINR, formatMonths, formatPercent } from '@/lib/format'
import { CalculatorFrame, Footnote, Headline, Lines } from '../_components/parts'

const rupees = (n: number) => formatINR(Math.round(n))

export function verdict(v: TransferValues, r: ReturnType<typeof transferResult>) {
  const net = rupees(Math.abs(r.netSaving))
  if (!r.worthIt) {
    const reason =
      r.monthlySaving <= 0
        ? `Your EMI does not fall and you would pay ${net} more in all.`
        : r.longerTenure
          ? `The EMI falls, but paying for longer costs ${net} more in all.`
          : `Charges are larger than the saving: you would be ${net} worse off.`
    return { title: 'Not worth it on these figures', figure: Math.round(r.netSaving) ? `−${net}` : rupees(0), reason }
  }
  const month = Math.ceil(r.breakEvenMonths ?? 0)
  const reason =
    r.monthlySaving <= 0
      ? 'You save in total by repaying sooner, but your EMI goes up.'
      : month > r.newMonths
        ? 'The saving comes from the shorter time to repay, not from the monthly difference.'
        : month <= 1
          ? 'The lower EMI covers the charges from the first month.'
          : `The lower EMI covers the charges by month ${month} of the new loan. Close it before then and you lose money.`
  return { title: 'You could save after charges', figure: net, reason }
}

export function TransferCalculator({
  ranges,
  initial,
  disclaimer,
  asOf,
}: {
  ranges: TransferRanges
  initial: TransferValues
  disclaimer: string
  asOf: string | null
}) {
  const [v, setV] = useState(initial)
  /** A new period nobody has chosen stays equal to the months left. */
  const set = (patch: Partial<TransferValues>) =>
    setV((old) => {
      const next = { ...old, ...patch }
      next.paid = Math.min(next.paid, paidMax(ranges, next.months))
      if (!next.ownMonths && ('months' in patch || 'paid' in patch)) next.newMonths = Math.min(ranges.newMonths.max, next.months - next.paid)
      return next
    })
  const r = transferResult(v, ranges.gstPercent)
  const out = verdict(v, r)
  const saves = r.worthIt ? 'Saving after charges' : 'Result after charges'

  return (
    <>
      <CalculatorFrame
        label={r.worthIt ? 'You could save' : 'Not worth it'}
        figure={out.figure}
        announce={`${out.title}: ${out.figure}. ${out.reason}`}
        inputs={
          <>
            <h2 className="text-title font-bold">Your loan now</h2>
            <RangeField label="Original loan amount" name="amount" format="amount" {...ranges.amount} value={v.amount} onChange={(amount) => set({ amount })} />
            <RangeField label="Current rate a year" name="rate" format="percent" {...ranges.currentRate} value={v.rate} onChange={(rate) => set({ rate })} />
            <RangeField label="Original time to repay" name="months" format="months" {...ranges.months} value={v.months} onChange={(months) => set({ months: Math.round(months) })} />
            <RangeField label="EMIs already paid" name="paid" {...ranges.emisPaid} max={paidMax(ranges, v.months)} value={v.paid} onChange={(paid) => set({ paid: Math.round(paid) })} />
            <h2 className="border-t border-rule pt-6 text-title font-bold">The new loan</h2>
            <RangeField label="New rate a year" name="newRate" format="percent" {...ranges.newRate} value={v.newRate} onChange={(newRate) => set({ newRate })} />
            <RangeField
              label="New time to repay"
              help={`${formatMonths(r.monthsLeft)} are left on your loan now.`}
              name="newMonths"
              format="months"
              {...ranges.newMonths}
              min={Math.min(ranges.newMonths.min, v.newMonths)}
              value={v.newMonths}
              onChange={(newMonths) => set({ newMonths: Math.round(newMonths), ownMonths: true })}
            />
            <h2 className="border-t border-rule pt-6 text-title font-bold">Charges</h2>
            <RangeField label="Closing charge of the old lender" help="Set to 0 if your loan has none." name="closure" format="percent" {...ranges.foreclosurePercent} value={v.closure} onChange={(closure) => set({ closure })} />
            <RangeField label="Processing fee of the new lender" name="fee" format="percent" {...ranges.processingFeePercent} value={v.fee} onChange={(fee) => set({ fee })} />
            <RangeField label="Other costs" help="Stamp duty, legal and valuation charges, with tax." name="other" format="amount" {...ranges.otherCosts} value={v.other} onChange={(other) => set({ other })} />
          </>
        }
        result={
          <>
            <p className="text-title font-bold text-deep">{out.title}</p>
            <div className="mt-3">
              <Headline label={saves} figure={out.figure} />
            </div>
            <p className="mt-3">{out.reason}</p>
            {r.longerTenure && (
              <p className="mt-3 border-l-4 border-ink pl-3 text-small">
                The new time to repay is longer than what is left now. A lower EMI can still mean more interest.
              </p>
            )}
            <Lines
              rows={[
                ['Still owed to the old lender', rupees(r.outstanding)],
                [`Charges, with ${formatPercent(ranges.gstPercent)} GST on fees`, rupees(r.cost)],
                [r.monthlySaving >= 0 ? 'EMI falls by' : 'EMI rises by', rupees(Math.abs(r.monthlySaving))],
              ]}
            />
            <Footnote disclaimer={disclaimer} asOf={asOf} href={applyHref('balance-transfer', r.outstanding, r.newMonths)} />
          </>
        }
      />
      <section className="mt-14" aria-labelledby="compare">
        <h2 id="compare" className="display text-heading">
          Stay or move
        </h2>
        <RuledTable
          className="mt-5"
          stack
          caption="Keeping the loan compared with transferring it"
          head={['', 'Keep your loan', 'Transfer']}
          numeric={[1, 2]}
          rows={[
            ['EMI a month', rupees(r.currentEmi), rupees(r.newEmi)],
            ['EMIs still to pay', String(r.monthsLeft), String(r.newMonths)],
            ['Total of those EMIs', rupees(r.currentEmi * r.monthsLeft), rupees(r.newEmi * r.newMonths)],
            ['Charges to move', rupees(0), rupees(r.cost)],
            ['All you pay from now', rupees(r.currentEmi * r.monthsLeft), rupees(r.newEmi * r.newMonths + r.cost)],
          ]}
        />
      </section>
    </>
  )
}
