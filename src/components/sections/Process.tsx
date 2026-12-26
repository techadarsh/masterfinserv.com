import { Section } from '@/components/ui/Section'
import type { HomeSectionOf } from '@/lib/data'
import { cn } from '@/lib/cn'

type Step = NonNullable<HomeSectionOf<'process'>['steps']>[number]

/** The numbered line of steps. Across the page on wide screens; `column` keeps it running down, for a narrow column. */
export function ProcessSteps({ steps, column = false }: { steps: Step[]; column?: boolean }) {
  return (
    <ol className={cn('grid', !column && 'lg:auto-cols-fr lg:grid-flow-col lg:gap-8')}>
      {steps.map((s, i) => (
        <li
          key={s.id ?? i}
          className={cn('relative grid grid-cols-[3.25rem_1fr] gap-x-4 pb-8 last:pb-0', !column && 'lg:block lg:pb-0')}
        >
          {/* The line that joins this step to the next. */}
          {i < steps.length - 1 && (
            <span
              aria-hidden="true"
              className={cn(
                'absolute bottom-0 left-[1.625rem] top-13 w-0.5 bg-ink',
                !column && 'lg:bottom-auto lg:left-13 lg:right-[-2rem] lg:top-[1.5625rem] lg:h-0.5 lg:w-auto',
              )}
            />
          )}
          <span
            aria-hidden="true"
            className="display figures relative flex size-13 items-center justify-center border-2 border-ink bg-paper text-[1.5rem] text-ink"
          >
            {i + 1}
          </span>
          <div className={cn(!column && 'lg:mt-5')}>
            <h3 className={cn('text-title font-bold', column ? 'pt-2.5' : 'max-lg:pt-2.5')}>{s.title}</h3>
            {s.text && <p className="mt-1.5 text-muted">{s.text}</p>}
          </div>
        </li>
      ))}
    </ol>
  )
}

/** Numbered because it is a real order of events. */
export function Process({ section }: { section: HomeSectionOf<'process'> }) {
  const steps = section.steps ?? []
  if (!steps.length) return null
  return (
    <Section heading={section.heading} body={section.body} className="border-t border-rule">
      <ProcessSteps steps={steps} />
    </Section>
  )
}
