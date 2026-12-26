import { expect, it } from 'vitest'
import { resolveLink } from './links'

it('links in a text lead only to pages that are there', () => {
  const to = (href: string) =>
    resolveLink(href, {
      published: new Set(['/blog/live', '/loans/home-loan', '/privacy-policy']),
      redirects: [{ from: '/blog/old', to: '/blog/live', permanent: true }],
      calculators: { emi: { enabled: false } },
    })
  for (const kept of ['/', '/loans', '/blog/live#part', '/loans/home-loan?x=1', '/privacy-policy', '/calculators/eligibility', '/blog/feed.xml', 'https://rbi.org.in', 'mailto:a@b.in', '#part'])
    expect(to(kept)).toBe(kept)
  for (const gone of ['/blog/draft', '/loans/none', '/locations/delhi', '/no-such-page', '/calculators/emi']) expect(to(gone), gone).toBeNull()
  expect(to('/blog/old')).toBe('/blog/live')
})
