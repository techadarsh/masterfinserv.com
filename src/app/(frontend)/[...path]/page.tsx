import type { Metadata } from 'next'
import { Contents } from '@/components/content/Contents'
import { PageText } from '@/components/content/PageText'
import { showPhone } from '@/components/site/contact'
import { Breadcrumbs } from '@/components/ui/Breadcrumbs'
import { headingsOf } from '@/components/ui/Prose'
import { Container } from '@/components/ui/Section'
import { getPage, getSettings, type SiteSettings } from '@/lib/data'
import { formatDate } from '@/lib/format'
import { telUrl } from '@/lib/phone'
import { redirectOrNotFound } from '@/lib/redirect-or-404'
import { buildMetadata } from '@/lib/seo'

/**
 * Pages written in the panel (/privacy-policy, /disclaimer and so on), and the last stop for any address no
 * other route owns: a redirect from the panel, otherwise a real 404.
 */
type Props = PageProps<'/[...path]'>

const read = async ({ params }: Props) => {
  const { path } = await params
  const page = path.length === 1 && /^[a-z0-9-]+$/.test(path[0]!) ? await getPage(path[0]!) : null
  return page ?? redirectOrNotFound(`/${path.map(decode).join('/')}`)
}

const decode = (part: string) => {
  try {
    return decodeURIComponent(part)
  } catch {
    return part
  }
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const page = await read(props)
  return buildMetadata({ path: `/${page.slug}`, title: page.title, meta: page.meta })
}

function Officer({ grievance }: { grievance: NonNullable<SiteSettings['grievance']> }) {
  if (!grievance.name) return null
  return (
    <section aria-labelledby="officer" className="cut-corner mt-8 max-w-[34rem] bg-wash p-6 sm:p-8">
      <h2 id="officer" className="text-body text-muted">
        Grievance officer
      </h2>
      <p className="display pr-6 text-title text-deep">{grievance.name}</p>
      <ul className="mt-2">
        {grievance.phone && (
          <li>
            <a href={telUrl(grievance.phone)} className="link tap figures">
              Call {showPhone(grievance.phone)}
            </a>
          </li>
        )}
        {grievance.email && (
          <li>
            <a href={`mailto:${grievance.email}`} className="link tap [overflow-wrap:anywhere]">
              {grievance.email}
            </a>
          </li>
        )}
      </ul>
      {(grievance.ackHours || grievance.resolveDays) && (
        <p className="mt-2">
          {grievance.ackHours ? `We reply within ${grievance.ackHours} hours. ` : ''}
          {grievance.resolveDays ? `We aim to settle a complaint within ${grievance.resolveDays} days.` : ''}
        </p>
      )}
    </section>
  )
}

export default async function CmsPage(props: Props) {
  const page = await read(props)
  const grievance = page.slug === 'grievance-redressal' ? (await getSettings()).grievance : null
  const updated = page.lastUpdated ?? page.updatedAt
  const contents = headingsOf(page.content)
  const long = contents.length > 3
  return (
    <Container className="pb-16 pt-6 lg:pb-24">
      <Breadcrumbs items={[{ label: page.title, href: `/${page.slug}` }]} />
      <article className={long ? 'mt-4 lg:grid lg:grid-cols-[16rem_minmax(0,1fr)] lg:gap-x-16' : 'mt-4'}>
        <header className={long ? 'lg:col-start-2' : ''}>
          <h1 className="display text-heading">{page.title}</h1>
          <p className="mt-2 text-small text-muted">
            Last updated <time dateTime={updated}>{formatDate(updated)}</time>
          </p>
          {grievance && <Officer grievance={grievance} />}
        </header>
        {long && (
          <div className="mt-8 lg:sticky lg:top-28 lg:col-start-1 lg:row-start-1 lg:row-end-3 lg:mt-0 lg:max-h-[calc(100dvh-8rem)] lg:self-start lg:overflow-y-auto">
            <Contents items={contents} />
          </div>
        )}
        <div className={long ? 'mt-8 min-w-0 lg:col-start-2' : 'mt-8'}>
          <PageText value={page.content} className="max-w-[35rem]! [overflow-wrap:anywhere] sm:text-lead" />
        </div>
      </article>
    </Container>
  )
}
