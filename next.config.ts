import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { withPayload } from '@payloadcms/next/withPayload'
import type { NextConfig } from 'next'

const dirname = path.dirname(fileURLToPath(import.meta.url))
const dev = process.env.NODE_ENV === 'development'

/**
 * 'unsafe-inline' for scripts is deliberate. Next and Payload both write inline scripts into every page, so a
 * strict policy would need a fresh nonce on each request and a patched admin panel. The policy still limits
 * where scripts, frames and requests may go to, and user text is never rendered as HTML.
 */
const bucket = process.env.VERCEL && process.env.S3_BUCKET
  ? process.env.S3_ENDPOINT || `https://*.amazonaws.com`
  : ''

const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ''} https://www.googletagmanager.com https://connect.facebook.net`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://www.googletagmanager.com https://*.google-analytics.com https://www.facebook.com https://i.ytimg.com",
  "font-src 'self' data:",
  `connect-src 'self'${dev ? ' ws:' : ''} https://www.googletagmanager.com https://*.google-analytics.com https://*.analytics.google.com https://www.facebook.com https://connect.facebook.net ${bucket}`.trim(),
  "media-src 'self' blob:",
  "worker-src 'self' blob:",
  'frame-src https://www.youtube-nocookie.com https://www.google.com',
  "frame-ancestors 'self'",
  "form-action 'self' https://www.facebook.com",
  "base-uri 'self'",
  "object-src 'none'",
].join('; ')

const nextConfig: NextConfig = {
  output: 'standalone',
  poweredByHeader: false,
  // No query strings: each one would be resized and stored again.
  images: { localPatterns: ['/api/media/file/**', '/_next/static/media/**', '/images/**'].map((pathname) => ({ pathname, search: '' })) },
  // Our folders in src are named one by one: `src/**` would also drop the src folders of packages.
  outputFileTracingExcludes: {
    '/*': ['.env*', 'media/**', 'private-documents/**', 'backups/**', 'docs/**', 'tests/**', 'src/{access,app,blocks,collections,components,fields,globals,hooks,lib,migrations,scripts,seed}/**', '*.md', 'Dockerfile', '*.yml'],
  },
  // The font of the PDF that banks get. It is read from the disk at run time.
  outputFileTracingIncludes: { '/*': ['assets/fonts/*.ttf'] },
  // Reads its own data files, which bundling would lose.
  serverExternalPackages: ['pdfkit'],
  turbopack: { root: dirname },
  headers: async () => [
    {
      source: '/:path*',
      headers: [
        { key: 'Strict-Transport-Security', value: 'max-age=31536000' },
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
        { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=(), usb=()' },
        { key: 'Cross-Origin-Opener-Policy', value: 'same-origin-allow-popups' },
      ],
    },
    // The two private pages write their own policy, with a fresh nonce each time (src/proxy.ts, lib/documents/lender-page.ts).
    { source: `/((?!(?:documents|lender)/[^/]+/?$).*)`, headers: [{ key: 'Content-Security-Policy', value: csp }] },
    // Customers' papers: see docs/SECURE-DOCUMENTS.md.
    ...['/documents/:path*', '/lender/:path*'].map((source) => ({
      source,
      headers: [
        { key: 'Referrer-Policy', value: 'no-referrer' },
        { key: 'X-Frame-Options', value: 'DENY' },
        { key: 'X-Robots-Tag', value: 'noindex, nofollow, noarchive' },
        { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
        { key: 'Cross-Origin-Resource-Policy', value: 'same-origin' },
      ],
    })),
    // Files and answers behind those pages can never run or show anything, whatever is in them.
    ...['/documents/:ref/:path+', '/lender/:ref/:path+', '/api/leads/:id/documents/:path*'].map((source) => ({
      source,
      headers: [{ key: 'Content-Security-Policy', value: "sandbox; default-src 'none'; frame-ancestors 'none'" }],
    })),
    ...['/admin/:path*', '/api/:path*'].map((source) => ({
      source,
      headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }],
    })),
  ],
}

export default withPayload(nextConfig, { devBundleServerPackages: false })
