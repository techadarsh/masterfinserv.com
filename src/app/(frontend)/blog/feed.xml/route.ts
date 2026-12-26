import { escapeXml } from '@/lib/blog'
import { getPosts, getSettings } from '@/lib/data'
import { absoluteUrl } from '@/lib/seo'

export const dynamic = 'force-dynamic'

export async function GET() {
  const [{ posts }, settings] = await Promise.all([getPosts({ limit: 30 }), getSettings()])
  const name = settings.business.name
  const tag = (t: string, value: string) => `<${t}>${escapeXml(value)}</${t}>`
  const items = posts
    .filter((p) => !p.noIndex)
    .map((p) => {
      const url = absoluteUrl(`/blog/${p.slug}`)
      return `<item>${tag('title', p.title)}${tag('link', url)}<guid isPermaLink="true">${escapeXml(url)}</guid>${tag('description', p.excerpt ?? '')}${
        p.publishedAt ? tag('pubDate', new Date(p.publishedAt).toUTCString()) : ''
      }${p.category ? tag('category', p.category.name) : ''}</item>`
    })
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel>${tag('title', `${name}: loan guides`)}${tag(
    'link',
    absoluteUrl('/blog'),
  )}${tag('description', `Plain guides about loans from ${name}.`)}<language>en-IN</language><atom:link href="${escapeXml(
    absoluteUrl('/blog/feed.xml'),
  )}" rel="self" type="application/rss+xml"/>${items.join('')}</channel></rss>`
  return new Response(xml, { headers: { 'Content-Type': 'application/rss+xml; charset=utf-8' } })
}
