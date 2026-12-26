import { draftMode } from 'next/headers'
import { redirect } from 'next/navigation'
import { contentUser } from '@/lib/data/preview'
import { payloadClient } from '@/lib/data/core'

export const dynamic = 'force-dynamic'

const PATHS = { posts: '/blog', 'loan-products': '/loans' } as const

const refuse = (status: number, message: string) =>
  new Response(message, { status, headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' } })

/** The "Preview" button in the panel. Turns on draft mode for a signed-in admin or editor only. */
export async function GET(request: Request) {
  const user = await contentUser(request.headers)
  if (!user) return refuse(401, 'Sign in to the admin panel as an admin or editor to preview drafts.')
  const params = new URL(request.url).searchParams
  const collection = params.get('collection')
  const id = Number(params.get('id'))
  if ((collection !== 'posts' && collection !== 'loan-products') || !Number.isInteger(id) || id <= 0)
    return refuse(400, 'Nothing to preview.')
  const doc = await (
    await payloadClient()
  ).findByID({ collection, id, draft: true, depth: 0, user, overrideAccess: false, disableErrors: true })
  if (!doc?.slug) return refuse(404, 'That entry was not found. Save it and try again.')
  ;(await draftMode()).enable()
  // The address is built here from the saved entry, never taken from the request.
  redirect(`${PATHS[collection]}/${encodeURIComponent(doc.slug)}`)
}
