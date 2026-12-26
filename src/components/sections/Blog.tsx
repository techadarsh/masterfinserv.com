import { Section } from '@/components/ui/Section'
import { SiteLink } from '@/components/ui/SiteLink'
import { getPosts, type HomeSectionOf } from '@/lib/data'
import { PostList } from './PostList'

export async function Blog({ section }: { section: HomeSectionOf<'blog'> }) {
  const { posts } = await getPosts({ limit: section.count ?? 3 })
  if (!posts.length) return null
  return (
    <Section heading={section.heading} body={section.body} className="border-t border-rule">
      <PostList posts={posts} />
      {section.linkLabel && (
        <SiteLink href={section.href || '/blog'} className="link tap mt-4">
          {section.linkLabel}
        </SiteLink>
      )}
    </Section>
  )
}
