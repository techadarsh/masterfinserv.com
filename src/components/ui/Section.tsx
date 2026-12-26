import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'

export const Container = ({ className, children }: { className?: string; children: ReactNode }) => (
  <div className={cn('mx-auto w-full max-w-page px-4 sm:px-6 lg:px-8', className)}>{children}</div>
)

const tones = { paper: '', wash: 'bg-wash', deep: 'on-deep bg-deep text-white [&_h2]:text-white [&_h3]:text-white' }

/** A band of the page with its own heading. `aside` puts the heading in a left column on wide screens. */
export function Section({
  heading,
  body,
  tone = 'paper',
  layout = 'stack',
  id,
  className,
  children,
}: {
  heading?: string | null
  body?: string | null
  tone?: keyof typeof tones
  layout?: 'stack' | 'aside'
  id?: string
  className?: string
  children: ReactNode
}) {
  const head = (heading || body) && (
    <div className={layout === 'aside' ? 'lg:sticky lg:top-28 lg:self-start' : 'max-w-[46rem]'}>
      {heading && <h2 className="display text-heading">{heading}</h2>}
      {body && (
        <p className={cn('mt-3 max-w-[60ch] whitespace-pre-line text-lead', tone === 'deep' ? 'text-white' : 'text-muted')}>
          {body}
        </p>
      )}
    </div>
  )
  return (
    <section id={id} className={cn('py-14 sm:py-18 lg:py-22', tones[tone], className)}>
      <Container className={layout === 'aside' ? 'grid gap-8 lg:grid-cols-[5fr_7fr] lg:gap-16' : ''}>
        {head}
        {layout === 'aside' ? <div>{children}</div> : <div className={head ? 'mt-8 lg:mt-10' : ''}>{children}</div>}
      </Container>
    </section>
  )
}
