import type { Payload } from 'payload'
import { MIN_PASSWORD } from '@/collections/Users'

export type AdminResult = 'created' | 'present' | 'no-login' | 'not-set' | 'short'

/**
 * Makes the first admin, never a second one: a later seed must not bring back a login that the owner renamed or
 * deleted, with the old password from .env. `force` makes it anyway, for an owner who is locked out.
 */
export async function ensureAdmin(payload: Payload, env: Record<string, string | undefined>, force = false): Promise<AdminResult> {
  const email = env.ADMIN_EMAIL?.trim().toLowerCase()
  const password = env.ADMIN_PASSWORD
  const count = async (where: Parameters<Payload['count']>[0]['where']) => (await payload.count({ collection: 'users', where })).totalDocs
  const admins = await count({ and: [{ role: { equals: 'admin' } }, { active: { not_equals: false } }] })
  if (!email || !password) return admins ? 'not-set' : 'no-login'
  if ((admins && !force) || (await count({ email: { equals: email } }))) return 'present'
  if (password.length < MIN_PASSWORD) return 'short'
  await payload.create({
    collection: 'users',
    data: { email, password, name: env.ADMIN_NAME || 'Admin', role: 'admin' },
    context: { disableRevalidate: true },
  })
  return 'created'
}
