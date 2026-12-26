import type { CollectionConfig } from 'payload'
import { editor } from '@/fields/editor'
import { seoField } from '@/fields/seo'
import { orderField, slugField } from '@/fields/slug'
import { CITY_PAGE_MIN_CHARS, plainTextLength } from '@/lib/cities'
import { contentAdmin, publishable } from './content'

export const Cities: CollectionConfig = {
  ...publishable,
  slug: 'cities',
  labels: { singular: 'City', plural: 'Cities' },
  admin: {
    ...contentAdmin,
    group: 'Content',
    useAsTitle: 'name',
    defaultColumns: ['name', 'state', 'tier', 'hasPage', '_status'],
    description:
      'Cities are named on the Locations page. Give a city its own page only when you have something real and local to say: Google punishes copied city pages.',
  },
  defaultSort: 'order',
  fields: [
    { name: 'name', type: 'text', required: true },
    { name: 'state', type: 'text', required: true },
    {
      name: 'tier',
      type: 'select',
      required: true,
      defaultValue: '2',
      options: [
        { label: 'Tier 1 (metro)', value: '1' },
        { label: 'Tier 2', value: '2' },
        { label: 'Tier 3', value: '3' },
      ],
    },
    {
      name: 'hasPage',
      label: 'Give this city its own page',
      type: 'checkbox',
      defaultValue: false,
      validate: (value: unknown, { siblingData }: { siblingData: unknown }) => {
        if (!value) return true
        const length = plainTextLength((siblingData as { localContent?: unknown }).localContent)
        return (
          length >= CITY_PAGE_MIN_CHARS ||
          `Write at least ${CITY_PAGE_MIN_CHARS} characters of local text first (now ${length}).`
        )
      },
    },
    { name: 'localContent', label: 'Local text', type: 'richText', editor },
    {
      name: 'faqs',
      label: 'Local questions',
      type: 'array',
      fields: [
        { name: 'q', label: 'Question', type: 'text', required: true },
        { name: 'a', label: 'Answer', type: 'textarea', required: true },
      ],
    },
    seoField,
    slugField('name'),
    orderField,
  ],
}
