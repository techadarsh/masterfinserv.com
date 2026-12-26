import { Guilloche } from '@/components/brand/Guilloche'
import { contactLinks } from '@/components/site/contact'
import { LinkButton } from '@/components/ui/Button'
import { Container } from '@/components/ui/Section'
import { getActiveOffers, getProducts, getSettings, type HomeSectionOf } from '@/lib/data'
import { FillSentence, type SentenceLoan } from './FillSentence'
import { OfferStrip, type StripOffer } from './OfferStrip'

export async function Hero({ section }: { section: HomeSectionOf<'hero'> }) {
  const [products, settings, offers] = await Promise.all([getProducts(), getSettings(), getActiveOffers()])
  const loans = products.flatMap((p): SentenceLoan[] => {
    const start = p.calculatorDefaults
    if (!start?.amount || !start.rate || !start.months) return []
    const minYears = Math.max(1, Math.ceil((p.tenureMinMonths ?? 12) / 12))
    const maxYears = Math.max(minYears, Math.floor((p.tenureMaxMonths ?? 360) / 12))
    const years = Math.min(maxYears, Math.max(minYears, Math.round(start.months / 12)))
    return [{ slug: p.slug, name: p.name, amount: start.amount, rate: start.rate, rateMin: p.rateMin, rateMax: p.rateMax, years, minYears, maxYears, asOf: p.ratesAsOf ?? null }]
  })
  const { whatsapp } = contactLinks(settings)
  const ctaLabel = section.ctaLabel || 'Check eligibility'
  const strip = offers.map((o): StripOffer => {
    const question = `Hello, I saw this offer: ${o.title}. Can you check if my loan qualifies?`
    return {
      id: o.id,
      title: o.title,
      badge: o.badge ?? '',
      terms: o.terms,
      askLabel: o.ctaLabel || 'Ask if your loan qualifies',
      ask: whatsapp ? `${whatsapp.split('?')[0]}?text=${encodeURIComponent(question)}` : o.loanProduct ? `/apply?loan=${o.loanProduct.slug}` : '/apply',
    }
  })
  return (
    <section className="relative overflow-hidden bg-wash">
      {strip.length > 0 && <OfferStrip offers={strip} />}
      <Guilloche
        draw
        className="pointer-events-none absolute -right-60 top-44 size-[28rem] text-ink/30 sm:-right-72 sm:top-1/2 sm:size-[36rem] sm:-translate-y-1/2 lg:-right-60 lg:size-[54rem]"
      />
      <Container className="relative pb-12 pt-6 sm:pt-12 lg:pb-20 lg:pt-14">
        <div className="max-w-[58rem]">
          <h1 className="text-title font-bold sm:text-[1.625rem]">{section.heading || settings.business.tagline}</h1>
          {section.body && <p className="mt-2 max-w-[62ch] text-text sm:text-lead">{section.body}</p>}
          <div className="mt-7 lg:mt-10">
            {loans.length ? (
              <FillSentence
                loans={loans}
                sentence={section.sentence || 'I need a [loan] of [amount] for [years]'}
                ctaLabel={ctaLabel}
                whatsappLabel={section.secondaryCtaLabel}
                whatsapp={whatsapp}
                note={section.note}
              />
            ) : (
              <LinkButton href="/apply">{ctaLabel}</LinkButton>
            )}
          </div>
        </div>
      </Container>
    </section>
  )
}
