import './globals.css'
import type { Metadata, Viewport } from 'next'
import localFont from 'next/font/local'
import type { ReactNode } from 'react'
import { Analytics } from '@/components/site/Analytics'
import { Announcement } from '@/components/site/Announcement'
import { Footer } from '@/components/site/Footer'
import { Header } from '@/components/site/Header'
import { PreviewBar } from '@/components/site/PreviewBar'
import { StickyBar } from '@/components/site/StickyBar'
import { getNavigation, getSeo, getSettings } from '@/lib/data'
import { JsonLd, organizationJsonLd, websiteJsonLd } from '@/lib/seo'
import { siteIndexable, siteUrl } from '@/lib/site-url'

// Pages render per request from tagged caches, so the build needs no database.
export const dynamic = 'force-dynamic'

const anek = localFont({
  src: '../../../node_modules/@fontsource-variable/anek-latin/files/anek-latin-latin-wdth-normal.woff2',
  variable: '--font-anek',
  weight: '100 800',
  declarations: [{ prop: 'font-stretch', value: '75% 125%' }],
  adjustFontFallback: false, // globals.css has two, for normal and expanded text
})
/** Only the ₹ sign (2 kB). It sits in Anek's 81 kB "extended" file, which nothing else here needs. */
const rupee = localFont({
  src: '../fonts/anek-latin-rupee.woff2',
  variable: '--font-rupee',
  weight: '100 800',
  declarations: [
    { prop: 'font-stretch', value: '75% 125%' },
    { prop: 'unicode-range', value: 'U+20B9' },
  ],
  adjustFontFallback: false,
})

export const viewport: Viewport = { themeColor: '#ffffff', viewportFit: 'cover' }

export async function generateMetadata(): Promise<Metadata> {
  const seo = await getSeo()
  return {
    metadataBase: new URL(siteUrl()),
    robots: siteIndexable() ? undefined : { index: false, follow: false },
    title: { default: seo.defaultTitle || 'Master FinServe', template: seo.titleTemplate || '%s | Master FinServe' },
    description: seo.defaultDescription || undefined,
    verification: {
      google: seo.googleVerification || undefined,
      other: seo.bingVerification ? { 'msvalidate.01': seo.bingVerification } : undefined,
    },
    // Phone numbers are already links where they should be.
    formatDetection: { telephone: false, address: false, email: false },
  }
}

export default async function FrontendLayout({ children }: { children: ReactNode }) {
  const [settings, nav, seo] = await Promise.all([getSettings(), getNavigation(), getSeo()])
  return (
    <html lang="en-IN" className={`${anek.variable} ${rupee.variable}`} data-scroll-behavior="smooth">
      <body>
        <a
          href="#main"
          className="sr-only z-30 rounded-field bg-ink px-5 py-3 font-bold text-white focus:not-sr-only focus:fixed focus:left-3 focus:top-3"
        >
          Skip to the page content
        </a>
        <PreviewBar />
        <Announcement settings={settings} />
        <Header settings={settings} nav={nav} />
        <main id="main" tabIndex={-1} className="outline-none">
          {children}
        </main>
        <Footer settings={settings} nav={nav} tracking={!!(seo.ga4Id || seo.metaPixelId)} />
        <StickyBar settings={settings} />
        <Analytics ga4Id={seo.ga4Id} metaPixelId={seo.metaPixelId} />
        <JsonLd data={organizationJsonLd(settings)} />
        <JsonLd data={websiteJsonLd(settings)} />
      </body>
    </html>
  )
}
