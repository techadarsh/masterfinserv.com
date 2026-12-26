import type { ReactNode } from 'react'
import { contactLinks, showPhone } from '@/components/site/contact'
import { EnquiryForm } from '@/components/site/EnquiryForm'
import { ChatIcon, PhoneIcon } from '@/components/ui/icons'
import { Container } from '@/components/ui/Section'
import { SiteLink } from '@/components/ui/SiteLink'
import { getEnquiryForm, getSettings } from '@/lib/data'
import type { EnquiryPrefill } from '@/lib/leads/prefill'

/** The enquiry form with other ways to reach us beside it. For the home page, /apply, /contact and loan pages. */
export async function EnquiryPanel({
  heading, body, headingLevel: Heading = 'h2', prefill, submitLabel, children, showContacts = true,
}: {
  heading?: string | null
  body?: string | null
  headingLevel?: 'h1' | 'h2'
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
    <section id="enquiry" className="bg-wash py-10 sm:py-14 lg:py-20">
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
