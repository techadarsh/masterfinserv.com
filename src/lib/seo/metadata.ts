import 'server-only'
import type { Metadata } from 'next'
import { getSeo } from '@/lib/data'
import { siteIndexable, siteUrl } from '@/lib/site-url'
import type { Media } from '@/payload-types'

export const DEFAULT_OG_IMAGE = '/images/og-default.png'

export const absoluteUrl = (path: string): string => new URL(path, `${siteUrl()}/`).toString().replace(/\/$/, '')

/** The "Google and sharing" group that every page in the panel has. */
export type MetaGroup = {
  title?: string | null
  description?: string | null
  image?: number | Media | null
  noIndex?: boolean | null
} | null

type PageMeta = {
  /** Address without the domain, for example "/loans/personal-loan". */
  path: string
  /** The page's own title and summary. The panel's "Google and sharing" text wins when it is filled in. */
  title?: string
  description?: string | null
  meta?: MetaGroup
  /** A picture that belongs to the page, such as an article cover. */
  image?: Media | null
  /** Do not add "| Master FinServ". A title that names us already never gets it. */
  fullTitle?: boolean
  noIndex?: boolean
  article?: { publishedAt?: string | null; updatedAt?: string | null; author?: string | null }
}

const ogImage = (media?: Media | null) =>
  media?.sizes?.og?.url
    ? { url: media.sizes.og.url, width: 1200, height: 630, alt: media.alt }
    : media?.url && media.width && media.height
      ? { url: media.url, width: media.width, height: media.height, alt: media.alt }
      : null

/** Title, description, canonical address and sharing picture for one page. */
export async function buildMetadata({
  path, title, description, meta, image, fullTitle = false, noIndex = false, article,
}: PageMeta): Promise<Metadata> {
  const seo = await getSeo()
  // Fixed pages (lists, calculators, contact) are worded in Settings > Google.
  const fixed = seo.pages?.find((p) => p.path === path)
  const pageTitle = meta?.title || fixed?.title || title || seo.defaultTitle || 'Master FinServ'
  const about = meta?.description || fixed?.description || description || seo.defaultDescription || undefined
  const own = meta?.image && typeof meta.image === 'object' ? meta.image : null
  const picture = ogImage(own) ??
    ogImage(image) ??
    ogImage(seo.ogImage) ?? { url: DEFAULT_OG_IMAGE, width: 1200, height: 630, alt: 'Master FinServ, loan facilitator' }
  return {
    title: fullTitle || pageTitle.includes('Master FinServ') ? { absolute: pageTitle } : pageTitle,
    description: about,
    alternates: { canonical: absoluteUrl(path) },
    robots: !siteIndexable()
      ? { index: false, follow: false }
      : noIndex || meta?.noIndex
        ? { index: false, follow: true }
        : undefined,
    openGraph: {
      type: article ? 'article' : 'website',
      title: pageTitle,
      description: about,
      url: absoluteUrl(path),
      siteName: 'Master FinServ',
      locale: 'en_IN',
      images: [picture],
      ...(article && {
        publishedTime: article.publishedAt ?? undefined,
        modifiedTime: article.updatedAt ?? undefined,
        authors: article.author ? [article.author] : undefined,
      }),
    },
    twitter: { card: 'summary_large_image', title: pageTitle, description: about, images: [picture] },
  }
}
