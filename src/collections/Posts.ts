import type { CollectionConfig } from 'payload'
import { contentAccess, hiddenUnless, has, isSiteRead } from '@/access/roles'
import { editor } from '@/fields/editor'
import { seoField } from '@/fields/seo'
import { orderField, slugField } from '@/fields/slug'
import { revalidateCollection } from '@/hooks/revalidate'
import { withSlugRedirects } from '@/hooks/slugRedirects'
import { contentAdmin, publishable } from './content'

export const Categories: CollectionConfig = {
  slug: 'categories',
  labels: { singular: 'Article topic', plural: 'Article topics' },
  access: { ...contentAccess, read: ({ req }) => has(req.user, 'admin', 'editor') || isSiteRead(req) },
  hooks: revalidateCollection,
  admin: { group: 'Content', useAsTitle: 'name', hidden: hiddenUnless('admin', 'editor') },
  defaultSort: 'order',
  fields: [
    { name: 'name', type: 'text', required: true },
    { name: 'description', type: 'textarea' },
    seoField,
    slugField('name'),
    orderField,
  ],
}

const day = { date: { pickerAppearance: 'dayOnly' as const, displayFormat: 'd MMM yyyy' } }

export const Posts: CollectionConfig = {
  ...publishable,
  slug: 'posts',
  labels: { singular: 'Article', plural: 'Articles' },
  admin: {
    ...contentAdmin,
    group: 'Content',
    useAsTitle: 'title',
    defaultColumns: ['title', 'category', 'author', 'publishedAt', '_status'],
    preview: (doc) => (doc?.id ? `/api/preview?collection=posts&id=${String(doc.id)}` : null),
    description: 'Guides for the blog. Name a real author and reviewer: Google and readers trust them more.',
  },
  defaultSort: '-publishedAt',
  hooks: withSlugRedirects(
    {
      ...publishable.hooks,
      beforeChange: [
        ({ data }) => {
          if (data._status === 'published' && !data.publishedAt) data.publishedAt = new Date().toISOString()
          return data
        },
      ],
    },
    '/blog',
  ),
  fields: [
    {
      type: 'tabs',
      tabs: [
        {
          label: 'Article',
          fields: [
            { name: 'title', type: 'text', required: true, maxLength: 140 },
            {
              name: 'excerpt',
              label: 'Summary',
              type: 'textarea',
              required: true,
              maxLength: 320,
              admin: { description: 'Two sentences shown in the article list.' },
            },
            { name: 'cover', label: 'Cover photo', type: 'upload', relationTo: 'media' },
            { name: 'content', type: 'richText', editor, required: true },
          ],
        },
        { label: 'Google and sharing', fields: [seoField] },
      ],
    },
    slugField('title', ['category']),
    { name: 'category', label: 'Topic', type: 'relationship', relationTo: 'categories', admin: { position: 'sidebar' } },
    { name: 'tags', type: 'text', hasMany: true, admin: { position: 'sidebar' } },
    {
      name: 'author',
      type: 'relationship',
      relationTo: 'team',
      filterOptions: { isAuthor: { equals: true } },
      admin: { position: 'sidebar' },
    },
    {
      name: 'reviewer',
      label: 'Checked by',
      type: 'relationship',
      relationTo: 'team',
      filterOptions: { isAuthor: { equals: true } },
      admin: { position: 'sidebar' },
    },
    {
      name: 'publishedAt',
      label: 'Date shown on the article',
      type: 'date',
      index: true,
      admin: { ...day, position: 'sidebar', description: 'Filled in when you publish. Use "Schedule publish" to publish later.' },
    },
    { name: 'lastReviewedAt', label: 'Last checked on', type: 'date', admin: { ...day, position: 'sidebar' } },
    {
      name: 'relatedProduct',
      label: 'Related loan type',
      type: 'relationship',
      relationTo: 'loan-products',
      admin: { position: 'sidebar' },
    },
  ],
}
