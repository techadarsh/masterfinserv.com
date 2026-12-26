import { sql } from '@payloadcms/db-postgres'
import type { UIFieldServerProps } from 'payload'
import { has } from '@/access/roles'
import { documentsReady } from '@/lib/documents/crypto'
import { dbOf } from '@/lib/documents/db'
import { TeamAuthenticatorClient } from './TeamAuthenticatorClient'

/** On a team login: does this person have an authenticator app, and the button that gives them a new start. */
export async function TeamAuthenticator({ id, payload, user, data }: UIFieldServerProps) {
  if (!id || !has(user, 'admin') || !has({ ...data, active: true }, 'admin', 'staff') || !documentsReady()) return null
  const { rows } = await dbOf(payload).execute(sql`select 1 from authenticators where user_id = ${Number(id)} and confirmed_at is not null`)
  return <TeamAuthenticatorClient userId={Number(id)} setUp={rows.length > 0} self={Number(user?.id) === Number(id)} />
}
