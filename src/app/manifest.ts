import type { MetadataRoute } from 'next'

/** Name and icon for people who add the site to their phone's home screen. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Master FinServe',
    short_name: 'Master FinServe',
    start_url: '/',
    display: 'browser',
    background_color: '#ffffff',
    theme_color: '#0b2a9b',
    icons: [192, 512].map((s) => ({ src: `/images/icon-${s}.png`, sizes: `${s}x${s}`, type: 'image/png' })),
  }
}
