import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import { EnquiryPanel } from '@/components/sections/EnquiryPanel'
import { contactLinks, showPhone } from '@/components/site/contact'
import { PageHead } from '@/components/site/PageHead'
import { LinkButton } from '@/components/ui/Button'
import { ChatIcon, PhoneIcon } from '@/components/ui/icons'
import { Container } from '@/components/ui/Section'
import { SiteLink } from '@/components/ui/SiteLink'
import { getSettings } from '@/lib/data'
import { buildMetadata, financialServiceJsonLd, JsonLd } from '@/lib/seo'

export async function generateMetadata(): Promise<Metadata> {
  const { business } = await getSettings()
  return buildMetadata({
    path: '/contact',
    title: 'Contact us',
    description: `Call, message or email ${business.name} about a loan. We charge customers no fee.`,
  })
}

const Row = ({ term, children }: { term: string; children: ReactNode }) => (
  <div className="grid grid-cols-[5.5rem_1fr] gap-x-3 border-b border-rule py-1 sm:grid-cols-[9rem_1fr] sm:gap-x-6 sm:py-3">
    <dt className="py-2.5 text-muted">{term}</dt>
    <dd className="min-w-0 py-2.5 [overflow-wrap:anywhere] [&_a]:-my-2.5">{children}</dd>
  </div>
)

export default async function ContactPage() {
  const settings = await getSettings()
  const { contact, compliance } = settings
  const { phone, tel, whatsapp } = contactLinks(settings)
  const hours = contact?.hours ?? []
  const data = financialServiceJsonLd(settings)
  return (
    <>
      {data && <JsonLd data={data} />}
      <PageHead
        crumbs={[{ label: 'Contact', href: '/contact' }]}
        title="Contact us"
        lead="Ask about a loan, or about a file we are already working on."
      >
        {(tel || whatsapp) && (
          <div className="mt-6 flex flex-wrap gap-3">
            {tel && (
              <LinkButton href={tel} className="figures max-sm:w-full">
                <PhoneIcon /> Call {showPhone(phone)}
              </LinkButton>
            )}
            {whatsapp && (
              <LinkButton href={whatsapp} variant="whatsapp" className="max-sm:w-full">
                <ChatIcon /> Message on WhatsApp
              </LinkButton>
            )}
          </div>
        )}
      </PageHead>
      <Container className="grid gap-8 py-10 lg:grid-cols-[5fr_7fr] lg:gap-16 lg:py-16">
        <div>
          <h2 className="display text-title">Ways to reach us</h2>
          {compliance?.fraudWarning && <p className="mt-3 max-w-[46ch] border-l-4 border-ink pl-4">{compliance.fraudWarning}</p>}
        </div>
        <dl className="self-start border-t-2 border-deep">
          {tel && (
            <Row term="Phone">
              <a href={tel} className="link tap figures">
                {showPhone(phone)}
              </a>
            </Row>
          )}
          {whatsapp && (
            <Row term="WhatsApp">
              <SiteLink href={whatsapp} className="link tap figures">
                {showPhone(contact?.whatsapp || phone)}
              </SiteLink>
            </Row>
          )}
          {contact?.email && (
            <Row term="Email">
              <a href={`mailto:${contact.email}`} className="link tap">
                {contact.email}
              </a>
            </Row>
          )}
          {contact?.address && (
            <Row term="Address">
              <span className="whitespace-pre-line">{contact.address}</span>
            </Row>
          )}
          {contact?.mapsUrl && (
            <Row term="Map">
              <SiteLink href={contact.mapsUrl} className="link tap">
                Open in Google Maps
              </SiteLink>
            </Row>
          )}
          {hours.length > 0 && (
            <Row term="Office hours">
              <ul>
                {hours.map((h, i) => (
                  <li key={h.id ?? i} className="figures flex flex-wrap justify-between gap-x-6">
                    <span>{h.days}</span>
                    <span className="font-semibold text-deep">{h.time}</span>
                  </li>
                ))}
              </ul>
            </Row>
          )}
          {contact?.callHoursNote && <Row term="When we call">{contact.callHoursNote}</Row>}
        </dl>
      </Container>
      <EnquiryPanel heading="Send us your details" body="We read your answers and call you back." showContacts={false} />
    </>
  )
}
