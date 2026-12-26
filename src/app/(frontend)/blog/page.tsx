import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { BlogIndex } from '@/components/content/BlogIndex'
import { listPath, pageNumber } from '@/lib/blog'
import { getPosts } from '@/lib/data'
import { buildMetadata } from '@/lib/seo'

const TITLE = 'Loan guides'
const INTRO = 'Plain answers about eligibility, documents, costs and staying safe, before you apply.'

const read = async (searchParams: PageProps<'/blog'>['searchParams']) => {
  const page = pageNumber((await searchParams).page)
  if (!page) notFound()
  const list = await getPosts({ page })
  if (page > 1 && !list.posts.length) notFound()
  return { page, list }
}

export async function generateMetadata({ searchParams }: PageProps<'/blog'>): Promise<Metadata> {
  const { page, list } = await read(searchParams)
  const meta = await buildMetadata({
    path: listPath('/blog', page),
    title: page > 1 ? `${TITLE}, page ${page}` : TITLE,
    description: INTRO,
    noIndex: list.total === 0,
  })
  return { ...meta, alternates: { ...meta.alternates, types: { 'application/rss+xml': '/blog/feed.xml' } } }
}

export default async function BlogPage({ searchParams }: PageProps<'/blog'>) {
  const { list } = await read(searchParams)
  return <BlogIndex crumbs={[{ label: 'Guides', href: '/blog' }]} heading={TITLE} intro={INTRO} list={list} />
}
