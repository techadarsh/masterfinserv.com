import { Section } from '@/components/ui/Section'
import type { HomeSectionOf } from '@/lib/data'

export function WhyUs({ section }: { section: HomeSectionOf<'whyUs'> }) {
  const points = section.points ?? []
  if (!points.length) return null
  return (
    <Section heading={section.heading} body={section.body} tone="deep" layout="aside">
      <dl>
        {points.map((p, i) => (
          <div
            key={p.id ?? i}
            className="grid gap-x-8 gap-y-1 border-t border-white/35 py-5 last:border-b sm:grid-cols-[5fr_7fr]"
          >
            <dt className="text-title font-bold">{p.title}</dt>
            {p.text && <dd>{p.text}</dd>}
          </div>
        ))}
      </dl>
    </Section>
  )
}
