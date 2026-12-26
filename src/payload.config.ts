import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { postgresAdapter } from '@payloadcms/db-postgres'
import { nodemailerAdapter } from '@payloadcms/email-nodemailer'
import { s3Storage } from '@payloadcms/storage-s3'
import { buildConfig, defaultLoggerOptions } from 'payload'
import sharp from 'sharp'

import { has, isAdmin } from '@/access/roles'
import { Cities } from '@/collections/Cities'
import { documentCollections } from '@/collections/Documents'
import { EnquiryAttempts, Leads } from '@/collections/Leads'
import { Lenders } from '@/collections/Lenders'
import { LoanProducts } from '@/collections/LoanProducts'
import { Media } from '@/collections/Media'
import { Offers } from '@/collections/Offers'
import { Faqs, Pages } from '@/collections/Pages'
import { Redirects } from '@/collections/Redirects'
import { Team, Testimonials } from '@/collections/People'
import { Categories, Posts } from '@/collections/Posts'
import { Users } from '@/collections/Users'
import { editor } from '@/fields/editor'
import { friendly } from '@/fields/friendly'
import { DocumentSettings } from '@/globals/documents'
import { AboutPage, HomePage, Navigation } from '@/globals/pages'
import { Calculators, CrmSettings, EnquiryForm, SeoSettings, SiteSettings } from '@/globals/settings'
import { isCronRequest } from '@/lib/cron'
import { safeError } from '@/lib/safe-error'
import { migrations } from '@/migrations'

const dirname = path.dirname(fileURLToPath(import.meta.url))
const env = process.env

/** Origins whose cookies are accepted. Anything else could be a forged request from another site. */
const origins = [env.SITE_URL, env.VERCEL_URL && `https://${env.VERCEL_URL}`]
  .filter((o): o is string => !!o)
  .map((o) => o.replace(/\/+$/, ''))

export default buildConfig({
  secret: env.PAYLOAD_SECRET || '',
  csrf: origins,
  cors: origins,
  graphQL: { disable: true },
  telemetry: false,
  // Database errors quote the values of the query, which can be a customer's details.
  logger: { options: { serializers: { err: safeError } }, destination: defaultLoggerOptions },
  // Order here is the order in the menu.
  collections: [
    Leads,
    Posts,
    Categories,
    Faqs,
    Testimonials,
    Team,
    Pages,
    Redirects,
    Cities,
    Media,
    LoanProducts,
    Lenders,
    Offers,
    Users,
    EnquiryAttempts,
    ...documentCollections,
  ].map(friendly),
  globals: [HomePage, AboutPage, Navigation, SiteSettings, EnquiryForm, Calculators, SeoSettings, CrmSettings, DocumentSettings].map(friendly),
  admin: {
    user: Users.slug,
    avatar: 'default',
    importMap: { baseDir: dirname },
    theme: 'light',
    dateFormat: 'd MMM yyyy, h:mm a',
    meta: { titleSuffix: ' | Master FinServe admin', robots: 'noindex, nofollow', defaultOGImageType: 'off' },
    components: {
      graphics: { Logo: '/components/admin/Brand#LoginLogo', Icon: '/components/admin/Brand#BrandIcon' },
      beforeNavLinks: ['/components/admin/Brand#NavBrand'],
      providers: ['/components/admin/KeepHistory#KeepHistory', '/components/admin/FocusField#FocusField'],
      views: { dashboard: { Component: '/components/admin/dashboard/Dashboard#Dashboard' } },
    },
  },
  editor,
  typescript: { outputFile: path.resolve(dirname, 'payload-types.ts') },
  db: postgresAdapter({
    push: false,
    migrationDir: path.resolve(dirname, 'migrations'),
    prodMigrations: migrations,
    pool: { connectionString: env.DATABASE_URL || '' },
  }),
  sharp,
  upload: { limits: { fileSize: 10 * 1024 * 1024 }, abortOnLimit: true },
  email: env.SMTP_HOST
    ? nodemailerAdapter({
        defaultFromAddress: env.EMAIL_FROM || env.SMTP_USER || '',
        defaultFromName: env.EMAIL_FROM_NAME || 'Master FinServe',
        // A mail server that is down must not stop the website from starting.
        skipVerify: true,
        transportOptions: {
          host: env.SMTP_HOST,
          port: Number(env.SMTP_PORT || 587),
          secure: Number(env.SMTP_PORT) === 465,
          auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASS } : undefined,
          connectionTimeout: 10_000,
          greetingTimeout: 10_000,
          socketTimeout: 20_000,
        },
      })
    : undefined,
  jobs: {
    access: {
      run: ({ req }) => has(req.user, 'admin') || isCronRequest(req.headers),
      queue: ({ req }) => has(req.user, 'admin'),
      cancel: ({ req }) => has(req.user, 'admin'),
    },
    jobsCollectionOverrides: ({ defaultJobsCollection }) => ({
      ...defaultJobsCollection,
      access: { read: isAdmin, create: isAdmin, update: isAdmin, delete: isAdmin },
    }),
  },
  plugins: [
    s3Storage({
      enabled: Boolean(env.S3_BUCKET),
      collections: { media: true },
      bucket: env.S3_BUCKET || '',
      // Vercel limits request bodies to 4.5 MB, so there the browser uploads straight to the bucket.
      clientUploads: env.VERCEL ? { access: ({ req }) => has(req.user, 'admin', 'editor') } : false,
      config: {
        region: env.S3_REGION || 'auto',
        endpoint: env.S3_ENDPOINT || undefined,
        forcePathStyle: Boolean(env.S3_ENDPOINT),
        credentials: {
          accessKeyId: env.S3_ACCESS_KEY_ID || '',
          secretAccessKey: env.S3_SECRET_ACCESS_KEY || '',
        },
      },
    }),
  ],
  onInit: (payload) => {
    if (env.NODE_ENV === 'production' && (env.PAYLOAD_SECRET ?? '').length < 32)
      payload.logger.error('PAYLOAD_SECRET is shorter than 32 characters. Logins can be forged: set a long random value.')
    if (env.NODE_ENV === 'production' && !env.SITE_URL)
      payload.logger.warn('SITE_URL is not set. Links, canonical addresses and cross-site protection need it.')
  },
})
