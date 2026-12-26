import { isLinkable, type CalculatorKey } from '@/lib/calculators/enabled'
import { findRedirect, normalisePath, type RedirectRule } from '@/lib/redirects'

/** Pages that are always there, whatever the panel holds. */
const FIXED = new Set(['', 'loans', 'offers', 'lenders', 'calculators', 'blog', 'locations', 'about', 'contact', 'apply'])

export type SiteMap = {
  /** Every published address made in the panel, such as /blog/what-is-foir. */
  published: Set<string>
  redirects: RedirectRule[]
  calculators: Partial<Record<CalculatorKey, { enabled?: boolean | null } | null>>
}

/**
 * Where a link written in a text should go. An article may mention a guide that is still a draft; until that is
 * published the answer is null and the words stay as plain text, instead of leading to a "page not found".
 * A renamed page gives its new address, so nobody is sent through a redirect.
 */
export function resolveLink(href: string, { published, redirects, calculators }: SiteMap): string | null {
  if (!href.startsWith('/') || href.startsWith('//')) return href
  const path = normalisePath(href)
  const [first = '', ...more] = path.slice(1).split('/')
  const made = more.length ? ['blog', 'loans', 'locations'].includes(first) : !FIXED.has(first)
  if (!made) return isLinkable(path, calculators) ? href : null
  // Files, feeds and addresses with a dot are not pages of the panel.
  if (path.includes('.') || published.has(path)) return href
  return findRedirect(redirects, path)?.to ?? null
}
