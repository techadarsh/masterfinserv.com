import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { PageText } from '@/components/content/PageText'
import { EnquiryPanel } from '@/components/sections/EnquiryPanel'
import { LoanRows } from '@/components/sections/Products'
import { PageHead } from '@/components/site/PageHead'
import { Accordion } from '@/components/ui/Accordion'
import { oldestDate, RateNote } from '@/components/ui/RateNote'
import { Section } from '@/components/ui/Section'
import { SiteLink } from '@/components/ui/SiteLink'
import { getCity, getFeaturedProducts } from '@/lib/data'
import { buildMetadata } from '@/lib/seo'

export async function generateMetadata({ params }: PageProps<'/locations/[slug]'>): Promise<Metadata> {
  const { slug } = await params
  const city = await getCity(slug)
  if (!city) return {}
  return buildMetadata({
    path: `/locations/${city.slug}`,
    title: `Loan help in ${city.name}`,
    description: `Loan facilitator for ${city.name}, ${city.state}. We charge you no fee. The lender decides approval and rate.`,
    meta: city.meta,
  })
}

/** Only for cities with their own page switched on and enough local text. */
export default async function CityPage({ params }: PageProps<'/locations/[slug]'>) {
  const { slug } = await params
  const city = await getCity(slug)
  if (!city) notFound()
  const loans = await getFeaturedProducts()
  const faqs = city.faqs ?? []
  return (
    <>
      <PageHead
        crumbs={[
          { label: 'Locations', href: '/locations' },
          { label: city.name, href: `/locations/${city.slug}` },
        ]}
        title={`Loan help in ${city.name}`}
        lead={`We help people in ${city.name}, ${city.state} apply to banks and NBFCs, and charge no fee. The lender decides approval, rate and amount.`}
      />
      <Section>
        <PageText value={city.localContent} />
      </Section>
      {faqs.length > 0 && (
        <Section heading="Common questions" layout="aside" className="border-t border-rule">
          <Accordion items={faqs.map((f, i) => ({ id: f.id ?? i, title: f.q, content: f.a }))} />
        </Section>
      )}
      {loans.length > 0 && (
        <Section heading="Loans we help with" className="border-t border-rule">
          <LoanRows loans={loans} />
          <RateNote asOf={oldestDate(loans.map((l) => l.ratesAsOf))} className="mt-4" />
          <SiteLink href="/loans" className="link tap mt-3">
            See all loans
          </SiteLink>
        </Section>
      )}
      <EnquiryPanel heading={`Ask from ${city.name}`} prefill={{ city: city.name }} />
    </>
  )
}
