import type { Payload } from 'payload'
import { RATE_WINDOW } from './enquiry'

/** The privacy policy promises this. Change both together. */
export const KEEP_MONTHS = 24

export const keepSince = (now: Date): string => {
  const since = new Date(now)
  since.setUTCMonth(since.getUTCMonth() - KEEP_MONTHS)
  return since.toISOString()
}

/**
 * Deletes leads that nobody has touched and that have not written for 24 months. A follow-up date in the future keeps
 * a lead, which is how the team holds on to one that a dispute or a lender agreement still needs.
 */
export async function deleteOldLeads(payload: Payload, now = new Date()): Promise<number> {
  const since = keepSince(now)
  const { docs, errors } = await payload.delete({
    collection: 'leads',
    where: {
      and: [
        { updatedAt: { less_than: since } },
        { or: [{ lastEnquiryAt: { exists: false } }, { lastEnquiryAt: { less_than: since } }] },
        { or: [{ followUpAt: { exists: false } }, { followUpAt: { less_than: now.toISOString() } }] },
      ],
    },
    depth: 0,
    overrideAccess: true,
  })
  await payload.db.deleteMany({
    collection: 'enquiry-attempts',
    where: { createdAt: { less_than: new Date(now.getTime() - RATE_WINDOW).toISOString() } },
  })
  if (docs.length) payload.logger.info(`Deleted ${docs.length} leads that were older than ${KEEP_MONTHS} months`)
  if (errors.length) payload.logger.error(`${errors.length} old leads could not be deleted`)
  return docs.length
}
