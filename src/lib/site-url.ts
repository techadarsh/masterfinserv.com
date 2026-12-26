/** Public address without a trailing slash. Read at run time, so one build works on every domain. */
export const siteUrl = (): string =>
  (
    process.env.SITE_URL ||
    (process.env.VERCEL_PROJECT_PRODUCTION_URL && `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`) ||
    'http://localhost:3100'
  ).replace(/\/+$/, '')

/** Search engines stay out until the owner says the site is ready. Read at run time. */
export const siteIndexable = (): boolean => process.env.SITE_INDEXABLE?.trim().toLowerCase() === 'true'
