import type { Payload, Where } from 'payload'
import { has } from '@/access/roles'

export type TeamMember = { id: number; name: string }

/** People who can work on leads and may still sign in. */
const LEAD_TEAM: Where = { and: [{ role: { in: ['admin', 'staff'] } }, { active: { not_equals: false } }] }

/**
 * Names for the "Given to" list. The `users` collection itself stays closed to staff, so this is the one place that
 * reads it for them, and it lets out nothing but id and name.
 */
export async function teamMembers(payload: Payload, asker: unknown): Promise<TeamMember[]> {
  if (!has(asker, 'admin', 'staff')) return []
  const { docs } = await payload.find({
    collection: 'users', where: LEAD_TEAM, select: { name: true }, sort: 'name', depth: 0, limit: 200, pagination: false, overrideAccess: true,
  })
  return docs.map(({ id, name }) => ({ id, name }))
}
