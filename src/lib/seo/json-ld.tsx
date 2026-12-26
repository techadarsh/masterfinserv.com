import type { SiteSettings } from '@/lib/data'
import { internationalDigits } from '@/lib/phone'
import { siteUrl } from '@/lib/site-url'

type Data = Record<string, unknown>

const url = (path: string) => (/^https?:/.test(path) ? path : `${siteUrl()}${path === '/' ? '' : path}`)
const orgId = () => `${siteUrl()}/#organization`
const siteId = () => `${siteUrl()}/#website`
const tel = (phone?: string | null) => (phone ? `+${internationalDigits(phone)}` : undefined)

/** Structured data for search engines. "<" is escaped so that text from the panel cannot close the script. */
export const JsonLd = ({ data }: { data: Data }) => (
  <script
    type="application/ld+json"
    dangerouslySetInnerHTML={{ __html: JSON.stringify({ '@context': 'https://schema.org', ...data }).replace(/</g, '\\u003c') }}
  />
)

const socials = ({ social }: SiteSettings) =>
  [social?.facebook, social?.instagram, social?.linkedin, social?.youtube, social?.x, social?.googleBusiness].filter(Boolean)

/** On every page, from the layout. */
export function organizationJsonLd(s: SiteSettings): Data {
  const sameAs = socials(s)
  return {
    '@type': 'Organization',
    '@id': orgId(),
    name: s.business.name,
    url: siteUrl(),
    logo: url(s.business.logo?.url ?? '/images/icon-512.png'),
    description: s.compliance?.disclaimer ?? undefined,
    foundingDate: s.business.foundedYear ? String(s.business.foundedYear) : undefined,
    founder: s.business.owner ? { '@type': 'Person', name: s.business.owner } : undefined,
    email: s.contact?.email ?? undefined,
    telephone: tel(s.contact?.phone),
    areaServed: { '@type': 'Country', name: 'India' },
    sameAs: sameAs.length ? sameAs : undefined,
  }
}

export const websiteJsonLd = (s: SiteSettings): Data => ({
  '@type': 'WebSite',
  '@id': siteId(),
  name: s.business.name,
  url: siteUrl(),
  inLanguage: 'en-IN',
  publisher: { '@id': orgId() },
})

/** Null without an address: Google wants a real place for this type. */
export function financialServiceJsonLd(s: SiteSettings): Data | null {
  if (!s.contact?.address) return null
  return {
    '@type': 'FinancialService',
    '@id': `${siteUrl()}/contact#office`,
    name: s.business.name,
    url: url('/contact'),
    image: url(s.business.logo?.url ?? '/images/icon-512.png'),
    telephone: tel(s.contact.phone),
    email: s.contact.email ?? undefined,
    address: { '@type': 'PostalAddress', streetAddress: s.contact.address, addressCountry: 'IN' },
    hasMap: s.contact.mapsUrl ?? undefined,
    areaServed: { '@type': 'Country', name: 'India' },
    parentOrganization: { '@id': orgId() },
  }
}

export const breadcrumbJsonLd = (items: { label: string; href: string }[]): Data => ({
  '@type': 'BreadcrumbList',
  itemListElement: items.map((c, i) => ({ '@type': 'ListItem', position: i + 1, name: c.label, item: url(c.href) })),
})

export function articleJsonLd(a: {
  title: string
  description?: string | null
  path: string
  image?: string | null
  publishedAt?: string | null
  updatedAt?: string | null
  author?: { name: string; role?: string | null } | null
  reviewer?: { name: string } | null
}): Data {
  return {
    '@type': 'Article',
    headline: a.title,
    description: a.description ?? undefined,
    mainEntityOfPage: url(a.path),
    image: a.image ? [url(a.image)] : undefined,
    datePublished: a.publishedAt ?? undefined,
    dateModified: a.updatedAt ?? a.publishedAt ?? undefined,
    author: a.author
      ? { '@type': 'Person', name: a.author.name, jobTitle: a.author.role ?? undefined, url: url('/about') }
      : { '@id': orgId() },
    editor: a.reviewer ? { '@type': 'Person', name: a.reviewer.name } : undefined,
    publisher: { '@id': orgId() },
    inLanguage: 'en-IN',
  }
}
