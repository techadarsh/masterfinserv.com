import '@fontsource-variable/anek-latin/wdth.css'
import './globals.css'
import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import { getSeo } from '@/lib/data'
import { siteUrl } from '@/lib/site-url'

// Pages render per request from tagged caches, so the build needs no database.
export const dynamic = 'force-dynamic'

export async function generateMetadata(): Promise<Metadata> {
  const seo = await getSeo()
  return {
    metadataBase: new URL(siteUrl()),
    title: { default: seo.defaultTitle || 'Master FinServe', template: seo.titleTemplate || '%s | Master FinServe' },
    description: seo.defaultDescription || undefined,
  }
}

export default function FrontendLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en-IN">
      <body>{children}</body>
    </html>
  )
}
