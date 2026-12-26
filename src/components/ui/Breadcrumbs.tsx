import { cn } from '@/lib/cn'
import { breadcrumbJsonLd, JsonLd } from '@/lib/seo/json-ld'
import { SiteLink } from './SiteLink'

export type Crumb = { label: string; href: string }

/** Home is added for you. The last entry is the current page. Also writes the data Google reads. */
export function Breadcrumbs({ items }: { items: Crumb[] }) {
  const all = [{ label: 'Home', href: '/' }, ...items]
  return (
    <nav aria-label="You are here">
      <JsonLd data={breadcrumbJsonLd(all)} />
      <ol className="flex flex-wrap items-center gap-x-2 text-small text-muted">
        {all.map((c, i) => (
          /* A long title would wrap on a phone, and the heading below says it again. */
          <li
            key={c.href}
            className={cn('flex items-center gap-2', i === all.length - 1 && c.label.length > 30 && 'max-sm:hidden')}
          >
            {i > 0 && (
              <svg viewBox="0 0 6 10" className="h-2.5 w-1.5 shrink-0" aria-hidden="true">
                <path d="M1 1l4 4-4 4" fill="none" stroke="currentColor" strokeWidth="1.5" />
              </svg>
            )}
            {i === all.length - 1 ? (
              <span aria-current="page" className="py-2">
                {c.label}
              </span>
            ) : (
              <SiteLink href={c.href} className="tap text-ink underline underline-offset-4">
                {c.label}
              </SiteLink>
            )}
          </li>
        ))}
      </ol>
    </nav>
  )
}
