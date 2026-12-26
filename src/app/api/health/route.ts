import config from '@payload-config'
import { getPayload } from 'payload'
import { safeError } from '@/lib/safe-error'

export const dynamic = 'force-dynamic'

/** 200 when the app can reach its database, 503 otherwise. Says nothing about versions or errors. */
export async function GET() {
  try {
    const payload = await getPayload({ config })
    await payload.count({ collection: 'users', overrideAccess: true })
    return Response.json({ status: 'ok' }, { headers: { 'Cache-Control': 'no-store' } })
  } catch (error) {
    console.error('Health check failed', safeError(error))
    return Response.json({ status: 'error' }, { status: 503, headers: { 'Cache-Control': 'no-store' } })
  }
}
