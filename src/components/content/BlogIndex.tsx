import { PostList } from '@/components/sections/PostList'
import { Accordion } from '@/components/ui/Accordion'
import { LinkButton } from '@/components/ui/Button'
import { Breadcrumbs, type Crumb } from '@/components/ui/Breadcrumbs'
import { Container } from '@/components/ui/Section'
import { SiteLink } from '@/components/ui/SiteLink'
import { getCategories, getFaqs, getPosts, type CategoryView, type PostPage } from '@/lib/data'
import { cn } from '@/lib/cn'
import { listPath } from '@/lib/blog'

/** Topics that have at least one published guide. */
export async function usedCategories(): Promise<CategoryView[]> {
  const categories = await getCategories()
  const counts = await Promise.all(categories.map((c) => getPosts({ category: c.slug, limit: 1 })))
  return categories.filter((_, i) => counts[i]!.total > 0)
}

const topic =
  'tap rounded-field border px-4 font-semibold transition-colors aria-[current=page]:border-ink aria-[current=page]:bg-ink aria-[current=page]:text-white'

const Pager = ({ base, page, totalPages }: { base: string; page: number; totalPages: number }) =>
  totalPages > 1 ? (
    <nav aria-label="Pages of guides" className="mt-10 flex flex-wrap items-center gap-x-6 gap-y-2">
      {page > 1 && (
        <LinkButton href={listPath(base, page - 1)} variant="secondary" rel="prev">
          Newer guides
        </LinkButton>
      )}
      <p className="figures text-muted">
        Page {page} of {totalPages}
      </p>
      {page < totalPages && (
        <LinkButton href={listPath(base, page + 1)} variant="secondary" rel="next">
          Older guides
        </LinkButton>
      )}
    </nav>
  ) : null

/** What a reader can still use when there is no guide to show. */
async function NoGuides({ inTopic }: { inTopic: boolean }) {
  const faqs = (await getFaqs()).slice(0, 6)
  return (
    <div className="mt-8 grid gap-10 lg:grid-cols-[5fr_7fr] lg:gap-16">
      <div>
        <p className="text-lead">
          {inTopic ? 'There is no guide on this topic yet.' : 'We have not published a guide yet.'} If you have a question
          about a loan, ask us directly. We charge you no fee.
        </p>
        <div className="mt-5 flex flex-wrap gap-3">
          <LinkButton href="/contact">Ask us a question</LinkButton>
          {inTopic ? (
            <LinkButton href="/blog" variant="secondary">
              See all guides
            </LinkButton>
          ) : (
            <LinkButton href="/calculators/emi" variant="secondary">
              Work out an EMI
            </LinkButton>
          )}
        </div>
      </div>
      {faqs.length > 0 && (
        <section>
          <h2 className="display mb-4 text-title">Common questions</h2>
          <Accordion items={faqs.map((f) => ({ id: f.id, title: f.question, content: f.answer }))} />
        </section>
      )}
    </div>
  )
}

export async function BlogIndex({
  crumbs, heading, intro, current, list,
}: {
  crumbs: Crumb[]
  heading: string
  intro?: string | null
  current?: string
  list: PostPage
}) {
  const categories = await usedCategories()
  const base = current ? `/blog/category/${current}` : '/blog'
  return (
    <Container className="pb-16 pt-6 lg:pb-24">
      <Breadcrumbs items={crumbs} />
      <h1 className="display mt-4 text-display">{heading}</h1>
      {intro && <p className="mt-3 max-w-[56ch] text-lead text-muted">{intro}</p>}
      {categories.length > 0 && (
        <nav aria-label="Topics" className="mt-6">
          <ul className="flex flex-wrap gap-2">
            {[{ slug: '', name: 'All guides' }, ...categories].map((c) => {
              const active = c.slug === (current ?? '')
              return (
                <li key={c.slug}>
                  <SiteLink
                    href={c.slug ? `/blog/category/${c.slug}` : '/blog'}
                    aria-current={active ? 'page' : undefined}
                    className={cn(topic, active ? '' : 'border-rule text-ink hover:bg-wash')}
                  >
                    {c.name}
                  </SiteLink>
                </li>
              )
            })}
          </ul>
        </nav>
      )}
      {list.posts.length ? (
        <div className="mt-8 lg:mt-10">
          <h2 className="sr-only">Guides, newest first</h2>
          <PostList posts={list.posts} />
          <Pager base={base} page={list.page} totalPages={list.totalPages} />
        </div>
      ) : (
        <NoGuides inTopic={!!current} />
      )}
    </Container>
  )
}
