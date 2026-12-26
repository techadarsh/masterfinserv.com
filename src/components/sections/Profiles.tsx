import { Section } from '@/components/ui/Section'
import { SiteLink } from '@/components/ui/SiteLink'
import type { HomeSectionOf } from '@/lib/data'

/** Three files on a desk: sheets with the cut corner of the logo. */
export function Profiles({ section }: { section: HomeSectionOf<'profiles'> }) {
  const items = section.items ?? []
  if (!items.length) return null
  return (
    <Section heading={section.heading} body={section.body} className="pt-0! lg:pt-0!">
      <ul className="grid gap-4 md:grid-cols-[repeat(auto-fit,minmax(17rem,1fr))] lg:gap-5">
        {items.map((item) => {
          const products = (item.products ?? []).filter((p) => typeof p === 'object')
          return (
            <li key={item.id ?? item.title} className="cut-corner flex flex-col items-start bg-wash p-6 lg:p-8">
              <h3 className="display pr-6 text-[1.5rem] leading-tight">{item.title}</h3>
              {item.text && <p className="mt-2 mb-4">{item.text}</p>}
              <div className="mt-auto flex flex-wrap gap-x-5">
                {products.map((p) => (
                  <SiteLink key={p.id} href={`/loans/${p.slug}`} className="link tap">
                    {p.name}
                  </SiteLink>
                ))}
                {item.href && (
                  <SiteLink href={item.href} className="link tap">
                    {item.linkLabel || `More for ${item.title.toLowerCase()}`}
                  </SiteLink>
                )}
              </div>
            </li>
          )
        })}
      </ul>
    </Section>
  )
}
