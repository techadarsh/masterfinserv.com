import type { Metadata } from 'next'
import { balanceTransfer } from '@/lib/calculators'
import { TRANSFER_EXAMPLE as ex, transferValues, type Query, type TransferRanges } from '@/lib/calculators/inputs'
import { formatINR, formatPercent } from '@/lib/format'
import { buildMetadata } from '@/lib/seo'
import { CalculatorPage, Formula, loadCalculator } from '../_components/page'
import { TransferCalculator } from './TransferCalculator'

export const generateMetadata = (): Promise<Metadata> =>
  buildMetadata({
    path: '/calculators/balance-transfer',
    title: 'Loan balance transfer calculator',
    description: 'See what a balance transfer really saves after closing charges, processing fee and GST, and when you break even.',
  })

const rupees = (n: number) => formatINR(Math.round(n))

export default async function BalanceTransferPage({ searchParams }: { searchParams: Promise<Query> }) {
  const { settings, asOf } = await loadCalculator('balanceTransfer')
  const ranges = settings as TransferRanges
  const initial = transferValues(ranges, await searchParams)
  const sum = balanceTransfer(ex)
  return (
    <CalculatorPage
      asOf={asOf}
      path="/calculators/balance-transfer"
      title="Balance transfer calculator"
      intro="A lower rate is only half the story. See what is left of the saving after the charges of moving."
      explainHeading="When a transfer pays off"
      explain={
        <>
          <p>
            In a balance transfer a new lender pays off what you still owe, and you repay the new lender instead,
            usually at a lower rate. Moving costs money: the old lender may charge for closing early, the new one
            charges a processing fee, and both attract GST.
          </p>
          <Formula>Saving = old EMIs still to pay − new EMIs − charges</Formula>
          <Formula>Break-even month = charges ÷ monthly EMI saving</Formula>
          <h3>A worked example</h3>
          <p>
            You borrowed {rupees(ex.amount)} at {formatPercent(ex.currentRate)} for {ex.months} months and have paid{' '}
            {ex.emisPaid} EMIs of {rupees(sum.currentEmi)}. You still owe {rupees(sum.outstanding)}. A new lender offers{' '}
            {formatPercent(ex.newRate)} for the remaining {sum.newMonths} months, so the EMI becomes{' '}
            {rupees(sum.newEmi)}.
          </p>
          <p>
            A {formatPercent(ex.foreclosurePercent)} closing charge and a {formatPercent(ex.processingFeePercent)}{' '}
            processing fee, with {formatPercent(ex.gstPercent)} GST, cost {rupees(sum.cost)}. After that you save{' '}
            <strong>{rupees(sum.netSaving)}</strong>, and break even only in month{' '}
            {Math.ceil(sum.breakEvenMonths!)} of {sum.newMonths}. The rate fell a lot, yet the real gain is modest.
          </p>
          <h3>Before you move</h3>
          <ul>
            <li>Transfers tend to help more early in a loan, when most of each EMI is still interest.</li>
            <li>A longer time to repay makes the EMI look small and can raise the total cost.</li>
            <li>Ask your current lender for a lower rate first. It may cost less than moving.</li>
            <li>Get the foreclosure statement and the new Key Facts Statement, and compare the real figures.</li>
          </ul>
          <p>
            If you take extra money on top of the old balance, that is new borrowing with its own interest. Work it out
            separately, so it does not hide whether the transfer itself is worthwhile. Check too that the closing statement is recent, since interest keeps adding up until the old loan is actually paid off.
          </p>
        </>
      }
      faqs={[
        { q: 'Is there a charge for closing my loan early?', a: 'Not always. Since 1 January 2026, lenders may not charge this on floating-rate loans to individuals for non-business use that were sanctioned or renewed from that date. Fixed-rate and older loans may carry a charge, so check your agreement.' },
        { q: 'When is a transfer usually not worth it?', a: 'When only a few EMIs are left, when the rate difference is small, or when charges are high. The calculator says so when the sum comes out that way.' },
        { q: 'Does a transfer need fresh approval?', a: 'Yes. The new lender checks your income, credit report and repayment record like any new application, and may refuse or offer a different rate.' },
        { q: 'What happens to my property papers?', a: 'For a secured loan the old lender releases the documents after closure, and they go to the new lender. Ask both about the time this takes and keep a list of every paper.' },
      ]}
    >
      <TransferCalculator ranges={ranges} initial={initial} disclaimer={settings!.disclaimer} asOf={asOf} />
    </CalculatorPage>
  )
}
