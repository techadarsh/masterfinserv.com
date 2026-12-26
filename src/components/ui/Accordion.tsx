import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'

export type AccordionItem = { id?: string | number; title: string; content: ReactNode }

/** Questions that open and close without JavaScript. Every answer is in the page for search engines. */
export function Accordion({ items, className }: { items: AccordionItem[]; className?: string }) {
  return (
    <div className={cn('border-t border-rule', className)}>
      {items.map((item, i) => (
        <details key={item.id ?? i} className="accordion border-b border-rule">
          <summary className="flex min-h-14 items-center justify-between gap-6 py-3.5 text-lead font-semibold text-deep hover:text-ink">
            {item.title}
            <svg viewBox="0 0 16 16" className="sign size-4 shrink-0 text-ink" aria-hidden="true">
              <path d="M8 1v14M1 8h14" stroke="currentColor" strokeWidth="2" />
            </svg>
          </summary>
          <div className="max-w-[68ch] whitespace-pre-line pb-6 pr-10">{item.content}</div>
        </details>
      ))}
    </div>
  )
}
