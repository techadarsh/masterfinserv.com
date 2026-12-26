import config from '@payload-config'
import { revalidateTag } from 'next/cache'
import { getPayload } from 'payload'
import { isCronRequest } from '@/lib/cron'
import { deleteOldLeads } from '@/lib/leads/retention'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

/**
 * GET /api/cron               publishes and unpublishes whatever is due, and deletes leads past their keeping time
 * GET /api/cron?task=refresh  empties the website cache (the seed calls this)
 * Needs `Authorization: Bearer <CRON_SECRET>`; refuses everyone when the secret is not set.
 */
export async function GET(request: Request) {
  if (!isCronRequest(request.headers)) return Response.json({ message: 'Unauthorized' }, { status: 401 })
  const payload = await getPayload({ config })

  if (new URL(request.url).searchParams.get('task') === 'refresh') {
    const tags = [...payload.config.collections, ...payload.config.globals].map((c) => c.slug)
    for (const tag of tags) revalidateTag(tag, { expire: 0 })
    return Response.json({ refreshed: tags.length })
  }

  const result = await payload.jobs.run({ allQueues: true, limit: 50, overrideAccess: true })
  await deleteOldLeads(payload)
  return Response.json({ ran: Object.keys(result.jobStatus ?? {}).length })
}
