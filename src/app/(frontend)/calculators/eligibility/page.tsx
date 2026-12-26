import type { Metadata } from 'next'
import { eligibility } from '@/lib/calculators'
import { ELIGIBILITY_EXAMPLE as ex, eligibilityValues, type EligibilityRanges, type Query } from '@/lib/calculators/inputs'
import { formatINR, formatPercent } from '@/lib/format'
import { buildMetadata } from '@/lib/seo'
import { CalculatorPage, Formula, loadCalculator } from '../_components/page'
import { EligibilityCalculator } from './EligibilityCalculator'

export const generateMetadata = (): Promise<Metadata> =>
  buildMetadata({
    path: '/calculators/eligibility',
    title: 'Loan eligibility calculator (FOIR)',
    description: 'A rough idea of how much loan your income can support after current EMIs, with each step of the sum shown.',
  })

const rupees = (n: number) => formatINR(Math.round(n))

export default async function EligibilityPage({ searchParams }: { searchParams: Promise<Query> }) {
  const { settings, loans, asOf } = await loadCalculator('eligibility')
  const ranges = settings as EligibilityRanges
  const initial = eligibilityValues(ranges, loans, await searchParams)
  const sum = eligibility(ex)
  return (
    <CalculatorPage
      asOf={asOf}
      path="/calculators/eligibility"
      title="Loan eligibility calculator"
      intro="Enter your income and current EMIs to see roughly how much you may be able to borrow, and why."
      explainHeading="How lenders think about your limit"
      explain={
        <>
          <p>
            Before anything else a lender asks one question: after your current EMIs, how much more can you repay each
            month? The usual measure is FOIR, the fixed obligation to income ratio. It is the share of your monthly
            income that goes to EMIs and other fixed repayments, including the new one.
          </p>
          <Formula>Room for new EMI = income × FOIR − current EMIs</Formula>
          <p>That monthly room is then turned back into a loan amount, using the rate and the number of months:</p>
          <Formula>Loan = EMI × ((1 + r)ⁿ − 1) ÷ (r × (1 + r)ⁿ)</Formula>
          <p>Here r is the yearly rate divided by 1200, and n is the number of months.</p>
          <h3>A worked example</h3>
          <p>
            You take home {rupees(ex.income)} a month, already pay {rupees(ex.existingEmi)} in EMIs, and the lender
            allows {formatPercent(ex.foir)}. All EMIs together may be {rupees((ex.income * ex.foir) / 100)}, which
            leaves <strong>{rupees(sum.maxEmi)}</strong> for a new one. At {formatPercent(ex.annualRate)} a year, the starting rate of a personal loan, over{' '}
            {ex.months} months, that repays a loan of about <strong>{rupees(sum.amount)}</strong>. The lender may set a higher rate, which
            would make that smaller.
          </p>
          <h3>What else counts</h3>
          <ul>
            <li>Age: the loan normally has to end by retirement, so less time can mean a smaller loan.</li>
            <li>Credit history: missed payments can lower the amount, raise the rate or lead to a refusal.</li>
            <li>Stability: time in your job or business matters, as do your bank statements.</li>
            <li>Property: for a loan against property, only a share of its assessed value is lent.</li>
          </ul>
          <p>
            Self-employed applicants are usually assessed on profit shown in income tax returns. Some lenders also use
            turnover or banking, which this calculator cannot reproduce. To improve your chances, close small loans,
            keep card balances low and have your documents ready.
          </p>
        </>
      }
      faqs={[
        { q: 'Will I get the amount shown here?', a: 'Not necessarily. It is a rough estimate from a few figures. The lender decides after checking your documents, credit report and, for secured loans, the property.' },
        { q: 'Can a co-applicant increase the amount?', a: 'Often, yes. Many lenders add the income of an earning spouse or family member, along with their EMIs. Enter the combined figures to get an idea.' },
        { q: 'Why is the property value not enough on its own?', a: 'A lender wants the EMI to be paid from income. A valuable property with a small income still gives a small loan.' },
        { q: 'I was refused before. Is it worth checking?', a: 'It can be. A refusal often comes from high EMIs, a credit report error or missing papers. We can look at what may have gone wrong, without promising a result.' },
      ]}
    >
      <EligibilityCalculator ranges={ranges} loans={loans} initial={initial} disclaimer={settings!.disclaimer} asOf={asOf} />
    </CalculatorPage>
  )
}
