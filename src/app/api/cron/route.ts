import config from '@payload-config'
import { revalidateTag } from 'next/cache'
import { getPayload } from 'payload'
import { isCronRequest } from '@/lib/cron'
import { sweepDocuments } from '@/lib/documents/retention'
import { deleteOldLeads } from '@/lib/leads/retention'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

/**
 * GET /api/cron               publishes and unpublishes whatever is due, and deletes leads and papers past their keeping time
 * GET /api/cron?task=refresh  empties the website cache (the seed calls this)
 * GET /api/cron?task=documents  deletes customers' papers that are due now, without waiting for the next quarter of an hour
 * Needs `Authorization: Bearer <CRON_SECRET>`; refuses everyone when the secret is not set.
 */
export async function GET(request: Request) {
  if (!isCronRequest(request.headers)) return Response.json({ message: 'Unauthorized' }, { status: 401 })
  const payload = await getPayload({ config })

  const task = new URL(request.url).searchParams.get('task')
  if (task === 'documents') return Response.json({ documents: await sweepDocuments(payload, { force: true }) })
  if (task === 'refresh') {
    const tags = [...payload.config.collections, ...payload.config.globals].map((c) => c.slug)
    for (const tag of tags) revalidateTag(tag, { expire: 0 })
    return Response.json({ refreshed: tags.length })
  }

  // First, so that a broken publishing job cannot stop it. Its own failures are kept for /api/health and stop nothing.
  await sweepDocuments(payload).catch((error) => payload.logger.error({ err: error, msg: 'Documents: the clean-up did not run' }))
  const result = await payload.jobs.run({ allQueues: true, limit: 50, overrideAccess: true })
  await deleteOldLeads(payload)
  return Response.json({ ran: Object.keys(result.jobStatus ?? {}).length })
}
