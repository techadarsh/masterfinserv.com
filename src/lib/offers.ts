import { parseAmount } from './format'

export type OfferState = 'draft' | 'scheduled' | 'live' | 'expired'

export const OFFER_STATE_LABELS: Record<OfferState, string> = { draft: 'Draft', scheduled: 'Scheduled', live: 'Live', expired: 'Expired' }

type OfferLike = {
  _status?: string | null
  startsAt?: string | Date | null
  endsAt?: string | Date | null
}

/** Active = published, started, not ended. An empty start or end date means no limit on that side. */
/** "Zero fee on loans above ₹15 lakh" gives 1500000. Nothing in the title gives 0. */
export const offerFloor = (title: string): number => {
  const said = /\b(?:above|over|from)\s+((?:₹|rs\.?|inr)?\s*[\d.,]*\d\s*(?:thousand|lakhs?|lacs?|crores?|cr|k|l)?)\b/i.exec(title)?.[1]
  const amount = (said && parseAmount(said)) || 0
  // A small number is a rate or a count, as in "from 8.5%".
  return amount >= 1000 ? amount : 0
}

type LoanLike = { slug: string; amountMax?: number | null; calculatorDefaults?: { amount?: number | null } | null }

/**
 * Whether an offer belongs on the page of a loan type. An offer for one loan type shows there only. A general offer
 * shows where the loan can be large enough for it. With no upper limit on record, the usual amount of that loan
 * decides: 7 lakh for a car stays out of an offer above 15 lakh, 25 lakh for a balance transfer is in.
 * A credit card has no loan amount, so general offers never show there.
 */
export const offerFits = (offer: { title: string; loanProduct?: { slug: string } | null }, loan: LoanLike): boolean => {
  if (offer.loanProduct) return offer.loanProduct.slug === loan.slug
  const largest = loan.amountMax ?? loan.calculatorDefaults?.amount
  return !!largest && largest > offerFloor(offer.title)
}

export const offerState = (offer: OfferLike, now: Date = new Date()): OfferState => {
  if (offer._status !== 'published') return 'draft'
  if (offer.endsAt && new Date(offer.endsAt) <= now) return 'expired'
  if (offer.startsAt && new Date(offer.startsAt) > now) return 'scheduled'
  return 'live'
}
