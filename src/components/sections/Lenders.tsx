import { MediaImage } from '@/components/ui/MediaImage'
import { Section } from '@/components/ui/Section'
import { SiteLink } from '@/components/ui/SiteLink'
import { getLenders, type HomeSectionOf, type LenderView } from '@/lib/data'

/**
 * A ruled sheet of lenders. Logos are scaled to the same visual area, not the same height, and a lender
 * without a logo is set as a wordmark in the same space, so the two kinds sit side by side.
 */
export function LenderGrid({ lenders }: { lenders: LenderView[] }) {
  return (
    <ul className="grid grid-cols-2 overflow-hidden border-l border-t border-rule sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
      {lenders.map((l) => {
        const ratio = l.logo?.width && l.logo.height ? l.logo.width / l.logo.height : 0
        const width = Math.round(Math.min(128, Math.sqrt(3400 * ratio)))
        return (
          <li key={l.id} className="flex h-20 items-center justify-center border-b border-r border-rule bg-paper px-3 text-center sm:h-24">
            {l.logo && ratio ? (
              <span style={{ width }}>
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
  return (
    <Section heading={section.heading} body={section.body}>
      <LenderGrid lenders={lenders} />
      {section.linkLabel && (
        <SiteLink href={section.href || '/lenders'} className="link tap mt-4">
          {section.linkLabel}
        </SiteLink>
      )}
    </Section>
  )
}
