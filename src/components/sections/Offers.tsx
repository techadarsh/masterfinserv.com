import { Section } from '@/components/ui/Section'
import { SiteLink } from '@/components/ui/SiteLink'
import { getActiveOffers, type HomeSectionOf } from '@/lib/data'
import { OfferCoupon } from './OfferCoupon'

export async function Offers({ section }: { section: HomeSectionOf<'offers'> }) {
  const offers = (await getActiveOffers()).slice(0, 3)
  if (!offers.length) return null
  return (
    <Section heading={section.heading} body={section.body} className="border-t border-rule">
      <div className="grid gap-5">
        {offers.map((o) => (
          <OfferCoupon key={o.id} offer={o} />
        ))}
      </div>
      {section.linkLabel && (
        <SiteLink href={section.href || '/offers'} className="link tap mt-4">
          {section.linkLabel}
        </SiteLink>
      )}
    </Section>
  )
}
