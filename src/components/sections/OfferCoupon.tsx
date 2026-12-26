import { Guilloche } from '@/components/brand/Guilloche'
import { LinkButton } from '@/components/ui/Button'
import type { OfferView } from '@/lib/data'
import { formatDate, inSentence } from '@/lib/format'

/** A coupon with a printed stub. The conditions are always on the coupon itself. Also for /offers and loan pages. */
export function OfferCoupon({ offer }: { offer: OfferView }) {
  const loan = offer.loanProduct
  return (
    <article className="grid overflow-hidden rounded-panel border-2 border-deep bg-paper md:grid-cols-[minmax(13rem,3fr)_9fr]">
      <div className="relative isolate flex min-h-24 items-end overflow-hidden bg-marigold p-5 text-deep md:min-h-52">
        <Guilloche className="absolute -right-24 -top-24 -z-10 size-80 text-deep/45 md:-left-20 md:top-1/2 md:size-[26rem] md:-translate-y-1/2" />
        <p className="display bg-marigold pr-3 pt-1 text-title">{offer.badge || 'Offer'}</p>
      </div>
      <div className="border-dashed border-deep p-5 max-md:border-t-2 sm:p-7 md:border-l-2">
        <h3 className="display text-[1.5rem] leading-tight">{offer.title}</h3>
        <p className="mt-2 max-w-[62ch]">{offer.summary}</p>
        <p className="mt-2 text-small text-muted">
          {[
            loan && `For ${inSentence(loan.name)}.`,
            offer.lender && `From ${offer.lender.name}.`,
            offer.endsAt ? `Ends on ${formatDate(offer.endsAt)}.` : '',
          ]
            .filter(Boolean)
            .join(' ')}
        </p>
        <details className="accordion mt-2">
          <summary className="tap gap-2.5 font-semibold text-ink">
            <svg viewBox="0 0 16 16" className="sign size-3.5" aria-hidden="true">
              <path d="M8 1v14M1 8h14" stroke="currentColor" strokeWidth="2.2" />
            </svg>
            Read the conditions
          </summary>
          <p className="max-w-[68ch] whitespace-pre-line pb-3 text-small">{offer.terms}</p>
        </details>
        <LinkButton href={loan ? `/apply?loan=${loan.slug}` : '/apply'} variant="secondary" className="mt-3">
          {offer.ctaLabel || 'Ask about this offer'}
        </LinkButton>
      </div>
    </article>
  )
}
