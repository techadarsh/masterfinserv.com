import type { Offer } from '@/payload-types'

const WEEK = 7 * 24 * 60 * 60 * 1000

/** Seven days after the current end, or after today when the offer is already over. */
export const extendedEnd = (endsAt: string, now: Date): string =>
  new Date(Math.max(new Date(endsAt).getTime(), now.getTime()) + WEEK).toISOString()

/** True when someone saved changes to a published offer without publishing them. */
export const hasPendingDraft = (live: Offer, latest: Offer): boolean => live._status === 'published' && latest._status === 'draft'

/** The saved content without the parts Payload writes itself. */
export const copyForPublishing = (offer: Offer): Partial<Offer> => {
  const { id: _id, createdAt: _c, updatedAt: _u, _status: _s, liveStatus: _l, ...content } = offer
  return content
}
