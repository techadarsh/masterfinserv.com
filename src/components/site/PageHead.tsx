import type { ReactNode } from 'react'
import { Breadcrumbs, type Crumb } from '@/components/ui/Breadcrumbs'
import { cn } from '@/lib/cn'
import { Container } from '@/components/ui/Section'

/** The top of an inside page: where you are, the one h1, a short answer. */
export function PageHead({
  crumbs,
  title,
  lead,
  className,
  children,
}: {
  crumbs: Crumb[]
  title: string
  lead?: string
  className?: string
  children?: ReactNode
}) {
  return (
    <div className={cn('bg-wash pb-10 pt-3 lg:pb-14', className)}>
      <Container>
        <Breadcrumbs items={crumbs} />
        <h1 className="display mt-5 text-display">{title}</h1>
        {lead && <p className="mt-3 max-w-[62ch] text-lead">{lead}</p>}
        {children}
      </Container>
    </div>
  )
}
