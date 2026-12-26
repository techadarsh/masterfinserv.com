import { LinkButton } from '@/components/ui/Button'
import { Container } from '@/components/ui/Section'
import { SiteLink } from '@/components/ui/SiteLink'

export const metadata = { title: 'Page not found' }

const LINKS = [
  { href: '/loans', label: 'Loans we help you apply for' },
  { href: '/calculators', label: 'EMI and eligibility calculators' },
  { href: '/blog', label: 'Loan guides' },
  { href: '/contact', label: 'Contact us' },
]

export default function NotFound() {
  return (
    <Container className="py-14 lg:py-22">
      <h1 className="display text-display">We could not find that page</h1>
      <p className="mt-4 max-w-[52ch] text-lead text-muted">
        The address may be mistyped, or the page has moved or been taken down.
      </p>
      <LinkButton href="/" className="mt-6">
        Go to the home page
      </LinkButton>
      <ul className="mt-10 max-w-[34rem] border-t-2 border-deep">
        {LINKS.map((l) => (
          <li key={l.href} className="border-b border-rule">
            <SiteLink href={l.href} className="link tap min-h-13! w-full">
              {l.label}
            </SiteLink>
          </li>
        ))}
      </ul>
    </Container>
  )
}
