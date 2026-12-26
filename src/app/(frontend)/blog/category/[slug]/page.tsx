import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { BlogIndex } from '@/components/content/BlogIndex'
import { listPath, pageNumber } from '@/lib/blog'
import { getCategory, getPosts } from '@/lib/data'
import { redirectOrNotFound } from '@/lib/redirect-or-404'
import { buildMetadata } from '@/lib/seo'

type Props = PageProps<'/blog/category/[slug]'>

const read = async ({ params, searchParams }: Props) => {
  const { slug } = await params
  const category = await getCategory(slug)
  if (!category) return redirectOrNotFound(`/blog/category/${slug}`)
  const page = pageNumber((await searchParams).page)
  if (!page) notFound()
  const list = await getPosts({ page, category: slug })
  if (page > 1 && !list.posts.length) notFound()
  return { category, page, list }
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { category, page, list } = await read(props)
  const title = `${category.name} guides`
  return buildMetadata({
    path: listPath(`/blog/category/${category.slug}`, page),
    title: page > 1 ? `${title}, page ${page}` : title,
    description: category.description,
    meta: category.meta,
    noIndex: list.total === 0,
  })
}

export default async function CategoryPage(props: Props) {
  const { category, list } = await read(props)
  return (
    <BlogIndex
      crumbs={[
        { label: 'Guides', href: '/blog' },
        { label: category.name, href: `/blog/category/${category.slug}` },
      ]}
      heading={category.name}
      intro={category.description}
      current={category.slug}
      list={list}
    />
  )
}
