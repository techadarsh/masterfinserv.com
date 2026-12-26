import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { Breadcrumbs } from '@/components/ui/Breadcrumbs'
import { oldestDate, RateNote } from '@/components/ui/RateNote'
import { Container } from '@/components/ui/Section'
import { SiteLink } from '@/components/ui/SiteLink'
import { enabledCalculators, type CalculatorKey } from '@/lib/calculators/enabled'
import { eligibilityResult, eligibilityValues, emiValues, loanPresets, transferResult, transferValues, type EligibilityRanges, type EmiRanges, type TransferRanges } from '@/lib/calculators/inputs'
import { loanSummary } from '@/lib/calculators'
import { getCalculators, getProducts } from '@/lib/data'
import { formatINR, formatLakhCrore, formatMonths, formatPercent } from '@/lib/format'
import { buildMetadata } from '@/lib/seo'

export const generateMetadata = (): Promise<Metadata> =>
  buildMetadata({
    path: '/calculators',
    title: 'Loan calculators',
    description: 'Work out your EMI, a rough loan eligibility and whether a balance transfer is worth it. No phone number needed.',
  })

export default async function CalculatorsPage() {
  const [calc, products] = await Promise.all([getCalculators(), getProducts()])
  const tools = enabledCalculators(calc)
  if (!tools.length) notFound()
  const loans = loanPresets(products)

  /** One sum from each calculator's starting figures, so the list already says something. */
  const sample = (key: CalculatorKey): [string, string] => {
    if (key === 'emi') {
      const v = emiValues(calc.emi as EmiRanges, loans, {})
      return [
        `${formatLakhCrore(v.amount)} over ${formatMonths(v.months)} at ${formatPercent(v.rate)}`,
        `${formatINR(Math.round(loanSummary(v.amount, v.rate, v.months).emi))} a month`,
      ]
    }
    if (key === 'eligibility') {
      const ranges = calc.eligibility as EligibilityRanges
      const v = eligibilityValues(ranges, loans, {})
      return [
        `${formatINR(v.income)} a month, over ${formatMonths(v.months)} at ${formatPercent(v.rate)}`,
        `About ${formatLakhCrore(eligibilityResult(v, ranges).amount)}`,
      ]
    }
    const ranges = calc.balanceTransfer as TransferRanges
    const v = transferValues(ranges, {})
    const r = transferResult(v, ranges.gstPercent)
    return [
      `${formatLakhCrore(v.amount)} moved from ${formatPercent(v.rate)} to ${formatPercent(v.newRate)}`,
      r.worthIt ? `${formatINR(Math.round(r.netSaving))} saved` : 'No saving after charges',
    ]
  }

  return (
    <Container className="pb-16 pt-6 lg:pb-24">
      <Breadcrumbs items={[{ label: 'Calculators', href: '/calculators' }]} />
      <h1 className="display mt-4 text-display">Loan calculators</h1>
      <p className="mt-2 max-w-[62ch] text-muted sm:text-lead">
        See the numbers before you talk to anyone. No phone number needed, and nothing you type here is sent to us.
      </p>
      <ul className="mt-8 border-t-2 border-deep lg:mt-10">
        {tools.map((t) => {
          const [from, result] = sample(t.key)
          return (
            <li key={t.href} className="relative grid gap-x-10 gap-y-3 border-b border-rule py-6 md:grid-cols-[6fr_5fr] md:items-center">
              <div>
                <h2 className="text-title font-bold">
                  <SiteLink href={t.href} className="link after:absolute after:inset-0">
                    {t.title}
                  </SiteLink>
                </h2>
                <p className="mt-1 text-muted">{t.text}</p>
              </div>
              <p>
                <span className="figures block text-small text-muted">{from}</span>
                <span className="display figures block text-title text-ink">{result}</span>
              </p>
            </li>
          )
        })}
      </ul>
      <RateNote asOf={oldestDate(loans.map((l) => l.asOf))} className="mt-4 max-w-[72ch]">
        These are estimates, not offers.
      </RateNote>
    </Container>
  )
}
