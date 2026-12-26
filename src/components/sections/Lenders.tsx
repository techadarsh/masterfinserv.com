import { MediaImage } from '@/components/ui/MediaImage'
import { Section } from '@/components/ui/Section'
import { SiteLink } from '@/components/ui/SiteLink'
import { getLenders, type HomeSectionOf, type LenderView } from '@/lib/data'

/**
 * A ruled sheet of lenders. Logos are scaled to the same visual area, not the same height, and a lender
 * without a logo is set as a wordmark in the same space, so the two kinds sit side by side.
 */
export function LenderGrid({ lenders, compact = false }: { lenders: LenderView[]; compact?: boolean }) {
  return (
    <ul
      className={`grid overflow-hidden border-l border-t border-rule md:grid-cols-4 lg:grid-cols-6 ${compact ? 'grid-cols-3 max-sm:[&>li:nth-child(n+13)]:hidden' : 'grid-cols-2 sm:grid-cols-3'}`}
    >
      {lenders.map((l) => {
        const ratio = l.logo?.width && l.logo.height ? l.logo.width / l.logo.height : 0
        const width = Math.round(Math.min(128, Math.sqrt(3400 * ratio)))
        return (
          <li
            key={l.id}
            className={`flex items-center justify-center border-b border-r border-rule bg-paper text-center sm:h-24 sm:px-3 ${compact ? 'h-16 px-2 max-sm:text-small' : 'h-20 px-3'}`}
          >
            {l.logo && ratio ? (
              <span className="max-w-full" style={{ width }}>
                <MediaImage media={{ ...l.logo, alt: l.name }} sizes="128px" className="h-auto w-full" />
              </span>
            ) : (
              <span className="text-balance font-bold leading-[1.15] text-deep [font-stretch:90%]">{l.name}</span>
            )}
          </li>
        )
      })}
    </ul>
  )
}

export async function Lenders({ section }: { section: HomeSectionOf<'lenders'> }) {
  const lenders = await getLenders()
  if (!lenders.length) return null
  // A short sheet here, those with a logo first; the whole list is on /lenders.
  const shown = [...lenders].sort((a, b) => Number(!!b.logo) - Number(!!a.logo)).slice(0, 24)
  return (
    <Section heading={section.heading} body={section.body}>
      <LenderGrid lenders={shown} compact />
      {section.linkLabel && (
        <SiteLink href={section.href || '/lenders'} className="link tap mt-4">
          {section.linkLabel}
        </SiteLink>
      )}
    </Section>
  )
}
