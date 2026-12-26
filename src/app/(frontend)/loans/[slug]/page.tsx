import type { Metadata } from 'next'
import { redirectOrNotFound } from '@/lib/redirect-or-404'
import type { ReactNode } from 'react'
import { PageText } from '@/components/content/PageText'
import { EmiEstimate, type Range } from '@/components/loans/EmiEstimate'
import { EnquiryPanel } from '@/components/sections/EnquiryPanel'
import { OfferCoupon } from '@/components/sections/OfferCoupon'
import { PostList } from '@/components/sections/PostList'
import { ProcessSteps } from '@/components/sections/Process'
import { LoanRows } from '@/components/sections/Products'
import { contactLinks } from '@/components/site/contact'
import { PageHead } from '@/components/site/PageHead'
import { Accordion } from '@/components/ui/Accordion'
import { LinkButton } from '@/components/ui/Button'
import { ChatIcon } from '@/components/ui/icons'
import { textOf } from '@/components/ui/Prose'
import { oldestDate, RateNote } from '@/components/ui/RateNote'
import { RuledTable } from '@/components/ui/RuledTable'
import { Container } from '@/components/ui/Section'
import { SiteLink } from '@/components/ui/SiteLink'
import {
  getActiveOffers,
  getCalculators,
  getHome,
  getProduct,
  getProductPosts,
  getSettings,
  type HomeSectionOf,
  type ProductDetail,
} from '@/lib/data'
import { formatLakhCrore, formatMonths, formatRateRange } from '@/lib/format'
import { offerFits } from '@/lib/offers'
import { buildMetadata } from '@/lib/seo'
import type { Calculator } from '@/payload-types'

export async function generateMetadata({ params }: PageProps<'/loans/[slug]'>): Promise<Metadata> {
  const { slug } = await params
  const p = await getProduct(slug)
  if (!p) return {}
  return buildMetadata({ path: `/loans/${p.slug}`, title: p.name, description: p.shortDescription, meta: p.meta })
}

/** "₹50,000 to ₹10 lakh", or whichever end is filled in. */
const span = (min: number | null | undefined, max: number | null | undefined, say: (n: number) => string) =>
  min && max ? `${say(min)} to ${say(max)}` : max ? `Up to ${say(max)}` : min ? `From ${say(min)}` : ''

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n))

/** The calculator's limits, narrowed to what this loan allows. Null when the loan has no starting figures. */
function emiRanges(p: ProductDetail, calc: Calculator): { amount: Range; rate: Range; months: Range } | null {
  const start = p.calculatorDefaults
  if (!start?.amount || !start.rate || !start.months) return null
  const range = (value: number, limits: { min: number; max: number; step?: number | null }, low?: number | null, high?: number | null) => {
    const min = low || Math.min(limits.min, value)
    const max = Math.max(min, high || Math.max(limits.max, value))
    return { min, max, step: limits.step || 1, start: clamp(value, min, max) }
  }
  return {
    amount: range(start.amount, calc.emi.amount, p.amountMin, p.amountMax),
    rate: range(start.rate, calc.emi.rate),
    months: range(start.months, calc.emi.months, p.tenureMinMonths, p.tenureMaxMonths),
  }
}

/** Ruled lines. The last one is left to the line under the section, or there would be two. */
const Lines = ({ items, topRule = true }: { items: string[]; topRule?: boolean }) => (
  <ul className={topRule ? 'border-t border-rule' : ''}>
    {items.map((item) => (
      <li key={item} className="border-b border-rule py-3 last:border-b-0 last:pb-0">
        {item}
      </li>
    ))}
  </ul>
)

export default async function LoanPage({ params }: PageProps<'/loans/[slug]'>) {
  const { slug } = await params
  const p = await getProduct(slug)
  if (!p) return redirectOrNotFound(`/loans/${slug}`)
  const [settings, calc, home, allOffers, posts] = await Promise.all([
    getSettings(),
    getCalculators(),
    getHome(),
    getActiveOffers(),
    getProductPosts(p.slug),
  ])

  const { whatsapp } = contactLinks(settings)
  const rate = formatRateRange(p.rateMin, p.rateMax)
  const figures = [
    ['Interest rate a year', rate],
    ['Loan amount', span(p.amountMin, p.amountMax, formatLakhCrore)],
    ['Time to repay', span(p.tenureMinMonths, p.tenureMaxMonths, formatMonths)],
    ['Time it usually takes', p.typicalTime ?? ''],
  ].filter(([, value]) => value)
  const ranges = emiRanges(p, calc)
  const eligibility = p.eligibility ?? []
  const documents = [
    { heading: 'Salaried', items: p.documentsSalaried ?? [] },
    { heading: 'Self-employed', items: p.documentsSelfEmployed ?? [] },
  ].filter((d) => d.items.length)
  const offers = allOffers.filter((o) => offerFits(o, p))
  const process = home.sections.find((s): s is HomeSectionOf<'process'> => s.blockType === 'process')
  const steps = process?.steps ?? []
  const faqs = p.faqs ?? []

  const sections: { id: string; nav: string; heading?: string; body: ReactNode }[] = []
  if (ranges)
    sections.push({
      id: 'emi',
      nav: 'EMI estimate',
      heading: 'What would the EMI be?',
      body: (
        <>
          <EmiEstimate key={p.slug} {...ranges} loan={{ name: p.name, rateMin: p.rateMin, rateMax: p.rateMax }} />
          <RateNote asOf={p.ratesAsOf} className="mt-4">
            {calc.emi.disclaimer}
          </RateNote>
          {calc.emi.enabled && (
            <SiteLink href="/calculators/emi" className="link tap">
              Open the full EMI calculator
            </SiteLink>
          )}
        </>
      ),
    })
  if (eligibility.length)
    sections.push({ id: 'who-can-apply', nav: 'Who can apply', heading: 'Who can apply', body: <Lines items={eligibility} /> })
  if (documents.length)
    sections.push({
      id: 'documents',
      nav: 'Documents',
      heading: 'Documents to keep ready',
      body: (
        <>
          <div className="grid gap-8 md:grid-cols-2">
            {documents.map((d) => (
              <div key={d.heading}>
                <h3 className="border-b-2 border-deep pb-2 text-title font-bold">{d.heading}</h3>
                <Lines items={d.items} topRule={false} />
              </div>
            ))}
          </div>
          <p className="mt-5 text-small text-muted">The lender can ask for more.</p>
        </>
      ),
    })
  if (rate || p.feesNote) {
    const rows = [
      rate && ['Interest rate a year', rate],
      p.feesNote && ['Fees and charges', p.feesNote],
    ].filter((r): r is string[] => !!r)
    sections.push({
      id: 'rates-and-charges',
      nav: rate ? 'Rates and charges' : 'Fees and charges',
      heading: rate ? 'Rates and charges' : 'Fees and charges',
      body: (
        <>
          <RuledTable caption={`${p.name}: rates and charges`} rows={rows} stack className="sm:[&_th]:w-52" />
          {p.rateNote && <p className="mt-3 text-small text-muted">{p.rateNote}</p>}
          {rate && <RateNote asOf={p.ratesAsOf} className="mt-2" />}
        </>
      ),
    })
  }
  if (p.intro?.root?.children?.length)
    sections.push({
      id: 'about-this-loan',
      nav: 'About this loan',
      body: (
        <>
          <PageText value={p.intro} />
          {/\d%/.test(textOf(p.intro.root)) && (
            <RateNote asOf={p.ratesAsOf} className="mt-5 max-w-[68ch]">
              EMI examples assume the rate stated with them.
            </RateNote>
          )}
        </>
      ),
    })
  if (offers.length)
    sections.push({
      id: 'offers',
      nav: 'Offers',
      heading: 'Current offers',
      body: (
        <div className="grid gap-5">
          {offers.map((o) => (
            <OfferCoupon key={o.id} offer={o} />
          ))}
        </div>
      ),
    })
  if (steps.length)
    sections.push({
      id: 'how-it-works',
      nav: 'How it works',
      heading: process?.heading || 'How it works',
      body: <ProcessSteps steps={steps} column />,
    })
  if (faqs.length)
    sections.push({
      id: 'questions',
      nav: 'Questions',
      heading: 'Common questions',
      body: (
        <>
          <Accordion className="[&>:last-child]:border-b-0" items={faqs.map((f, i) => ({ id: f.id ?? i, title: f.q, content: f.a }))} />
          {faqs.some((f) => /\d%/.test(f.a)) && <RateNote asOf={p.ratesAsOf} className="mt-4" />}
        </>
      ),
    })
  if (p.relatedProducts.length)
    sections.push({
      id: 'related-loans',
      nav: 'Related loans',
      heading: 'Related loans',
      body: (
        <>
          <LoanRows loans={p.relatedProducts} />
          {p.relatedProducts.some((r) => r.rateMin != null || r.rateMax != null) && (
            <RateNote asOf={oldestDate(p.relatedProducts.map((r) => r.ratesAsOf))} className="mt-4" />
          )}
        </>
      ),
    })
  if (posts.length) sections.push({ id: 'guides', nav: 'Guides', heading: 'Guides to read', body: <PostList posts={posts} /> })

  return (
    <>
      <PageHead
        crumbs={[
          { label: 'Loans', href: '/loans' },
          { label: p.name, href: `/loans/${p.slug}` },
        ]}
        title={p.name}
        lead={[
          p.shortDescription,
          'We help you apply to banks and NBFCs across India and charge you no fee. The lender decides approval and terms.',
        ]
          .filter(Boolean)
          .join(' ')}
      >
        {figures.length > 0 && (
          <dl className="figures mt-7 grid border-t-2 border-deep sm:grid-cols-2 sm:gap-x-8 lg:grid-cols-[repeat(3,auto)_1fr]">
            {figures.map(([label, value]) => (
              <div key={label} className="border-b border-line/50 py-3 lg:border-b-0">
                <dt className="text-small text-muted">{label}</dt>
                <dd className={label === 'Time it usually takes' ? 'max-w-[44ch]' : 'text-title font-bold text-deep'}>{value}</dd>
              </div>
            ))}
          </dl>
        )}
        {rate && <RateNote asOf={p.ratesAsOf} className="mt-3" />}
        <div className="mt-6 flex flex-wrap gap-3">
          <LinkButton href={`/apply?loan=${p.slug}`} className="max-sm:w-full">
            Check eligibility
          </LinkButton>
          {whatsapp && (
            <LinkButton
              variant="whatsapp"
              className="max-sm:w-full"
              href={`${whatsapp.split('?')[0]}?text=${encodeURIComponent(`Hello, I want to ask about this loan: ${p.name}.`)}`}
            >
              <ChatIcon /> Ask on WhatsApp
            </LinkButton>
          )}
        </div>
      </PageHead>

      <Container className="grid items-start gap-x-14 py-6 lg:grid-cols-[13rem_minmax(0,1fr)] lg:py-12">
        <nav aria-label="On this page" className="sticky top-28 hidden lg:block">
          <ul className="border-t-2 border-deep">
            {[...sections, { id: 'enquiry', nav: 'Ask about this loan' }].map((s) => (
              <li key={s.id} className="border-b border-rule">
                <a href={`#${s.id}`} className="tap w-full font-semibold text-ink underline-offset-4 hover:underline">
                  {s.nav}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <div className="min-w-0 lg:col-start-2">
          {sections.map((s) => (
            <section key={s.id} id={s.id} className="border-b border-rule py-9 first:pt-4 last:border-b-0 lg:py-12 lg:first:pt-0">
              {s.heading && <h2 className="display mb-5 text-[1.625rem] leading-tight lg:text-[2rem]">{s.heading}</h2>}
              {s.body}
            </section>
          ))}
        </div>
      </Container>

      <EnquiryPanel heading="Ask about this loan" body="We call you, explain the documents and follow the file with you." prefill={{ loan: p.slug }} />
    </>
  )
}
