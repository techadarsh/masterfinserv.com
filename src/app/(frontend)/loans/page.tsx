import type { Metadata } from 'next'
import { EnquiryPanel } from '@/components/sections/EnquiryPanel'
import { LoanRows } from '@/components/sections/Products'
import { PageHead } from '@/components/site/PageHead'
import { oldestDate, RateNote } from '@/components/ui/RateNote'
import { Container } from '@/components/ui/Section'
import { getProducts, type ProductSummary } from '@/lib/data'
import { buildMetadata } from '@/lib/seo'

const DESCRIPTION =
  'Compare interest ranges, amounts and repayment time for personal, home, business and property loans. We charge you no fee. The lender decides.'

export const generateMetadata = (): Promise<Metadata> =>
  buildMetadata({ path: '/loans', title: 'Loans we help you apply for', description: DESCRIPTION })

/** By icon, which the owner picks for each loan type. Anything not listed falls under "Other loans". */
const GROUPS: { heading: string; icons: string[] }[] = [
  {
    heading: 'For you',
    icons: ['personal-loan', 'home-loan', 'car-loan', 'two-wheeler-loan', 'education-loan', 'balance-transfer', 'credit-card'],
  },
  { heading: 'For your business or practice', icons: ['business-loan', 'working-capital', 'machinery-loan', 'doctor-loan'] },
  { heading: 'Against something you own', icons: ['loan-against-property', 'gold-loan'] },
]

const grouped = (products: ProductSummary[]) => {
  const named = GROUPS.map((g) => ({ heading: g.heading, loans: products.filter((p) => g.icons.includes(p.icon ?? '')) }))
  const rest = products.filter((p) => !GROUPS.some((g) => g.icons.includes(p.icon ?? '')))
  return [...named, { heading: 'Other loans', loans: rest }].filter((g) => g.loans.length)
}

export default async function LoansPage() {
  const products = await getProducts()
  return (
    <>
      <PageHead
        crumbs={[{ label: 'Loans', href: '/loans' }]}
        title="Loans we help you apply for"
        lead="We are a loan facilitator. We help you apply to banks and NBFCs across India and charge you no fee. The lender decides approval, rate and amount."
      />
      <Container className="py-10 lg:py-16">
        {products.length ? (
          grouped(products).map((g) => (
            <section key={g.heading} className="mt-14 first:mt-0">
              <h2 className="display mb-4 text-heading">{g.heading}</h2>
              <LoanRows loans={g.loans} />
              {g.loans.some((p) => p.rateMin != null || p.rateMax != null) && (
                <RateNote asOf={oldestDate(g.loans.map((p) => p.ratesAsOf))} className="mt-4" />
              )}
            </section>
          ))
        ) : (
          <p className="text-lead">Tell us what you need below and we will call you.</p>
        )}
      </Container>
      <EnquiryPanel heading="Not sure which loan fits?" body="Tell us what the money is for. We call you back and explain the options." />
    </>
  )
}
