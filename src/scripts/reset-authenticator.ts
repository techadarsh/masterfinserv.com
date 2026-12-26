/** Gives someone a new set-up code for the authenticator app. On the live server: deploy/server/reset-authenticator.sh. */
import config from '@payload-config'
import { getPayload } from 'payload'
import { has } from '@/access/roles'
import { documentsReady } from '@/lib/documents/crypto'
import { inTransaction } from '@/lib/documents/db'
import { record } from '@/lib/documents/log'
import { resetAuthenticator } from '@/lib/documents/stepup'

async function run(): Promise<string> {
  const email = process.argv.slice(2).find((a) => a.includes('@'))?.trim().toLowerCase()
  if (!email) throw new Error('Give the login email.')
  if (!documentsReady()) throw new Error('DOCUMENTS_KEY is not set, so there is nothing to reset.')
  const payload = await getPayload({ config })
  const { docs } = await payload.find({ collection: 'users', where: { email: { equals: email } }, depth: 0, limit: 1, overrideAccess: true })
  const user = docs[0]
  if (!user || !has(user, 'admin', 'staff')) throw new Error(`There is no admin or staff login with the email ${email}.`)
  const code = await inTransaction(payload, async (db) => {
    const fresh = await resetAuthenticator(db, Number(user.id))
    await record(db, { event: 'app_reset', actor: 'system', detail: `user ${user.id}` })
    return fresh
  })
  return `Set-up code for ${email}: ${code}\nIt works once, within 48 hours. Sign in, open a lead, press "See details and files" and type it there.`
}

try {
  console.log(await run())
  process.exit(0)
} catch (error) {
  console.error(`ERROR: ${error instanceof Error ? error.message : String(error)}`)
  process.exit(1)
}
