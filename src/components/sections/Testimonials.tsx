import { MediaImage } from '@/components/ui/MediaImage'
import { Section } from '@/components/ui/Section'
import { SiteLink } from '@/components/ui/SiteLink'
import { getTestimonials, type HomeSectionOf, type TestimonialView } from '@/lib/data'

export function TestimonialList({ items }: { items: TestimonialView[] }) {
  return (
    <ul className="grid gap-x-12 gap-y-10 md:grid-cols-2">
      {items.map((t) => (
        <li key={t.id} className="first:md:col-span-2">
          <figure>
            <blockquote className="whitespace-pre-line text-lead text-deep">{t.quote}</blockquote>
            <figcaption className="mt-4 flex items-center gap-3">
              {t.photo && <MediaImage media={t.photo} sizes="52px" className="size-13 rounded-field object-cover" />}
              <span>
                <span className="block font-bold">{[t.name, t.city].filter(Boolean).join(', ')}</span>
                {t.loanProduct && <span className="block text-small text-muted">{t.loanProduct.name}</span>}
              </span>
              {t.videoUrl && (
                <SiteLink href={t.videoUrl} className="link tap ml-auto">
                  Watch the video
                </SiteLink>
              )}
            </figcaption>
          </figure>
        </li>
      ))}
    </ul>
  )
}

export async function Testimonials({ section }: { section: HomeSectionOf<'testimonials'> }) {
  const items = (await getTestimonials()).slice(0, 5)
  if (!items.length) return null
  return (
    <Section heading={section.heading} body={section.body} className="border-t border-rule">
      <TestimonialList items={items} />
    </Section>
  )
}
