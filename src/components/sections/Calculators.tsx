import { LinkButton } from '@/components/ui/Button'
import { RateNote } from '@/components/ui/RateNote'
import { RuledTable } from '@/components/ui/RuledTable'
import { Section } from '@/components/ui/Section'
import { SiteLink } from '@/components/ui/SiteLink'
import { getCalculators, getProducts, type HomeSectionOf } from '@/lib/data'
import { loanSummary } from '@/lib/calculators'
import { formatINR, formatLakhCrore, formatMonths, formatPercent, startingRateNote } from '@/lib/format'

/** Shows one real sum, what a longer loan costs, and leads on to the calculators. */
export async function Calculators({ section }: { section: HomeSectionOf<'calculators'> }) {
  const [calc, products] = await Promise.all([getCalculators(), getProducts()])
  const tools = [
    calc.emi?.enabled && { href: '/calculators/emi', title: 'EMI calculator', text: 'Monthly payment and total interest for any amount.' },
    calc.eligibility?.enabled && { href: '/calculators/eligibility', title: 'Eligibility calculator', text: 'A rough idea of how much your income can support.' },
    calc.balanceTransfer?.enabled && { href: '/calculators/balance-transfer', title: 'Balance transfer calculator', text: 'What is left of the saving after all charges.' },
  ].filter((t) => !!t)
  if (!tools.length) return null

  const amount = calc.emi?.amount?.default
  const rate = calc.emi?.rate?.default
  const start = calc.emi?.months?.default
  const periods = start
    ? [start - 24, start - 12, start, start + 12].filter((m) => m >= 12 && m >= calc.emi.months.min && m <= calc.emi.months.max)
    : []
  const starting = rate ? startingRateNote(rate, products.find((p) => p.slug === 'personal-loan')) : ''
  return (
    <Section heading={section.heading} body={section.body} tone="wash">
      <div className="grid gap-10 lg:grid-cols-[7fr_5fr] lg:gap-16">
        {calc.emi?.enabled && amount && rate && periods.length > 1 ? (
          <div>
            <RuledTable
              caption={`The same loan of ${formatLakhCrore(amount)}, repaid over more or fewer years`}
              showCaption
              head={['Time to repay', 'EMI a month', 'Total interest']}
              numeric={[1, 2]}
              rows={periods.map((m) => {
                const sum = loanSummary(amount, rate, m)
                return [formatMonths(m), formatINR(Math.round(sum.emi)), formatINR(Math.round(sum.totalInterest))]
              })}
              className="[&_tr]:border-line/50"
            />
            <RateNote asOf={calc.updatedAt} className="mt-4">
              {starting || `Assumes ${formatPercent(rate)} a year.`} {calc.emi.disclaimer}
            </RateNote>
          </div>
        ) : null}
        <ul className="border-t-2 border-deep lg:self-start">
          {tools.map((t) => (
            <li key={t.href} className="relative border-b border-line/50 py-4">
              <h3>
                <SiteLink href={t.href} className="link text-lead font-bold after:absolute after:inset-0">
                  {t.title}
                </SiteLink>
              </h3>
              <p className="mt-0.5 text-muted">{t.text}</p>
            </li>
          ))}
        </ul>
      </div>
      {section.linkLabel && (
        <LinkButton href={section.href || '/calculators'} className="mt-8">
          {section.linkLabel}
        </LinkButton>
      )}
    </Section>
  )
}
