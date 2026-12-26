import { Logo } from '@/components/brand/Logo'
import { LinkButton } from '@/components/ui/Button'
import { ChatIcon, PhoneIcon } from '@/components/ui/icons'
import { MediaImage } from '@/components/ui/MediaImage'
import { Container } from '@/components/ui/Section'
import { SiteLink } from '@/components/ui/SiteLink'
import type { SiteNavigation, SiteSettings } from '@/lib/data'
import { contactLinks, showPhone } from './contact'
import { MobileMenu } from './MobileMenu'
import { NavLink } from './NavLink'

export function Header({ settings, nav }: { settings: SiteSettings; nav: SiteNavigation }) {
  const { phone, tel, whatsapp } = contactLinks(settings)
  const logo = settings.business.logo?.url ? (
    <MediaImage media={settings.business.logo} sizes="200px" className="h-9 w-auto" priority />
  ) : (
    <Logo name={settings.business.name} className="text-[1.3125rem] text-ink" />
  )
  const home = (
    <SiteLink href="/" className="tap shrink-0" aria-label={`${settings.business.name}, home page`}>
      {logo}
    </SiteLink>
  )
  return (
    <header className="no-print z-20 border-b border-rule bg-paper lg:sticky lg:top-0">
      <Container className="flex h-16 items-center justify-between gap-6 lg:h-19">
        {home}
        <nav aria-label="Main" className="max-lg:hidden">
          <ul className="flex items-center gap-1 xl:gap-2">
            {nav.headerLinks.map((l) => (
              <li key={l.href}>
                <NavLink
                  href={l.href}
                  className="tap rounded-field px-3 font-semibold text-deep decoration-2 underline-offset-8 hover:underline aria-[current=page]:underline"
                >
                  {l.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
        <div className="flex items-center gap-5 max-lg:hidden">
          {tel && (
            <a href={tel} className="tap figures gap-2 font-semibold text-ink max-xl:hidden">
              <PhoneIcon />
              <span className="sr-only">Call</span> {showPhone(phone)}
            </a>
          )}
          <LinkButton href="/apply" className="min-h-12! px-5">
            Check eligibility
          </LinkButton>
        </div>
        <MobileMenu top={home}>
          <nav aria-label="Menu" className="px-4 pb-8 pt-2 sm:px-6">
            <ul>
              {nav.headerLinks.map((l) => (
                <li key={l.href} className="border-b border-rule">
                  <NavLink
                    href={l.href}
                    className="display flex min-h-15 items-center text-[1.5rem] text-deep aria-[current=page]:text-ink aria-[current=page]:underline"
                  >
                    {l.label}
                  </NavLink>
                </li>
              ))}
            </ul>
            <div className="mt-6 grid gap-3">
              <LinkButton href="/apply">Check eligibility</LinkButton>
              {whatsapp && (
                <LinkButton href={whatsapp} variant="whatsapp">
                  <ChatIcon /> Ask on WhatsApp
                </LinkButton>
              )}
              {tel && (
                <LinkButton href={tel} variant="secondary" className="figures">
                  <PhoneIcon /> Call {showPhone(phone)}
                </LinkButton>
              )}
              {settings.contact?.callHoursNote && (
                <p className="text-small text-muted">{settings.contact.callHoursNote}</p>
              )}
            </div>
          </nav>
        </MobileMenu>
      </Container>
    </header>
  )
}
