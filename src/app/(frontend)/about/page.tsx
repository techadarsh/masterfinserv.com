import type { Metadata } from 'next'
import { YouTube } from '@/components/content/YouTube'
import { Breadcrumbs } from '@/components/ui/Breadcrumbs'
import { LinkButton } from '@/components/ui/Button'
import { MediaImage } from '@/components/ui/MediaImage'
import { Prose } from '@/components/ui/Prose'
import { Container, Section } from '@/components/ui/Section'
import { getAbout, getSettings, getTeam, type AuthorView } from '@/lib/data'
import { buildMetadata } from '@/lib/seo'
import { youtubeId } from '@/lib/youtube'

export async function generateMetadata(): Promise<Metadata> {
  const [about, settings] = await Promise.all([getAbout(), getSettings()])
  return buildMetadata({
    path: '/about',
    title: about.heading || `About ${settings.business.name}`,
    description: about.intro,
    meta: about.meta,
  })
}

function About({ person }: { person: AuthorView }) {
  return (
    <>
      {person.bio && <p className="mt-3 whitespace-pre-line">{person.bio}</p>}
      {person.credentials && <p className="mt-3 whitespace-pre-line border-l-4 border-ink pl-4 font-semibold text-deep">{person.credentials}</p>}
    </>
  )
}

export default async function AboutPage() {
  const [about, settings, team] = await Promise.all([getAbout(), getSettings(), getTeam()])
  const ownerName = settings.business.owner?.trim().toLowerCase()
  const owner = team.find((t) => t.name.trim().toLowerCase() === ownerName)
  const others = team.filter((t) => t !== owner)
  const videos = about.videos.flatMap((v) => {
    const id = youtubeId(v.url)
    return id ? [{ id, title: v.title }] : []
  })
  return (
    <>
      <Container className="pb-12 pt-6 lg:pb-16">
        <Breadcrumbs items={[{ label: 'About', href: '/about' }]} />
        <h1 className="display mt-4 max-w-[20ch] text-display">{about.heading || `About ${settings.business.name}`}</h1>
        {about.intro && <p className="mt-4 max-w-[56ch] whitespace-pre-line text-lead text-muted">{about.intro}</p>}
        <Prose value={about.story} className="mt-8 max-w-[35rem]!" />
      </Container>

      {owner && (
        <Section heading={owner.name} body={[owner.role, settings.business.name].filter(Boolean).join(', ')} tone="wash" layout="aside">
          <div className="flex flex-col items-start gap-6 sm:flex-row">
            {owner.photo && (
              <MediaImage media={owner.photo} sizes="(min-width: 640px) 240px, 100vw" className="aspect-[4/5] w-full max-w-60 rounded-field object-cover" />
            )}
            <div className="max-w-[58ch] [&>*:first-child]:mt-0">
              <About person={owner} />
            </div>
          </div>
        </Section>
      )}

      {others.length > 0 && (
        <Section heading="Our team">
          <ul className="grid gap-x-12 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
            {others.map((t) => (
              <li key={t.id} className="border-t-2 border-deep pt-5">
                {t.photo && <MediaImage media={t.photo} sizes="160px" className="mb-4 size-40 rounded-field object-cover" />}
                <h3 className="text-title font-bold">{t.name}</h3>
                {t.role && <p className="text-muted">{t.role}</p>}
                <About person={t} />
              </li>
            ))}
          </ul>
        </Section>
      )}

      {about.awards.length > 0 && (
        <Section heading="Awards" layout="aside" className="border-t border-rule">
          <ul className="border-t-2 border-deep">
            {about.awards.map((a, i) => (
              <li key={i} className="flex items-center gap-5 border-b border-rule py-4">
                {a.image && <MediaImage media={a.image} sizes="96px" className="size-24 shrink-0 rounded-field object-contain" />}
                <div>
                  <h3 className="text-lead font-bold">{a.title}</h3>
                  {(a.issuer || a.year) && <p className="figures text-muted">{[a.issuer, a.year].filter(Boolean).join(', ')}</p>}
                </div>
              </li>
            ))}
          </ul>
        </Section>
      )}

      {videos.length > 0 && (
        <Section heading="Videos" className="border-t border-rule">
          <ul className="grid gap-8 md:grid-cols-2">
            {videos.map((v, i) => (
              <li key={`${v.id}-${i}`}>
                <YouTube id={v.id} title={v.title} />
                <h3 className="mt-3 font-bold">{v.title}</h3>
              </li>
            ))}
          </ul>
        </Section>
      )}

      {about.photos.length > 0 && (
        <Section heading="Photos" className="border-t border-rule">
          <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {about.photos.map((p, i) => (
              <li key={i}>
                <figure>
                  <MediaImage
                    media={p.image}
                    sizes="(min-width: 1024px) 370px, (min-width: 640px) 50vw, 100vw"
                    className="aspect-[4/3] w-full rounded-field object-cover"
                  />
                  {p.caption && <figcaption className="mt-2 text-small text-muted">{p.caption}</figcaption>}
                </figure>
              </li>
            ))}
          </ul>
        </Section>
      )}

      <Section heading="Talk to us about a loan" tone="deep">
        <div className="flex flex-wrap gap-3">
          <LinkButton href="/apply" variant="light">
            Check eligibility
          </LinkButton>
          <LinkButton href="/contact" variant="light">
            Contact us
          </LinkButton>
        </div>
      </Section>
    </>
  )
}
