import { MediaImage } from '@/components/ui/MediaImage'
import { SiteLink } from '@/components/ui/SiteLink'
import type { PostSummary } from '@/lib/data'
import { formatDate } from '@/lib/format'

const Meta = ({ post }: { post: PostSummary }) => (
  <p className="mt-3 flex flex-wrap gap-x-4 text-small text-muted">
    {post.category && <span className="font-semibold text-deep">{post.category.name}</span>}
    {post.publishedAt && <time dateTime={post.publishedAt}>{formatDate(post.publishedAt)}</time>}
  </p>
)

/** The first article is large, the others are ruled lines beside it. */
export function PostList({ posts }: { posts: PostSummary[] }) {
  const [first, ...rest] = posts
  if (!first) return null
  return (
    <div className="grid gap-x-16 gap-y-2 lg:grid-cols-2">
      <article className="relative self-start border-t-2 border-deep pb-6 pt-5 lg:sticky lg:top-28">
        {first.cover && (
          <MediaImage media={first.cover} sizes="(min-width: 1024px) 560px, 100vw" className="mb-5 aspect-[16/9] w-full rounded-field object-cover" />
        )}
        <h3 className="display text-[1.625rem] leading-[1.15] lg:text-[2rem]">
          <SiteLink href={`/blog/${first.slug}`} className="decoration-2 underline-offset-4 after:absolute after:inset-0 hover:underline">
            {first.title}
          </SiteLink>
        </h3>
        {first.excerpt && <p className="mt-3 max-w-[56ch] text-lead text-muted">{first.excerpt}</p>}
        <Meta post={first} />
      </article>
      {rest.length > 0 && (
        <ul className="border-t border-rule lg:border-t-2 lg:border-deep">
          {rest.map((p) => (
            <li key={p.id} className="border-b border-rule">
              <article className="relative py-5">
                <h3 className="text-title font-bold">
                  <SiteLink href={`/blog/${p.slug}`} className="underline-offset-4 after:absolute after:inset-0 hover:underline">
                    {p.title}
                  </SiteLink>
                </h3>
                <Meta post={p} />
              </article>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
