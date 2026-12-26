import { Guilloche } from '@/components/brand/Guilloche'
import { Logo } from '@/components/brand/Logo'
import { Container } from '@/components/ui/Section'
import { SiteLink } from '@/components/ui/SiteLink'
import type { SiteNavigation, SiteSettings } from '@/lib/data'
import { telUrl } from '@/lib/phone'
import { CookieSettingsButton } from './Analytics'
import { contactLinks, showPhone } from './contact'

const SOCIAL = {
  facebook: 'Facebook', instagram: 'Instagram', linkedin: 'LinkedIn', youtube: 'YouTube', x: 'X', googleBusiness: 'Google',
} as const

const link = 'tap text-white decoration-1 underline-offset-4 hover:underline'

export function Footer({ settings, nav, tracking }: { settings: SiteSettings; nav: SiteNavigation; tracking: boolean }) {
  const { business, contact, grievance, compliance, social } = settings
  const { phone, tel, whatsapp } = contactLinks(settings)
  const socials = Object.entries(SOCIAL).flatMap(([key, label]) => {
    const href = social?.[key as keyof typeof SOCIAL]
    return href ? [{ href, label }] : []
  })
  return (
    <footer className="on-deep no-print bg-deep text-white">
      <Guilloche variant="band" className="text-white/45" />
      <Container className="pb-10 pt-10 lg:pt-14">
        <div className="grid gap-10 lg:grid-cols-[4fr_8fr] lg:gap-16">
          <div>
            <Logo name={business.name} className="text-[1.5rem]" />
            {business.tagline && <p className="mt-4 max-w-[34ch]">{business.tagline}</p>}
            <address className="mt-5 grid justify-items-start not-italic">
              {tel && (
                <a href={tel} className={`${link} figures`}>
                  Call {showPhone(phone)}
                </a>
              )}
              {whatsapp && (
                <SiteLink href={whatsapp} className={link}>
                  Message us on WhatsApp
                </SiteLink>
              )}
              {contact?.email && (
                <a href={`mailto:${contact.email}`} className={`${link} [overflow-wrap:anywhere]`}>
                  {contact.email}
                </a>
              )}
              {contact?.address && <p className="mt-2 max-w-[34ch] whitespace-pre-line">{contact.address}</p>}
              {contact?.callHoursNote && <p className="mt-2 max-w-[34ch]">{contact.callHoursNote}</p>}
            </address>
          </div>
          <div className="grid grid-cols-2 gap-x-6 gap-y-9 sm:grid-cols-4">
            {nav.footerColumns.map((c) => (
              <nav key={c.heading} aria-label={c.heading}>
                <h2 className="text-body font-bold text-white">{c.heading}</h2>
                <ul className="mt-2">
                  {c.links.map((l) => (
                    <li key={l.href}>
                      <SiteLink href={l.href} className={`${link} leading-snug`}>
                        {l.label}
                      </SiteLink>
                    </li>
                  ))}
                </ul>
              </nav>
            ))}
          </div>
        </div>

        <div className="mt-12 grid gap-6 border-t border-white/30 pt-8 text-small md:grid-cols-2 lg:gap-x-16">
          <div className="grid content-start gap-4">
            <p>{compliance?.disclaimer}</p>
            {compliance?.showCommissionDisclosure && <p>{compliance.commissionDisclosure}</p>}
          </div>
          <div className="grid content-start gap-4">
            {compliance?.fraudWarning && <p className="font-bold">{compliance.fraudWarning}</p>}
            {grievance?.name && (
              <p>
                Grievance officer: {grievance.name}
                {grievance.phone && (
                  <>
                    ,{' '}
                    <a href={telUrl(grievance.phone)} className="figures py-1 underline underline-offset-4">
                      {showPhone(grievance.phone)}
                    </a>
                  </>
                )}
                {grievance.email && (
                  <>
                    ,{' '}
                    <a href={`mailto:${grievance.email}`} className="inline-block py-1 underline underline-offset-4">
                      {grievance.email}
                    </a>
                  </>
                )}
                .{grievance.ackHours && ` We reply within ${grievance.ackHours} hours.`}{' '}
                <SiteLink href="/grievance-redressal" className="py-1 underline underline-offset-4">
                  How to complain
                </SiteLink>
              </p>
            )}
          </div>
        </div>

        <div className="mt-8 flex flex-wrap items-center gap-x-6 text-small">
          <p>
            © {new Date().getFullYear()} {business.name}
            {business.legalType && business.owner && `, a ${business.legalType.toLowerCase()} of ${business.owner}`}
          </p>
          {socials.map((s) => (
            <SiteLink key={s.href} href={s.href} className={link}>
              {s.label}
            </SiteLink>
          ))}
          {tracking && <CookieSettingsButton className={`${link} underline`} />}
        </div>
      </Container>
    </footer>
  )
}
