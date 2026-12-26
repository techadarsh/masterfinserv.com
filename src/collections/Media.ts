import path from 'path'
import type { CollectionConfig } from 'payload'
import { anyRole, has, hiddenUnless, isSiteRead } from '@/access/roles'
import { revalidateCollection } from '@/hooks/revalidate'

export const Media: CollectionConfig = {
  slug: 'media',
  labels: { singular: 'Photo or file', plural: 'Photos and files' },
  admin: {
    group: 'Content',
    hidden: hiddenUnless('admin', 'editor'),
    description: 'Photos, logos and PDF files used on the website. Anything uploaded here can be opened by anyone who has the link.',
  },
  access: {
    // The files themselves are public; the list of files is not.
    read: ({ req, isReadingStaticFile }) =>
      !!isReadingStaticFile || isSiteRead(req) || has(req.user, 'admin', 'editor'),
    create: anyRole('admin', 'editor'),
    update: anyRole('admin', 'editor'),
    delete: anyRole('admin', 'editor'),
  },
  hooks: revalidateCollection,
  upload: {
    staticDir: process.env.MEDIA_DIR || path.resolve(process.cwd(), 'media'),
    // No SVG: an SVG can carry scripts that run on our own domain.
    mimeTypes: ['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/gif', 'application/pdf'],
    adminThumbnail: 'thumb',
    focalPoint: true,
    imageSizes: [
      { name: 'thumb', width: 320, formatOptions: { format: 'webp', options: { quality: 78 } } },
      { name: 'card', width: 768, formatOptions: { format: 'webp', options: { quality: 78 } } },
      { name: 'hero', width: 1600, formatOptions: { format: 'webp', options: { quality: 78 } } },
      {
        name: 'og',
        width: 1200,
        height: 630,
        position: 'centre',
        formatOptions: { format: 'jpeg', options: { quality: 82 } },
      },
    ],
  },
  fields: [
    {
      name: 'alt',
      label: 'Describe the picture',
      type: 'text',
      required: true,
      admin: { description: 'One short sentence for people who cannot see it, and for Google.' },
    },
  ],
}
