import type { MetadataRoute } from 'next'
import { siteIndexable, siteUrl } from '@/lib/site-url'

export const dynamic = 'force-dynamic'

/**
 * While the site is not to be indexed, pages stay crawlable so that search engines can read their "noindex".
 * Blocking them here would hide that instruction.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      // Uploaded pictures are served under /api, and should be found with the pages.
      allow: ['/', '/api/media/file/'],
      disallow: ['/admin', '/api'],
    },
    sitemap: siteIndexable() ? `${siteUrl()}/sitemap.xml` : undefined,
  }
}
