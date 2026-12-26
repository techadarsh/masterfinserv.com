import type { Metadata } from 'next'
import { EnquiryPanel } from '@/components/sections/EnquiryPanel'
import { RateNote } from '@/components/ui/RateNote'
import { emi } from '@/lib/calculators'
import { getProduct, getSettings } from '@/lib/data'
import { formatINR, formatLakhCrore, formatPercent } from '@/lib/format'
import { readPrefill } from '@/lib/leads/prefill'
import { buildMetadata } from '@/lib/seo'

export const generateMetadata = (): Promise<Metadata> =>
  buildMetadata({
    path: '/apply',
    title: 'Check loan eligibility',
    description: 'Tell us the loan, the amount and your city. We call you back, explain the documents and charge you no fee.',
  })

export default async function ApplyPage({ searchParams }: PageProps<'/apply'>) {
  const prefill = readPrefill(await searchParams)
  const [settings, product] = await Promise.all([
    getSettings(),
    prefill.loan ? getProduct(prefill.loan) : null,
  ])
  const { amount, years } = prefill
  const rate = product?.calculatorDefaults?.rate
  return (
    <EnquiryPanel
      headingLevel="h1"
      crumbs={[{ label: 'Check eligibility', href: '/apply' }]}
      heading="Check your loan eligibility"
      body="We read your answers, then call to go through eligibility and documents. The lender takes the decision."
      prefill={prefill}
    >
      {product && amount && years ? (
        <div className="mt-5 border-l-4 border-ink pl-4">
          <p className="font-semibold text-deep">
            You asked about a loan of {formatLakhCrore(amount)} over {years} {years === 1 ? 'year' : 'years'}.
          </p>
          {rate ? (
            <>
              <p className="figures">
                Estimated EMI {formatINR(Math.round(emi(amount, rate, years * 12)))} a month, assuming {formatPercent(rate)} a year.
              </p>
              <RateNote asOf={product.ratesAsOf} className="mt-1" />
            </>
          ) : null}
        </div>
      ) : null}
      {settings.compliance?.fraudWarning && <p className="mt-5 max-w-[52ch] max-lg:hidden">{settings.compliance.fraudWarning}</p>}
    </EnquiryPanel>
  )
}
