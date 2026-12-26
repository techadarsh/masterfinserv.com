import type { Metadata } from 'next'
import { EnquiryPanel } from '@/components/sections/EnquiryPanel'
import { OfferCoupon } from '@/components/sections/OfferCoupon'
import { contactLinks } from '@/components/site/contact'
import { PageHead } from '@/components/site/PageHead'
import { LinkButton } from '@/components/ui/Button'
import { ChatIcon } from '@/components/ui/icons'
import { Container } from '@/components/ui/Section'
import { getActiveOffers, getSettings } from '@/lib/data'
import { buildMetadata } from '@/lib/seo'

export const generateMetadata = (): Promise<Metadata> =>
  buildMetadata({
    path: '/offers',
    title: 'Current loan offers',
    description: 'Loan offers that are running now, each with its conditions. The lender decides who qualifies.',
  })

export default async function OffersPage() {
  const [offers, settings] = await Promise.all([getActiveOffers(), getSettings()])
  const { whatsapp } = contactLinks(settings)
  return (
    <>
      <PageHead
        crumbs={[{ label: 'Offers', href: '/offers' }]}
        title="Current loan offers"
        lead="Each offer has conditions. Read them and confirm before you apply. The lender decides who qualifies."
      />
      <Container className="py-10 lg:py-16">
        {offers.length ? (
          <>
            <h2 className="sr-only">Offers running now</h2>
            <div className="grid gap-5">
              {offers.map((o) => (
                <OfferCoupon key={o.id} offer={o} />
              ))}
            </div>
          </>
        ) : (
          <div className="border-t-2 border-deep pt-6">
            <h2 className="display text-title">No offers are running today</h2>
            <p className="mt-2 max-w-[60ch]">
              Offers change with the lenders. Message us with the loan you need and we will tell you what is available for it.
            </p>
            {whatsapp ? (
              <LinkButton
                variant="whatsapp"
                className="mt-5 max-sm:w-full"
                href={`${whatsapp.split('?')[0]}?text=${encodeURIComponent('Hello, I want to ask about current loan offers.')}`}
              >
                <ChatIcon /> Ask on WhatsApp
              </LinkButton>
            ) : (
              <LinkButton href="/apply" className="mt-5">
                Send an enquiry
              </LinkButton>
            )}
          </div>
        )}
      </Container>
      {offers.length > 0 && (
        <EnquiryPanel heading="Ask about an offer" body="Tell us the loan you need. We check which offer applies to it and what the lender asks for." />
      )}
    </>
  )
}
