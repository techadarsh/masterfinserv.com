/** Rules for the "Redirects" list in the panel. Pure, so they can be tested on their own. */

export type RedirectRule = { from: string; to: string; permanent: boolean }

/** "/old-page/?x#y" and "old-page" both become "/old-page". */
export function normalisePath(value: string): string {
  const path = value.trim().split(/[?#]/)[0]!.replace(/\/{2,}/g, '/').replace(/\/+$/, '')
  return path.startsWith('/') ? path : path ? `/${path}` : '/'
}

// A backslash, space or control character can turn a local looking address into another site.
const UNSAFE = /[\\\s\u0000-\u001f\u007f]/
const RESERVED = /^\/(admin|api|_next)(\/|$)/i

/** True, or what is wrong with the address that should be sent on. */
export function checkFrom(value: unknown): true | string {
  if (typeof value !== 'string' || !value.trim()) return 'Enter the old address, for example /old-page.'
  if (/^[a-z]+:/i.test(value) || UNSAFE.test(value.trim())) return 'Write only the part after your domain, for example /old-page.'
  const path = normalisePath(value)
  if (path === '/') return 'The home page cannot be redirected.'
  return RESERVED.test(path) ? 'This address belongs to the system and cannot be redirected.' : true
}

/** A page on this site, or a full https address. */
export function checkTo(value: unknown): true | string {
  const bad = 'Enter a page on this site such as /loans, or a full address starting with https://'
  if (typeof value !== 'string' || UNSAFE.test(value.trim())) return bad
  const to = value.trim()
  if (to.startsWith('/')) return to.startsWith('//') ? bad : true
  if (!/^https:\/\//i.test(to)) return bad
  try {
    return new URL(to).hostname ? true : bad
  } catch {
    return bad
  }
}

/** Where a path should go, following chains. Null when there is no rule or the rules run in a circle. */
export function findRedirect(rules: RedirectRule[], path: string): { to: string; permanent: boolean } | null {
  const byFrom = new Map(rules.map((r) => [normalisePath(r.from), r]))
  const start = normalisePath(path)
  const seen = new Set([start])
  let rule = byFrom.get(start)
  if (!rule) return null
  let permanent = true
  for (;;) {
    permanent &&= rule.permanent
    const to = rule.to.trim()
    if (checkTo(to) !== true) return null
    if (!to.startsWith('/')) return { to, permanent }
    const next = normalisePath(to)
    if (seen.has(next)) return null
    seen.add(next)
    const following = byFrom.get(next)
    if (!following) return { to, permanent }
    rule = following
  }
}
