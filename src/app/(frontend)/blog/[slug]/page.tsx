import type { Metadata } from 'next'
import { draftMode } from 'next/headers'
import { Contents } from '@/components/content/Contents'
import { PageText } from '@/components/content/PageText'
import { PostList } from '@/components/sections/PostList'
import { Breadcrumbs } from '@/components/ui/Breadcrumbs'
import { LinkButton } from '@/components/ui/Button'
import { MediaImage } from '@/components/ui/MediaImage'
import { headingsOf } from '@/components/ui/Prose'
import { RateNote } from '@/components/ui/RateNote'
import { Container, Section } from '@/components/ui/Section'
import { SiteLink } from '@/components/ui/SiteLink'
import { getPost, getPosts, getSettings, type AuthorView, type PostDetail, type ProductSummary } from '@/lib/data'
import { formatDate, formatRateRange, inSentence } from '@/lib/format'
import { redirectOrNotFound } from '@/lib/redirect-or-404'
import { articleJsonLd, buildMetadata, JsonLd } from '@/lib/seo'

type Props = PageProps<'/blog/[slug]'>

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params
  const post = await getPost(slug)
  if (!post) return redirectOrNotFound(`/blog/${slug}`)
  return buildMetadata({
    path: `/blog/${post.slug}`,
    title: post.title,
    description: post.excerpt,
    meta: post.meta,
    image: post.cover,
    noIndex: (await draftMode()).isEnabled,
    article: { publishedAt: post.publishedAt, updatedAt: post.lastReviewedAt ?? post.updatedAt, author: post.author?.name },
  })
}

function Person({ label, person }: { label: string; person: AuthorView }) {
  return (
    <div className="flex gap-3">
      {person.photo && <MediaImage media={person.photo} sizes="56px" className="size-14 shrink-0 rounded-field object-cover" />}
      <p className="text-small text-muted">
        {label}
        <span className="block text-body font-bold text-deep">{person.name}</span>
        {person.role && <span className="block">{person.role}</span>}
        {person.credentials && <span className="block whitespace-pre-line">{person.credentials}</span>}
      </p>
    </div>
  )
}

function LoanCta({ product }: { product: ProductSummary }) {
  const rate = formatRateRange(product.rateMin, product.rateMax)
  return (
    <aside aria-labelledby="loan-cta" className="cut-corner mt-12 bg-wash p-6 sm:p-8">
      <h2 id="loan-cta" className="display pr-6 text-title">
        {product.name}
      </h2>
      <p className="mt-2">{product.shortDescription}</p>
      {rate && (
        <>
          <p className="figures mt-3 font-semibold text-deep">Interest {rate} a year</p>
          <RateNote asOf={product.ratesAsOf} />
        </>
      )}
      <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-3">
        <LinkButton href={`/apply?loan=${product.slug}`}>Check eligibility</LinkButton>
        <SiteLink href={`/loans/${product.slug}`} className="link tap">
          Read about the {inSentence(product.name)}
        </SiteLink>
      </div>
    </aside>
  )
}

/** Same topic first, then the newest of the rest. */
async function relatedPosts(post: PostDetail) {
  const [same, latest] = await Promise.all([
    post.category ? getPosts({ category: post.category.slug, limit: 4 }) : null,
    getPosts({ limit: 4 }),
  ])
  const all = [...(same?.posts ?? []), ...latest.posts]
  return all.filter((p, i) => p.id !== post.id && all.findIndex((q) => q.id === p.id) === i).slice(0, 3)
}

export default async function ArticlePage({ params }: Props) {
  const { slug } = await params
  const post = await getPost(slug)
  if (!post) return redirectOrNotFound(`/blog/${slug}`)
  const [settings, more] = await Promise.all([getSettings(), relatedPosts(post)])
  const contents = headingsOf(post.content)
  const path = `/blog/${post.slug}`
  return (
    <>
      <JsonLd
        data={articleJsonLd({
          title: post.title,
          description: post.excerpt,
          path,
          image: post.cover?.sizes?.og?.url ?? post.cover?.url,
          publishedAt: post.publishedAt,
          updatedAt: post.lastReviewedAt ?? post.updatedAt,
          author: post.author,
          reviewer: post.reviewer,
        })}
      />
      <Container className="pb-14 pt-6 lg:pb-20">
        <Breadcrumbs
          items={[
            { label: 'Guides', href: '/blog' },
            ...(post.category ? [{ label: post.category.name, href: `/blog/category/${post.category.slug}` }] : []),
            { label: post.title, href: path },
          ]}
        />
        <article className="mt-4 lg:grid lg:grid-cols-[16rem_minmax(0,1fr)] lg:gap-x-16">
          <header className="max-w-[46rem] lg:col-start-2">
            <h1 className="display text-heading">{post.title}</h1>
            <p className="mt-4 max-w-[60ch] text-lead text-muted">{post.excerpt}</p>
            {(post.publishedAt || post.lastReviewedAt) && (
              <dl className="figures mt-4 flex flex-wrap gap-x-8 gap-y-1 text-small text-muted">
                {post.publishedAt && (
                  <div className="flex gap-1.5">
                    <dt>Published</dt>
                    <dd className="font-semibold text-deep">
                      <time dateTime={post.publishedAt}>{formatDate(post.publishedAt)}</time>
                    </dd>
                  </div>
                )}
                {post.lastReviewedAt && (
                  <div className="flex gap-1.5">
                    <dt>Last reviewed</dt>
                    <dd className="font-semibold text-deep">
                      <time dateTime={post.lastReviewedAt}>{formatDate(post.lastReviewedAt)}</time>
                    </dd>
                  </div>
                )}
              </dl>
            )}
            {(post.author || post.reviewer) && (
              <div className="mt-6 flex flex-wrap gap-x-12 gap-y-4 border-y border-rule py-4">
                {post.author && <Person label="Written by" person={post.author} />}
                {post.reviewer && <Person label="Reviewed by" person={post.reviewer} />}
              </div>
            )}
          </header>

          {contents.length > 1 && (
            <div className="mt-8 lg:sticky lg:top-28 lg:col-start-1 lg:row-start-1 lg:row-end-3 lg:mt-0 lg:max-h-[calc(100dvh-8rem)] lg:self-start lg:overflow-y-auto">
              <Contents items={contents} />
            </div>
          )}

          <div className="mt-8 min-w-0 max-w-[35rem] lg:col-start-2">
            {post.cover && (
              <MediaImage media={post.cover} sizes="(min-width: 640px) 560px, 100vw" priority className="mb-8 h-auto w-full rounded-field" />
            )}
            <PageText value={post.content} className="max-w-full! [overflow-wrap:anywhere] sm:text-lead" />
            {post.relatedProduct && <LoanCta product={post.relatedProduct} />}
            {settings.compliance?.disclaimer && (
              <aside aria-label="Disclaimer" className="mt-10 border-t border-rule pt-4 text-small text-muted">
                <p>This guide is general information, not advice for your case. {settings.compliance.disclaimer}</p>
              </aside>
            )}
          </div>
        </article>
      </Container>
      {more.length > 0 && (
        <Section heading="Related guides" className="border-t border-rule">
          <PostList posts={more} />
        </Section>
      )}
    </>
  )
}
