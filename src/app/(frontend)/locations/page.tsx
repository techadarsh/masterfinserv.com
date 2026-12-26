import type { Metadata } from 'next'
import { Fragment } from 'react'
import { EnquiryPanel } from '@/components/sections/EnquiryPanel'
import { PageHead } from '@/components/site/PageHead'
import { RuledTable } from '@/components/ui/RuledTable'
import { Container } from '@/components/ui/Section'
import { SiteLink } from '@/components/ui/SiteLink'
import { getCities, type CitySummary } from '@/lib/data'
import { buildMetadata } from '@/lib/seo'

export const generateMetadata = (): Promise<Metadata> =>
  buildMetadata({
    path: '/locations',
    title: 'Cities we take loan enquiries from',
    description: 'We take loan enquiries from across India by phone, WhatsApp and online. Availability differs by lender and city.',
  })

const TIERS = [
  ['1', 'Metro cities'],
  ['2', 'Large cities'],
  ['3', 'More cities and towns'],
] as const

const byState = (cities: CitySummary[]) =>
  [...new Set(cities.map((c) => c.state))]
    .sort((a, b) => a.localeCompare(b))
    .map((state) => ({ state, cities: cities.filter((c) => c.state === state) }))

const Names = ({ cities }: { cities: CitySummary[] }) =>
  cities.map((c, i) => (
    <Fragment key={c.id}>
      {c.hasPage ? (
        <SiteLink href={`/locations/${c.slug}`} className="link">
          {c.name}
        </SiteLink>
      ) : (
        c.name
      )}
      {i < cities.length - 1 && ', '}
    </Fragment>
  ))

export default async function LocationsPage() {
  const cities = await getCities()
  return (
    <>
      <PageHead
        crumbs={[{ label: 'Locations', href: '/locations' }]}
        title="Where we take enquiries"
        lead="We take loan enquiries from across India by phone, WhatsApp and online. Which lenders can serve you depends on your city."
      />
      <Container className="py-10 lg:py-16">
        {TIERS.map(([tier, heading]) => {
          const list = cities.filter((c) => String(c.tier) === tier)
          return list.length ? (
            <section key={tier} className="mt-12 first:mt-0">
              <h2 className="display mb-4 text-title">{heading}</h2>
              <RuledTable
                caption={`${heading} by state`}
                head={['State', 'Cities']}
                rows={byState(list).map((s) => [s.state, <Names key={s.state} cities={s.cities} />])}
                className="[&_tbody_th]:w-2/5 sm:[&_tbody_th]:w-64"
              />
            </section>
          ) : null
        })}
        <p className="mt-8 max-w-[60ch]">If your city is not listed, send an enquiry all the same and we will tell you what is possible.</p>
      </Container>
      <EnquiryPanel heading="Tell us your city" />
    </>
  )
}
