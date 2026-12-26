import type { CollectionConfig } from 'payload'
import { editor } from '@/fields/editor'
import { seoField } from '@/fields/seo'
import { orderField, slugField } from '@/fields/slug'
import { contentAdmin, publishable } from './content'

/** Addresses that belong to fixed routes, so a page may not take them. */
export const RESERVED_SLUGS = [
  'loans', 'offers', 'lenders', 'calculators', 'blog', 'locations', 'about', 'contact', 'apply',
  'admin', 'api', '_next', 'sitemap', 'robots', 'sitemap-xml', 'robots-txt', 'media',
]

export const Pages: CollectionConfig = {
  ...publishable,
  slug: 'pages',
  labels: { singular: 'Page', plural: 'Pages' },
  admin: {
    ...contentAdmin,
    group: 'Content',
    useAsTitle: 'title',
    defaultColumns: ['title', 'slug', 'lastUpdated', '_status'],
    description: 'Privacy policy, terms, disclaimer and any other simple page. The website footer links to the legal ones, so keep them published.',
  },
  defaultSort: 'order',
  fields: [
    {
      type: 'tabs',
      tabs: [
        {
          label: 'Page',
          fields: [
            { name: 'title', type: 'text', required: true },
            { name: 'content', type: 'richText', editor, required: true },
          ],
        },
        { label: 'Google and sharing', fields: [seoField] },
      ],
    },
    slugField('title', RESERVED_SLUGS),
    {
      name: 'lastUpdated',
      label: 'Last updated on',
      type: 'date',
      admin: { position: 'sidebar', date: { pickerAppearance: 'dayOnly', displayFormat: 'd MMM yyyy' } },
    },
    orderField,
  ],
}

export const Faqs: CollectionConfig = {
  ...publishable,
  slug: 'faqs',
  labels: { singular: 'Common question', plural: 'Common questions' },
  admin: {
    ...contentAdmin,
    group: 'Content',
    useAsTitle: 'question',
    defaultColumns: ['question', 'group', 'showOnHome', 'order', '_status'],
    description: 'General questions. Questions about one loan type belong on that loan type.',
  },
  defaultSort: 'order',
  fields: [
    { name: 'question', type: 'text', required: true },
    { name: 'answer', type: 'textarea', required: true },
    {
      name: 'group',
      type: 'select',
      required: true,
      defaultValue: 'general',
      options: [
        { label: 'General', value: 'general' },
        { label: 'How it works', value: 'process' },
        { label: 'Fees', value: 'fees' },
        { label: 'Eligibility', value: 'eligibility' },
      ],
    },
    { name: 'showOnHome', label: 'Show on the home page', type: 'checkbox', defaultValue: false, admin: { position: 'sidebar' } },
    slugField('question', [], false),
    orderField,
  ],
}
