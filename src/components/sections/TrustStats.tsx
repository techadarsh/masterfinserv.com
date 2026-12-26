import { Container } from '@/components/ui/Section'
import { getSettings, type HomeSectionOf } from '@/lib/data'

export async function TrustStats({ section }: { section: HomeSectionOf<'trustStats'> }) {
  const { stats } = await getSettings()
  if (!stats?.length) return null
  return (
    <section className="border-b border-rule py-9 lg:py-11">
      <Container className="grid gap-x-12 gap-y-6 lg:grid-cols-[3fr_9fr] lg:items-center">
        <div>
          {section.heading && <h2 className="text-title font-bold">{section.heading}</h2>}
          {section.body && <p className="mt-1 text-muted">{section.body}</p>}
        </div>
        <dl className="grid gap-x-10 sm:grid-cols-2 lg:grid-cols-none lg:gap-x-0 lg:auto-cols-auto lg:justify-between lg:grid-flow-col">
          {stats.map((s) => (
            <div
              key={s.id ?? s.label}
              className="flex flex-row-reverse items-baseline justify-between gap-4 border-t border-rule py-2.5 lg:block lg:border-l lg:border-t-0 lg:py-1 lg:px-5"
            >
              <dt className="text-muted lg:hidden">{s.label}</dt>
              <dd className="display figures whitespace-nowrap text-[1.5rem] leading-tight text-ink xl:text-[1.75rem]">{s.value}</dd>
              <dd aria-hidden="true" className="text-muted max-lg:hidden">
                {s.label}
              </dd>
            </div>
          ))}
        </dl>
      </Container>
    </section>
  )
}
