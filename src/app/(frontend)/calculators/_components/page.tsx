import type { ReactNode } from 'react'
import { Accordion } from '@/components/ui/Accordion'
import { PageHead } from '@/components/site/PageHead'
import { Container, Section } from '@/components/ui/Section'
import { SiteLink } from '@/components/ui/SiteLink'
import { enabledCalculators } from '@/lib/calculators/enabled'
import { loanPresets } from '@/lib/calculators/inputs'
import { getCalculators, getProducts } from '@/lib/data'
import { oldestDate, RateNote } from '@/components/ui/RateNote'
import { notFound } from 'next/navigation'

/** The panel's settings for a calculator page, or a 404 when it is switched off. */
export async function loadCalculator<K extends 'emi' | 'eligibility' | 'balanceTransfer'>(key: K) {
  const [calc, products] = await Promise.all([getCalculators(), getProducts()])
  const settings = calc[key]
  if (settings?.enabled === false) notFound()
  const loans = loanPresets(products)
  return { calc, settings, loans, asOf: oldestDate(loans.map((l) => l.asOf)) }
}

export function ToolList({ tools }: { tools: ReturnType<typeof enabledCalculators> }) {
  return (
    <ul className="border-t-2 border-deep">
      {tools.map((t) => (
        <li key={t.href} className="relative border-b border-rule py-4">
          <h3>
            <SiteLink href={t.href} className="link text-lead font-bold after:absolute after:inset-0">
              {t.title}
            </SiteLink>
          </h3>
          <p className="mt-0.5 text-muted">{t.text}</p>
        </li>
      ))}
    </ul>
  )
}

export async function CalculatorPage({
  path,
  title,
  intro,
  children,
  explainHeading,
  explain,
  asOf,
  faqs,
}: {
  path: string
  title: string
  intro: string
  children: ReactNode
  explainHeading: string
  explain: ReactNode
  /** Date of the rates, for the note under the worked example. */
  asOf: string | null
  faqs: { q: string; a: string }[]
}) {
  const others = enabledCalculators(await getCalculators()).filter((c) => c.href !== path)
  return (
    <>
      <PageHead
        crumbs={[
          { label: 'Calculators', href: '/calculators' },
          { label: title, href: path },
        ]}
        title={title}
        lead={intro}
        className="max-lg:pb-5"
      />
      {/* On phones the strip with the result joins the head, so there is no gap between them. */}
      <Container className="pb-14 lg:pb-20 lg:pt-14">{children}</Container>
      <Section heading={explainHeading} tone="wash" layout="aside">
        <div className="prose max-w-[68ch]">{explain}</div>
        <RateNote asOf={asOf} className="mt-6 max-w-[68ch]">
          Rates in the worked example are examples; yours may be higher.
        </RateNote>
      </Section>
      <Section heading="Questions people ask" layout="aside">
        <Accordion items={faqs.map((f) => ({ id: f.q, title: f.q, content: f.a }))} />
        {others.length > 0 && (
          <div className="mt-12">
            <h2 className="mb-4 text-title font-bold">Other calculators</h2>
            <ToolList tools={others} />
          </div>
        )}
      </Section>
    </>
  )
}

export const Formula = ({ children }: { children: ReactNode }) => (
  <p className="figures border-y-2 border-deep bg-paper px-3 py-3 font-semibold break-words text-deep">{children}</p>
)
