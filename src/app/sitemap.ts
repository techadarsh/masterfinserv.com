import type { MetadataRoute } from 'next'
import {
  getAbout, getActiveOffers, getCalculators, getCategories, getCities, getLenders, getPages, getPosts, getPostSlugs, getHome, getProducts,
} from '@/lib/data'
import { absoluteUrl } from '@/lib/seo'

export const dynamic = 'force-dynamic'

const latest = (dates: (string | null | undefined)[]): string | undefined =>
  dates.filter((d): d is string => !!d).sort().at(-1)

/** Only published pages that search engines may index. A date is given only when it is a real one. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [products, posts, categories, pages, cities, offers, lenders, calculators, about, home] = await Promise.all([
    getProducts(), getPostSlugs(), getCategories(), getPages(), getCities(), getActiveOffers(), getLenders(),
    getCalculators(), getAbout(), getHome(),
  ])
  const urls: MetadataRoute.Sitemap = []
  const add = (path: string, lastModified?: string | null) =>
    urls.push({ url: absoluteUrl(path), ...(lastModified && { lastModified }) })

  if (!home.meta?.noIndex) add('/')
  if (!about.meta?.noIndex) add('/about', about.updatedAt)
  add('/contact')
  add('/apply')

  const loans = products.filter((p) => !p.noIndex)
  if (loans.length) add('/loans', latest(loans.map((p) => p.updatedAt)))
  for (const p of loans) add(`/loans/${p.slug}`, p.updatedAt)
  if (offers.length) add('/offers', latest(offers.map((o) => o.updatedAt)))
  if (lenders.length) add('/lenders', latest(lenders.map((l) => l.updatedAt)))

  const tools = [
    ['emi', calculators.emi?.enabled],
    ['eligibility', calculators.eligibility?.enabled],
    ['balance-transfer', calculators.balanceTransfer?.enabled],
  ].filter(([, on]) => on !== false)
  if (tools.length) add('/calculators')
  for (const [name] of tools) add(`/calculators/${name}`)

  const guides = posts.filter((p) => !p.noIndex)
  if (guides.length) add('/blog', latest(guides.map((p) => p.updatedAt)))
  for (const p of guides) add(`/blog/${p.slug}`, p.updatedAt)
  for (const c of categories) {
    if (c.meta?.noIndex) continue
    const { total, posts: newest } = await getPosts({ category: c.slug, limit: 1 })
    if (total) add(`/blog/category/${c.slug}`, newest[0]?.updatedAt)
  }

  for (const p of pages) if (!p.noIndex) add(`/${p.slug}`, p.updatedAt)

  if (cities.length) add('/locations', latest(cities.map((c) => c.updatedAt)))
  for (const c of cities) if (c.hasPage && !c.noIndex) add(`/locations/${c.slug}`, c.updatedAt)

  return urls
}
