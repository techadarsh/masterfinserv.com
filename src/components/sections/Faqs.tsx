import { Accordion } from '@/components/ui/Accordion'
import { Section } from '@/components/ui/Section'
import { SiteLink } from '@/components/ui/SiteLink'
import { getFaqs, type HomeSectionOf } from '@/lib/data'

export async function Faqs({ section }: { section: HomeSectionOf<'faqs'> }) {
  const faqs = await getFaqs({ home: true })
  if (!faqs.length) return null
  return (
    <Section heading={section.heading} body={section.body} layout="aside" className="border-t border-rule">
      <Accordion items={faqs.map((f) => ({ id: f.id, title: f.question, content: f.answer }))} />
      {section.linkLabel && section.href && (
        <SiteLink href={section.href} className="link tap mt-4">
          {section.linkLabel}
        </SiteLink>
      )}
    </Section>
  )
}
