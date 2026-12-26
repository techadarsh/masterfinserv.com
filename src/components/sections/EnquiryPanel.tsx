import type { ReactNode } from 'react'
import { contactLinks, showPhone } from '@/components/site/contact'
import { EnquiryForm } from '@/components/site/EnquiryForm'
import { Breadcrumbs, type Crumb } from '@/components/ui/Breadcrumbs'
import { ChatIcon, PhoneIcon } from '@/components/ui/icons'
import { Container } from '@/components/ui/Section'
import { SiteLink } from '@/components/ui/SiteLink'
import { cn } from '@/lib/cn'
import { getEnquiryForm, getSettings } from '@/lib/data'
import type { EnquiryPrefill } from '@/lib/leads/prefill'

/** The enquiry form with other ways to reach us beside it. For the home page, /apply, /contact and loan pages. */
export async function EnquiryPanel({
  heading, body, headingLevel: Heading = 'h2', crumbs, prefill, submitLabel, children, showContacts = true,
}: {
  heading?: string | null
  body?: string | null
  headingLevel?: 'h1' | 'h2'
  /** Only when the panel is the page itself. */
  crumbs?: Crumb[]
  prefill?: EnquiryPrefill
  submitLabel?: string
  /** Extra text under the heading. */
  children?: ReactNode
  /** Off on the contact page, which lists them already. */
  showContacts?: boolean
}) {
  const [form, settings] = await Promise.all([getEnquiryForm(), getSettings()])
  const { tel, phone, whatsapp } = contactLinks(settings)
  return (
    <section id="enquiry" className={cn('bg-wash pb-10 sm:pb-14 lg:pb-20', crumbs ? 'pt-3' : 'pt-10 sm:pt-14 lg:pt-20')}>
      {crumbs && (
        <Container className="mb-5 lg:mb-8">
          <Breadcrumbs items={crumbs} />
        </Container>
      )}
      <Container className="grid gap-8 lg:grid-cols-[5fr_7fr] lg:gap-16">
        <div>
          {heading && <Heading className="display text-heading">{heading}</Heading>}
          {body && <p className="mt-3 max-w-[52ch] whitespace-pre-line text-lead">{body}</p>}
          {children}
          {showContacts && (
            <div className="mt-6 hidden lg:block">
              <p className="font-bold text-deep">Rather talk?</p>
              <ul>
                {tel && (
                  <li>
                    <a href={tel} className="link tap figures gap-2">
                      <PhoneIcon /> Call {showPhone(phone)}
                    </a>
                  </li>
                )}
                {whatsapp && (
                  <li>
                    <SiteLink href={whatsapp} className="link tap gap-2">
                      <ChatIcon /> Message us on WhatsApp
                    </SiteLink>
                  </li>
                )}
              </ul>
              {settings.contact?.callHoursNote && <p className="mt-1 text-small text-muted">{settings.contact.callHoursNote}</p>}
            </div>
          )}
        </div>
        <div className="rounded-panel border border-rule bg-paper p-5 sm:p-8">
          <EnquiryForm form={form} prefill={prefill} submitLabel={submitLabel} />
        </div>
      </Container>
    </section>
  )
}
