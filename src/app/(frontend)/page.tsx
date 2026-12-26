import type { Metadata } from 'next'
import { HomeSectionView } from '@/components/sections'
import { getHome } from '@/lib/data'
import { buildMetadata } from '@/lib/seo'

export async function generateMetadata(): Promise<Metadata> {
  const { meta } = await getHome()
  return buildMetadata({ path: '/', meta, fullTitle: true })
}

export default async function HomePage() {
  const { sections } = await getHome()
  return sections.map((s, i) => <HomeSectionView key={s.id ?? i} section={s} />)
}
