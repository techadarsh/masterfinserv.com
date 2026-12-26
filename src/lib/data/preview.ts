import 'server-only'
import { cache } from 'react'
import { draftMode, headers } from 'next/headers'
import { has } from '@/access/roles'
import type { User } from '@/payload-types'
import { payloadClient } from './core'

/** The signed-in admin or editor behind this request, or null. */
export async function contentUser(requestHeaders: Headers): Promise<(User & { collection: 'users' }) | null> {
  const { user } = await (await payloadClient()).auth({ headers: requestHeaders })
  return user && has(user, 'admin', 'editor') ? (user as User & { collection: 'users' }) : null
}

/**
 * Who may see drafts in this request. The draft mode cookie alone is not enough: the login is checked again,
 * so signing out (or a copied cookie) shows the public site.
 */
export const previewUser = cache(async () =>
  (await draftMode()).isEnabled ? contentUser(await headers()) : null,
)
