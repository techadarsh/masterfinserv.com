import '../(frontend)/globals.css'
import type { Metadata, Viewport } from 'next'
import localFont from 'next/font/local'
import type { ReactNode } from 'react'
import { Logo } from '@/components/brand/Logo'
import { SITE_NAME } from '@/lib/documents/policy'

/** Private pages: no menu, no analytics, no links that lead away by accident. The fonts are those of the website. */
export const dynamic = 'force-dynamic'

const anek = localFont({
  src: '../../../node_modules/@fontsource-variable/anek-latin/files/anek-latin-latin-wdth-normal.woff2',
  variable: '--font-anek',
  weight: '100 800',
  declarations: [{ prop: 'font-stretch', value: '75% 125%' }],
  adjustFontFallback: false,
})
const rupee = localFont({
  src: '../fonts/anek-latin-rupee.woff2',
  variable: '--font-rupee',
  weight: '100 800',
  declarations: [
    { prop: 'font-stretch', value: '75% 125%' },
    { prop: 'unicode-range', value: 'U+20B9' },
  ],
  adjustFontFallback: false,
  preload: false,
})

export const viewport: Viewport = { themeColor: '#ffffff', viewportFit: 'cover' }
export const metadata: Metadata = {
  title: `Send your documents | ${SITE_NAME}`,
  robots: { index: false, follow: false, nocache: true },
  referrer: 'no-referrer',
  formatDetection: { telephone: false, address: false, email: false },
}

export default function SecureLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en-IN" className={`${anek.variable} ${rupee.variable}`}>
      <body>
        <header className="border-b border-rule">
          <div className="mx-auto flex min-h-16 w-full max-w-[40rem] items-center px-4 text-[1.25rem] text-ink sm:px-6">
            <Logo name={SITE_NAME} />
          </div>
        </header>
        <main id="main" className="mx-auto w-full max-w-[40rem] px-4 pb-14 pt-6 sm:px-6 sm:pt-10">
          {children}
        </main>
      </body>
    </html>
  )
}
