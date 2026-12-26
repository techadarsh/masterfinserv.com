import { LinkButton } from '@/components/ui/Button'
import { oldestDate, RateNote } from '@/components/ui/RateNote'
import { Section } from '@/components/ui/Section'
import { SiteLink } from '@/components/ui/SiteLink'
import { getFeaturedProducts, getProducts, type HomeSectionOf, type ProductSummary } from '@/lib/data'
import { formatLakhCrore, formatMonths, formatRateRange } from '@/lib/format'

const upTo = (text: string) => (text ? `Up to ${text}` : 'Depends on the lender')

/** Passbook lines, one for each loan type, so the figures can be compared down the page. Also for /loans and loan pages. */
export function LoanRows({ loans }: { loans: ProductSummary[] }) {
  return (
    <ul className="border-t-2 border-deep">
      {loans.map((p) => (
        <li
          key={p.id}
          className="group relative grid gap-x-8 gap-y-3 border-b border-rule py-6 transition-colors duration-150 hover:bg-wash lg:grid-cols-[5fr_7fr] lg:items-center lg:py-7"
        >
          <div>
            <h3 className="display text-[1.5rem] leading-tight lg:text-[1.75rem]">
              {/* The whole line can be tapped. */}
              <SiteLink
                href={`/loans/${p.slug}`}
                className="decoration-2 underline-offset-4 after:absolute after:inset-0 group-hover:underline"
              >
                {p.name}
              </SiteLink>
            </h3>
            {p.shortDescription && <p className="mt-1 text-muted">{p.shortDescription}</p>}
          </div>
          {p.rateMin != null || p.rateMax != null || p.amountMax || p.tenureMaxMonths ? (
            <dl className="figures grid gap-x-6 gap-y-1 sm:grid-cols-3">
              {[
                ['Interest rate a year', formatRateRange(p.rateMin, p.rateMax) || 'Set by the lender'],
                ['Amount', upTo(p.amountMax ? formatLakhCrore(p.amountMax) : '')],
                ['Time to repay', upTo(p.tenureMaxMonths ? formatMonths(p.tenureMaxMonths) : '')],
              ].map(([label, value]) => (
                <div key={label} className="flex justify-between gap-4 sm:block">
                  <dt className="text-small text-muted">{label}</dt>
                  <dd className="font-semibold text-deep max-sm:text-right">{value}</dd>
                </div>
              ))}
            </dl>
          ) : (
            <p className="text-muted">The lender sets the limit and charges.</p>
          )}
        </li>
      ))}
    </ul>
  )
}

/** A passbook page: one line for each loan type. */
export async function Products({ section }: { section: HomeSectionOf<'products'> }) {
  const [all, featured] = await Promise.all([getProducts(), getFeaturedProducts()])
  const picked = (section.products ?? []).flatMap((p) => all.filter((a) => typeof p === 'object' && a.id === p.id))
  const main: ProductSummary[] = picked.length ? picked : featured
  if (!main.length) return null
  const others = all.filter((p) => !main.some((m) => m.id === p.id))
  return (
    <Section heading={section.heading} body={section.body}>
      <LoanRows loans={main} />
      <RateNote asOf={oldestDate(main.map((p) => p.ratesAsOf))} className="mt-4" />
      {others.length > 0 && (
        <div className="mt-8 lg:mt-10">
          <h3 className="font-bold">We also help with</h3>
          <ul className="mt-1 flex flex-wrap gap-x-7">
            {others.map((p) => (
              <li key={p.id}>
                <SiteLink href={`/loans/${p.slug}`} className="link tap">
                  {p.name}
                </SiteLink>
              </li>
            ))}
          </ul>
        </div>
      )}
      {section.linkLabel && (
        <LinkButton href={section.href || '/loans'} variant="secondary" className="mt-7">
          {section.linkLabel}
        </LinkButton>
      )}
    </Section>
  )
}
