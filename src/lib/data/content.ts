import 'server-only'
import type { Where } from 'payload'
import { cache } from 'react'
import { CITY_PAGE_MIN_CHARS, cityHasPage } from '@/lib/cities'
import type { SiteMap } from '@/lib/links'
import { offerState } from '@/lib/offers'
import type { RedirectRule } from '@/lib/redirects'
import type { Category, City, Faq, Lender, LoanProduct, Media, Offer, Page, Post, Team, Testimonial } from '@/payload-types'
import { asSite, cached, payloadClient, related, relatedList } from './core'
import { previewUser } from './preview'
import { getCalculators } from './settings'

export { CITY_PAGE_MIN_CHARS }

type Slugged<T> = Omit<T, 'slug'> & { slug: string }
const slugged = <T extends { slug?: string | null }>(doc: T): Slugged<T> => ({ ...doc, slug: doc.slug ?? '' })

/**
 * Looks an address up only when it is on the list. Every answer is stored on disk, so made-up addresses would
 * otherwise fill it, one file each.
 */
const listed = async <T>(list: Promise<{ slug: string }[]>, slug: string, read: (slug: string) => Promise<T>): Promise<T | null> =>
  (await list).some((entry) => entry.slug === slug) ? read(slug) : null

const ALL = { pagination: false as const, sort: ['order', 'id'] }

/* Loan types ------------------------------------------------------------------------------- */

export type ProductSummary = Slugged<
  Pick<
    LoanProduct,
    | 'id' | 'slug' | 'name' | 'icon' | 'shortDescription' | 'rateMin' | 'rateMax' | 'rateNote' | 'ratesAsOf'
    | 'amountMin' | 'amountMax' | 'tenureMinMonths' | 'tenureMaxMonths' | 'typicalTime' | 'calculatorDefaults'
    | 'featured' | 'order' | 'updatedAt'
  >
> & { noIndex: boolean }
export type ProductDetail = Omit<Slugged<LoanProduct>, 'lenders' | 'relatedProducts'> & {
  lenders: LenderView[]
  relatedProducts: ProductSummary[]
}

const toSummary = (p: LoanProduct): ProductSummary => ({
  id: p.id,
  slug: p.slug ?? '',
  name: p.name,
  icon: p.icon,
  shortDescription: p.shortDescription,
  rateMin: p.rateMin,
  rateMax: p.rateMax,
  rateNote: p.rateNote,
  ratesAsOf: p.ratesAsOf,
  amountMin: p.amountMin,
  amountMax: p.amountMax,
  tenureMinMonths: p.tenureMinMonths,
  tenureMaxMonths: p.tenureMaxMonths,
  typicalTime: p.typicalTime,
  calculatorDefaults: p.calculatorDefaults,
  featured: p.featured,
  order: p.order,
  updatedAt: p.updatedAt,
  noIndex: p.meta?.noIndex === true,
})

export const getProducts = cached('products', ['loan-products'], async (): Promise<ProductSummary[]> => {
  const { docs } = await (await payloadClient()).find({ collection: 'loan-products', ...asSite(), ...ALL, depth: 0 })
  return docs.map(toSummary)
})

/** Loan types marked for the home page; the first six when none are marked. */
export const getFeaturedProducts = async (): Promise<ProductSummary[]> => {
  const all = await getProducts()
  const featured = all.filter((p) => p.featured)
  return featured.length ? featured : all.slice(0, 6)
}

const toDetail = (doc: LoanProduct): ProductDetail => ({
  ...slugged(doc),
  lenders: relatedList<Lender>(doc.lenders).filter((l) => l.showOnSite && l._status !== 'draft').map(toLender),
  relatedProducts: relatedList<LoanProduct>(doc.relatedProducts).filter((p) => p._status !== 'draft').map(toSummary),
})

/** The latest saved version, for a signed-in admin or editor in preview. Never cached. */
const findDraft = async <C extends 'posts' | 'loan-products'>(collection: C, slug: string) => {
  const user = await previewUser()
  if (!user) return undefined
  const { docs } = await (
    await payloadClient()
  ).find({ collection, draft: true, user, overrideAccess: false, depth: 2, limit: 1, where: { slug: { equals: slug } } })
  return docs[0]
}

const readProduct = cached(
  'product',
  ['loan-products', 'lenders', 'media'],
  async (slug: string): Promise<ProductDetail | null> => {
    const { docs } = await (
      await payloadClient()
    ).find({ collection: 'loan-products', ...asSite(), depth: 2, limit: 1, where: { slug: { equals: slug } } })
    return docs[0] ? toDetail(docs[0]) : null
  },
)

/** In preview this is the latest draft, so loan pages need nothing of their own for it. */
export const getProduct = async (slug: string): Promise<ProductDetail | null> => {
  const draft = (await findDraft('loan-products', slug)) as LoanProduct | undefined
  return draft ? toDetail(draft) : listed(getProducts(), slug, readProduct)
}

/* Lenders ---------------------------------------------------------------------------------- */

export type LenderView = Omit<Slugged<Lender>, 'logo'> & { logo: Media | null }
const toLender = (l: Lender): LenderView => ({ ...slugged(l), logo: related<Media>(l.logo) })

export const getLenders = cached('lenders', ['lenders', 'media'], async (): Promise<LenderView[]> => {
  const { docs } = await (
    await payloadClient()
  ).find({ collection: 'lenders', ...asSite(), ...ALL, where: { showOnSite: { equals: true } } })
  return docs.map(toLender)
})

/* Offers ----------------------------------------------------------------------------------- */

export type OfferView = Omit<Slugged<Offer>, 'loanProduct' | 'lender' | 'image'> & {
  loanProduct: ProductSummary | null
  lender: LenderView | null
  image: Media | null
}

const getOpenOffers = cached(
  'offers',
  ['offers', 'loan-products', 'lenders', 'media'],
  async (): Promise<OfferView[]> => {
    const { docs } = await (
      await payloadClient()
    ).find({
      collection: 'offers',
      ...asSite(),
      pagination: false,
      sort: ['-pinned', 'order', 'endsAt'],
      where: { or: [{ endsAt: { exists: false } }, { endsAt: { greater_than: new Date().toISOString() } }] },
    })
    return docs.map((o) => {
      const loanProduct = related<LoanProduct>(o.loanProduct)
      const lender = related<Lender>(o.lender)
      return {
        ...slugged(o),
        loanProduct: loanProduct && toSummary(loanProduct),
        lender: lender?.showOnSite ? toLender(lender) : null,
        image: related<Media>(o.image),
      }
    })
  },
  60,
)

/** Live offers. The clock is checked on every request, so an offer starts and ends to the second. */
export const getActiveOffers = async (productSlug?: string): Promise<OfferView[]> => {
  const now = new Date()
  return (await getOpenOffers()).filter(
    (o) => offerState(o, now) === 'live' && (!productSlug || o.loanProduct?.slug === productSlug),
  )
}

/* Articles --------------------------------------------------------------------------------- */

export type CategoryView = Slugged<Category>
export type AuthorView = Omit<Slugged<Team>, 'photo'> & { photo: Media | null }
export type PostSummary = Pick<Post, 'id' | 'title' | 'excerpt' | 'publishedAt' | 'updatedAt' | 'tags'> & {
  slug: string
  cover: Media | null
  category: CategoryView | null
  author: { name: string; slug: string } | null
  noIndex: boolean
}
export type PostDetail = Omit<Slugged<Post>, 'cover' | 'category' | 'author' | 'reviewer' | 'relatedProduct'> & {
  cover: Media | null
  category: CategoryView | null
  author: AuthorView | null
  reviewer: AuthorView | null
  relatedProduct: ProductSummary | null
}
export type PostPage = { posts: PostSummary[]; page: number; totalPages: number; total: number }

export const POSTS_PER_PAGE = 12

const toCategory = (value: Post['category']): CategoryView | null => {
  const doc = related<Category>(value)
  return doc && slugged(doc)
}
const toAuthor = (value: Post['author']): AuthorView | null => {
  const doc = related<Team>(value)
  return doc && { ...slugged(doc), photo: related<Media>(doc.photo) }
}
const toPostSummary = (p: Omit<Post, 'content'>): PostSummary => {
  const author = related<Team>(p.author)
  return {
    id: p.id,
    slug: p.slug ?? '',
    title: p.title,
    excerpt: p.excerpt,
    publishedAt: p.publishedAt,
    updatedAt: p.updatedAt,
    tags: p.tags,
    cover: related<Media>(p.cover),
    category: toCategory(p.category),
    author: author && { name: author.name, slug: author.slug ?? '' },
    noIndex: p.meta?.noIndex === true,
  }
}

const POST_TAGS = ['posts', 'categories', 'team', 'media'] as const
const WITHOUT_BODY = { content: false } as const

const readPosts = cached(
  'posts',
  [...POST_TAGS],
  async (page: number, category: string | null, limit: number): Promise<PostPage> => {
    const where: Where = category ? { 'category.slug': { equals: category } } : {}
    const res = await (
      await payloadClient()
    ).find({ collection: 'posts', ...asSite(), where, page, limit, sort: ['-publishedAt', '-id'], select: WITHOUT_BODY })
    return {
      posts: res.docs.map((p) => toPostSummary(p as Omit<Post, 'content'>)),
      page: res.page ?? page,
      totalPages: res.totalPages,
      total: res.totalDocs,
    }
  },
)

/** Newest first. `page` starts at 1; a page past the end comes back empty. */
export const getPosts = ({
  page = 1,
  category,
  limit = POSTS_PER_PAGE,
}: { page?: number; category?: string; limit?: number } = {}): Promise<PostPage> =>
  readPosts(
    Math.min(Math.max(1, Math.floor(page) || 1), 10_000),
    category ?? null,
    Math.min(Math.max(1, Math.floor(limit) || POSTS_PER_PAGE), 50),
  )

/** A draft relation only shows to the person previewing; the page must look as it will to visitors. */
const published = <T extends { _status?: string | null }>(value: T | number | null | undefined): T | null =>
  value && typeof value === 'object' && value._status !== 'draft' ? value : null

const toPostDetail = (doc: Post): PostDetail => {
  const product = published<LoanProduct>(doc.relatedProduct)
  return {
    ...slugged(doc),
    cover: related<Media>(doc.cover),
    category: toCategory(doc.category),
    author: toAuthor(published<Team>(doc.author)),
    reviewer: toAuthor(published<Team>(doc.reviewer)),
    relatedProduct: product && toSummary(product),
  }
}

const readPost = cached(
  'post',
  [...POST_TAGS, 'loan-products', 'pages', 'cities'],
  async (slug: string): Promise<PostDetail | null> => {
    const { docs } = await (
      await payloadClient()
    ).find({ collection: 'posts', ...asSite(), depth: 2, limit: 1, where: { slug: { equals: slug } } })
    return docs[0] ? toPostDetail(docs[0]) : null
  },
)

/** The newest articles tied to one loan type, for its page. */
export const getProductPosts = cached(
  'product-posts',
  [...POST_TAGS, 'loan-products'],
  async (productSlug: string): Promise<PostSummary[]> => {
    const { docs } = await (
      await payloadClient()
    ).find({
      collection: 'posts',
      ...asSite(),
      where: { 'relatedProduct.slug': { equals: productSlug } },
      limit: 3,
      sort: ['-publishedAt', '-id'],
      select: WITHOUT_BODY,
    })
    return docs.map((p) => toPostSummary(p as Omit<Post, 'content'>))
  },
)
export const getPost = async (slug: string): Promise<PostDetail | null> => {
  const draft = (await findDraft('posts', slug)) as Post | undefined
  return draft ? toPostDetail(draft) : listed(getPostSlugs(), slug, readPost)
}

/** All article links, for the sitemap. */
export const getPostSlugs = cached(
  'post-slugs',
  ['posts'],
  async (): Promise<{ slug: string; updatedAt: string; noIndex: boolean }[]> => {
    const { docs } = await (
      await payloadClient()
    ).find({
      collection: 'posts',
      ...asSite(),
      depth: 0,
      pagination: false,
      sort: '-publishedAt',
      select: { slug: true, updatedAt: true, meta: { noIndex: true } },
    })
    return docs.map((p) => ({ slug: p.slug ?? '', updatedAt: p.updatedAt, noIndex: p.meta?.noIndex === true }))
  },
)

export const getCategories = cached('categories', ['categories'], async (): Promise<CategoryView[]> => {
  const { docs } = await (await payloadClient()).find({ collection: 'categories', ...asSite(), ...ALL })
  return docs.map(slugged)
})

export const getCategory = async (slug: string): Promise<CategoryView | null> =>
  (await getCategories()).find((c) => c.slug === slug) ?? null

/* Questions, people, pages, cities --------------------------------------------------------- */

const readFaqs = cached('faqs', ['faqs'], async (): Promise<Faq[]> => {
  const { docs } = await (await payloadClient()).find({ collection: 'faqs', ...asSite(), ...ALL })
  return docs
})

export const getFaqs = async ({ home, group }: { home?: boolean; group?: Faq['group'] } = {}): Promise<Faq[]> =>
  (await readFaqs()).filter((f) => (!home || f.showOnHome) && (!group || f.group === group))

export type TestimonialView = Omit<Testimonial, 'loanProduct' | 'photo'> & {
  loanProduct: { name: string; slug: string } | null
  photo: Media | null
}

export const getTestimonials = cached(
  'testimonials',
  ['testimonials', 'loan-products', 'media'],
  async (): Promise<TestimonialView[]> => {
    const { docs } = await (
      await payloadClient()
    ).find({ collection: 'testimonials', ...asSite(), ...ALL, where: { consentConfirmed: { equals: true } } })
    return docs.map((t) => {
      const loan = related<LoanProduct>(t.loanProduct)
      return { ...t, loanProduct: loan && { name: loan.name, slug: loan.slug ?? '' }, photo: related<Media>(t.photo) }
    })
  },
)

/** People marked for the About page. */
export const getTeam = cached('team', ['team', 'media'], async (): Promise<AuthorView[]> => {
  const { docs } = await (
    await payloadClient()
  ).find({ collection: 'team', ...asSite(), ...ALL, where: { showOnAbout: { equals: true } } })
  return docs.map((t) => ({ ...slugged(t), photo: related<Media>(t.photo) }))
})

export type PageView = Slugged<Page>

const readPage = cached(
  'page',
  ['pages', 'posts', 'loan-products', 'cities', 'media'],
  async (slug: string): Promise<PageView | null> => {
    const { docs } = await (
      await payloadClient()
    ).find({ collection: 'pages', ...asSite(), limit: 1, where: { slug: { equals: slug } } })
    return docs[0] ? slugged(docs[0]) : null
  },
)

export const getPage = (slug: string): Promise<PageView | null> => listed(getPages(), slug, readPage)

export const getPages = cached(
  'pages',
  ['pages'],
  async (): Promise<{ slug: string; title: string; updatedAt: string; noIndex: boolean }[]> => {
    const { docs } = await (
      await payloadClient()
    ).find({
      collection: 'pages',
      ...asSite(),
      ...ALL,
      depth: 0,
      select: { slug: true, title: true, updatedAt: true, meta: { noIndex: true } },
    })
    return docs.map((p) => ({
      slug: p.slug ?? '',
      title: p.title,
      updatedAt: p.updatedAt,
      noIndex: p.meta?.noIndex === true,
    }))
  },
)

export type CitySummary = Pick<City, 'id' | 'name' | 'state' | 'tier' | 'updatedAt'> & {
  slug: string
  /** True only when the city may have its own page: link to it then, name it otherwise. */
  hasPage: boolean
  noIndex: boolean
}
export type CityView = Slugged<City>

export const getCities = cached('cities', ['cities'], async (): Promise<CitySummary[]> => {
  const { docs } = await (await payloadClient()).find({ collection: 'cities', ...asSite(), ...ALL, depth: 0 })
  return docs.map((c) => ({
    id: c.id,
    slug: c.slug ?? '',
    name: c.name,
    state: c.state,
    tier: c.tier,
    updatedAt: c.updatedAt,
    hasPage: cityHasPage(c),
    noIndex: c.meta?.noIndex === true,
  }))
})

const readCity = cached(
  'city',
  ['cities', 'loan-products', 'posts', 'pages', 'media'],
  async (slug: string): Promise<CityView | null> => {
    const { docs } = await (
      await payloadClient()
    ).find({ collection: 'cities', ...asSite(), limit: 1, where: { slug: { equals: slug } } })
    return docs[0] && cityHasPage(docs[0]) ? slugged(docs[0]) : null
  },
)

/* Links ------------------------------------------------------------------------------------ */

/** What a link inside a text may lead to. Built from lists that are already cached, so it costs no extra query. */
export const getSiteMap = cache(async (): Promise<SiteMap> => {
  const [products, posts, categories, pages, cities, redirects, calculators] = await Promise.all([
    getProducts(), getPostSlugs(), getCategories(), getPages(), getCities(), getRedirects(), getCalculators(),
  ])
  return {
    published: new Set([
      ...products.map((p) => `/loans/${p.slug}`),
      ...posts.map((p) => `/blog/${p.slug}`),
      ...categories.map((c) => `/blog/category/${c.slug}`),
      ...pages.map((p) => `/${p.slug}`),
      ...cities.filter((c) => c.hasPage).map((c) => `/locations/${c.slug}`),
    ]),
    redirects,
    calculators,
  }
})

/** Null unless the page is switched on and has enough local text. */
export const getCity = (slug: string): Promise<CityView | null> => listed(getCities(), slug, readCity)

/* Redirects -------------------------------------------------------------------------------- */

export const getRedirects = cached('redirects', ['redirects'], async (): Promise<RedirectRule[]> => {
  const { docs } = await (
    await payloadClient()
  ).find({ collection: 'redirects', ...asSite(), depth: 0, pagination: false })
  return docs.map((r) => ({ from: r.from, to: r.to, permanent: r.permanent !== false }))
})
