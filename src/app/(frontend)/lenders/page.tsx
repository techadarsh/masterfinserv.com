import type { Metadata } from 'next'
import { EnquiryPanel } from '@/components/sections/EnquiryPanel'
import { LenderGrid } from '@/components/sections/Lenders'
import { PageHead } from '@/components/site/PageHead'
import { Container } from '@/components/ui/Section'
import { getLenders } from '@/lib/data'
import { buildMetadata } from '@/lib/seo'

export const generateMetadata = (): Promise<Metadata> =>
  buildMetadata({
    path: '/lenders',
    title: 'Lenders we work with',
    description: 'Banks, small finance banks, housing finance companies and NBFCs we help you apply to.',
  })

const GROUPS = [
  ['bank', 'Banks'],
  ['sfb', 'Small finance banks'],
  ['hfc', 'Housing finance companies'],
  ['nbfc', 'Non-banking finance companies (NBFCs)'],
] as const

export default async function LendersPage() {
  const lenders = await getLenders()
  return (
    <>
      <PageHead
        crumbs={[{ label: 'Lenders', href: '/lenders' }]}
        title="Lenders we work with"
        lead="We are a loan facilitator, not a bank or NBFC. Which lender suits your file depends on your profile, city and loan type, and that lender decides."
      />
      <Container className="py-10 lg:py-16">
        {GROUPS.map(([type, heading]) => {
          const list = lenders.filter((l) => l.type === type)
          return list.length ? (
            <section key={type} className="mt-12 first:mt-0">
              <h2 className="display mb-5 text-title">{heading}</h2>
              <LenderGrid lenders={list} />
            </section>
          ) : null
        })}
        {lenders.length ? (
          <p className="mt-8 text-small text-muted">Names and logos belong to their owners.</p>
        ) : (
          <p className="text-lead">Tell us what you need below and we will name the lenders that fit.</p>
        )}
      </Container>
      <EnquiryPanel heading="Ask which lender fits" />
    </>
  )
}
