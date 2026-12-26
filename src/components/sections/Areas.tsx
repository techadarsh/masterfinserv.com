import { Section } from '@/components/ui/Section'
import { SiteLink } from '@/components/ui/SiteLink'
import { getCities, type HomeSectionOf } from '@/lib/data'

/** City names as running text. Only a city with its own page is a link. */
export async function Areas({ section }: { section: HomeSectionOf<'areas'> }) {
  const cities = await getCities()
  if (!cities.length) return null
  const shown = cities.slice(0, 24)
  return (
    <Section heading={section.heading} body={section.body} layout="aside" className="border-t border-rule">
      <p className="text-lead font-semibold text-deep">
        {shown.map((c, i) => (
          <span key={c.id}>
            {c.hasPage ? (
              <SiteLink href={`/locations/${c.slug}`} className="link">
                {c.name}
              </SiteLink>
            ) : (
              c.name
            )}
            {i < shown.length - 1 && ', '}
          </span>
        ))}
        {cities.length > shown.length && ` and ${cities.length - shown.length} more`}
      </p>
      {section.linkLabel && (
        <SiteLink href={section.href || '/locations'} className="link tap mt-3">
          {section.linkLabel}
        </SiteLink>
      )}
    </Section>
  )
}
