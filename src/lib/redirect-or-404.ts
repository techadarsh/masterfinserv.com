import 'server-only'
import { notFound, permanentRedirect, redirect } from 'next/navigation'
import { getRedirects } from '@/lib/data'
import { findRedirect } from '@/lib/redirects'

/**
 * Call this instead of `notFound()` in any page with a changeable address: it follows a matching rule from
 * the panel (including the ones made when an article or loan type is renamed) and otherwise gives a 404.
 */
export async function redirectOrNotFound(path: string): Promise<never> {
  const hit = findRedirect(await getRedirects(), path)
  if (!hit) notFound()
  if (hit.permanent) permanentRedirect(hit.to)
  redirect(hit.to)
}
