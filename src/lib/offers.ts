export type OfferState = 'draft' | 'scheduled' | 'live' | 'expired'

export const OFFER_STATE_LABELS: Record<OfferState, string> = { draft: 'Draft', scheduled: 'Scheduled', live: 'Live', expired: 'Expired' }

type OfferLike = {
  _status?: string | null
  startsAt?: string | Date | null
  endsAt?: string | Date | null
}

/** Active = published, started, not ended. An empty start or end date means no limit on that side. */
export const offerState = (offer: OfferLike, now: Date = new Date()): OfferState => {
  if (offer._status !== 'published') return 'draft'
  if (offer.endsAt && new Date(offer.endsAt) <= now) return 'expired'
  if (offer.startsAt && new Date(offer.startsAt) > now) return 'scheduled'
  return 'live'
}
