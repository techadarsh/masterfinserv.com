import type { Metadata } from 'next'
import { emiExample, EMI_EXAMPLE as ex, emiValues, type EmiRanges, type Query } from '@/lib/calculators/inputs'
import { formatINR, formatPercent, startingRateNote } from '@/lib/format'
import { buildMetadata } from '@/lib/seo'
import { CalculatorPage, Formula, loadCalculator } from '../_components/page'
import { EmiCalculator } from './EmiCalculator'

export const generateMetadata = (): Promise<Metadata> =>
  buildMetadata({
    path: '/calculators/emi',
    title: 'Loan EMI calculator',
    description: 'Work out the monthly EMI, total interest and year by year repayment schedule of a personal, business or property loan.',
  })

const rupees = (n: number) => formatINR(Math.round(n))

export default async function EmiPage({ searchParams }: { searchParams: Promise<Query> }) {
  const { settings, loans, asOf } = await loadCalculator('emi')
  const ranges = settings as EmiRanges
  const initial = emiValues(ranges, loans, await searchParams)
  const sum = emiExample()
  const firstInterest = (ex.amount * ex.rate) / 1200
  return (
    <CalculatorPage
      asOf={asOf}
      path="/calculators/emi"
      title="EMI calculator"
      intro="See the monthly instalment, what the loan costs in interest and how the balance falls each year."
      explainHeading="How your EMI is worked out"
      explain={
        <>
          <p>
            An EMI, or equated monthly instalment, is the fixed sum you pay every month until the loan is closed. Banks
            and NBFCs mostly use the reducing balance method: interest each month is charged only on what you still owe.
          </p>
          <Formula>EMI = P × r × (1 + r)ⁿ ÷ ((1 + r)ⁿ − 1)</Formula>
          <p>
            P is the loan amount, r is the monthly rate (the yearly rate divided by 12 and then by 100) and n is the
            number of monthly instalments.
          </p>
          <h3>A worked example</h3>
          <p>
            Borrow {rupees(ex.amount)} at {formatPercent(ex.rate)} a year for {ex.months} months.{' '}
            {startingRateNote(ex.rate, loans.find((l) => l.slug === 'personal-loan'))} The monthly rate is{' '}
            {ex.rate} ÷ 1200 = {(ex.rate / 1200).toFixed(6)}. The formula gives an EMI of <strong>{rupees(sum.emi)}</strong>. Over{' '}
            {ex.months} months you pay {rupees(sum.totalPayment)}, of which {rupees(sum.totalInterest)} is interest.
          </p>
          <p>
            In the first month, interest is {rupees(firstInterest)} and only {rupees(sum.emi - firstInterest)} goes
            towards the loan itself. Each month the balance is smaller, so the interest part shrinks and the principal
            part grows. The schedule above shows this year by year.
          </p>
          <h3>What changes the figure</h3>
          <ul>
            <li>A longer time lowers the EMI but usually adds a lot to the total interest.</li>
            <li>A lower rate reduces both. The rate you get depends on income, credit history and the lender.</li>
            <li>With a floating rate, the lender may change the EMI or the time when the rate moves.</li>
          </ul>
          <p>
            Processing fees, insurance and taxes are not part of the EMI. Ask for the Key Facts Statement, which shows
            the annual percentage rate with charges included, before you sign. A comfortable EMI is one you can still
            pay in a slow month. Try a few amounts and periods above before you decide how much to borrow.
          </p>
        </>
      }
      faqs={[
        { q: 'Why is my lender’s EMI a little different?', a: 'Lenders round the figure, count the days before the first instalment differently and may add insurance to the loan. Your sanction letter and repayment schedule are what count.' },
        { q: 'Is a flat rate the same as a reducing rate?', a: 'No. A flat rate charges interest on the full amount for the whole time, so it costs much more than the same figure on a reducing balance. This calculator uses the reducing balance. Ask which one a quoted rate is.' },
        { q: 'Can I lower my EMI after taking the loan?', a: 'Sometimes: by paying part of the loan early, by asking for a longer time, or by moving the loan to another lender. Each can have charges, and a longer time raises the total interest.' },
        { q: 'Does using this calculator affect my credit score?', a: 'No. It is plain arithmetic on your device. No credit report is pulled and no phone number is asked for.' },
      ]}
    >
      <EmiCalculator ranges={ranges} loans={loans} initial={initial} disclaimer={settings!.disclaimer} asOf={asOf} />
    </CalculatorPage>
  )
}
