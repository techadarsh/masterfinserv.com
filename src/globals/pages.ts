import type { GlobalConfig } from 'payload'
import { anyRole, has, hiddenUnless, isSiteRead } from '@/access/roles'
import { homeBlocks } from '@/blocks/home'
import { editor } from '@/fields/editor'
import { seoField } from '@/fields/seo'
import { link, webAddress } from '@/fields/validate'
import { revalidateGlobal } from '@/hooks/revalidate'

const contentGlobal = {
  access: {
    read: ({ req }) => has(req.user, 'admin', 'editor') || isSiteRead(req),
    update: anyRole('admin', 'editor'),
    readVersions: anyRole('admin', 'editor'),
  },
  hooks: { afterChange: [revalidateGlobal] },
} satisfies Partial<GlobalConfig>

const hidden = hiddenUnless('admin', 'editor')

export const HomePage: GlobalConfig = {
  ...contentGlobal,
  slug: 'home-page',
  label: 'Home page',
  admin: { group: 'Content', hidden, description: 'Drag sections to change their order. Switch off what you do not need.' },
  versions: { max: 20 },
  fields: [
    {
      name: 'sections',
      type: 'blocks',
      labels: { singular: 'Section', plural: 'Sections' },
      blocks: homeBlocks,
      admin: { initCollapsed: true },
    },
    seoField,
  ],
}

export const AboutPage: GlobalConfig = {
  ...contentGlobal,
  slug: 'about-page',
  label: 'About page',
  admin: { group: 'Content', hidden, description: 'Your story, photos, awards and videos. Empty parts are not shown.' },
  versions: { max: 20 },
  fields: [
    { name: 'heading', type: 'text', maxLength: 120 },
    { name: 'intro', label: 'Short introduction', type: 'textarea', maxLength: 600 },
    { name: 'story', label: 'Our story', type: 'richText', editor },
    {
      name: 'photos',
      type: 'array',
      labels: { singular: 'Photo', plural: 'Photos' },
      fields: [
        { name: 'image', type: 'upload', relationTo: 'media', required: true },
        { name: 'caption', type: 'text' },
      ],
    },
    {
      name: 'awards',
      type: 'array',
      labels: { singular: 'Award', plural: 'Awards' },
      fields: [
        { name: 'title', type: 'text', required: true },
        { name: 'issuer', label: 'Given by', type: 'text' },
        { name: 'year', type: 'number', min: 2000, max: 2100 },
        { name: 'image', type: 'upload', relationTo: 'media' },
      ],
    },
    {
      name: 'videos',
      type: 'array',
      labels: { singular: 'Video', plural: 'Videos' },
      fields: [
        { name: 'title', type: 'text', required: true },
        { name: 'url', label: 'YouTube link', type: 'text', required: true, validate: webAddress },
      ],
    },
    seoField,
  ],
}

export const Navigation: GlobalConfig = {
  ...contentGlobal,
  slug: 'navigation',
  label: 'Menus',
  admin: { group: 'Content', hidden, description: 'Links at the top and bottom of every page.' },
  fields: [
    {
      name: 'headerLinks',
      label: 'Top menu',
      type: 'array',
      maxRows: 8,
      labels: { singular: 'Link', plural: 'Links' },
      fields: [
        {
          type: 'row',
          fields: [
            { name: 'label', type: 'text', required: true, maxLength: 40 },
            { name: 'href', label: 'Link', type: 'text', required: true, validate: link },
          ],
        },
      ],
    },
    {
      name: 'footerColumns',
      label: 'Footer columns',
      type: 'array',
      maxRows: 5,
      labels: { singular: 'Column', plural: 'Columns' },
      fields: [
        { name: 'heading', type: 'text', required: true, maxLength: 40 },
        {
          name: 'links',
          type: 'array',
          labels: { singular: 'Link', plural: 'Links' },
          fields: [
            {
              type: 'row',
              fields: [
                { name: 'label', type: 'text', required: true, maxLength: 60 },
                { name: 'href', label: 'Link', type: 'text', required: true, validate: link },
              ],
            },
          ],
        },
      ],
    },
  ],
}
