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
  outputFileTracingExcludes: {
    '/*': ['.env*', 'media/**', 'backups/**', 'docs/**', 'tests/**', 'src/**', '*.md', 'Dockerfile', '*.yml'],
  },
  turbopack: { root: dirname },
  headers: async () => [
    {
      source: '/:path*',
      headers: [
        { key: 'Content-Security-Policy', value: csp },
        { key: 'Strict-Transport-Security', value: 'max-age=31536000' },
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
        { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=(), usb=()' },
        { key: 'Cross-Origin-Opener-Policy', value: 'same-origin-allow-popups' },
      ],
    },
    ...['/admin/:path*', '/api/:path*'].map((source) => ({
      source,
      headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }],
    })),
  ],
}

export default withPayload(nextConfig, { devBundleServerPackages: false })
