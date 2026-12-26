import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import { EnquiryPanel } from '@/components/sections/EnquiryPanel'
import { contactLinks, showPhone } from '@/components/site/contact'
import { Breadcrumbs } from '@/components/ui/Breadcrumbs'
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
  <div className="grid gap-x-6 border-b border-rule py-3 sm:grid-cols-[9rem_1fr]">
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
      <Container className="pt-6">
        <Breadcrumbs items={[{ label: 'Contact', href: '/contact' }]} />
      </Container>
      <Container className="grid gap-8 pb-12 pt-4 lg:grid-cols-[5fr_7fr] lg:gap-16 lg:pb-16">
        <div>
          <h1 className="display text-display">Contact us</h1>
          <p className="mt-3 max-w-[42ch] text-lead text-muted">Ask about a loan, or about a file we are already working on.</p>
          {(tel || whatsapp) && (
            <div className="mt-6 flex flex-wrap gap-3">
              {tel && (
                <LinkButton href={tel} className="figures">
                  <PhoneIcon /> Call {showPhone(phone)}
                </LinkButton>
              )}
              {whatsapp && (
                <LinkButton href={whatsapp} variant="whatsapp">
                  <ChatIcon /> Message on WhatsApp
                </LinkButton>
              )}
            </div>
          )}
          {compliance?.fraudWarning && <p className="mt-6 max-w-[46ch] border-l-4 border-ink pl-4 font-semibold text-deep">{compliance.fraudWarning}</p>}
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
