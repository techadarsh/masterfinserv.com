import config from '@payload-config'
import { getPayload } from 'payload'
import { documentsHealth } from '@/lib/documents/retention'
import { safeError } from '@/lib/safe-error'

export const dynamic = 'force-dynamic'

/**
 * 200 when the app can reach its database, 503 otherwise. Says nothing about versions or errors.
 * `documents` is "attention" when customers' papers were not deleted on time or files are missing on the disk, and "off"
 * without DOCUMENTS_KEY. That stays a 200: it needs a person, and restarting or rolling back would not help.
 */
export async function GET() {
  try {
    const payload = await getPayload({ config })
    await payload.count({ collection: 'users', overrideAccess: true })
    return Response.json({ status: 'ok', documents: await documentsHealth(payload) }, { headers: { 'Cache-Control': 'no-store' } })
  } catch (error) {
    console.error('Health check failed', safeError(error))
    return Response.json({ status: 'error' }, { status: 503, headers: { 'Cache-Control': 'no-store' } })
  }
}
