import { APIError, type CollectionConfig } from 'payload'
import { orderField, slugField } from '@/fields/slug'
import { webAddress } from '@/fields/validate'
import { contentAdmin, publishable } from './content'

export const Team: CollectionConfig = {
  ...publishable,
  slug: 'team',
  labels: { singular: 'Team member', plural: 'Team members' },
  admin: {
    ...contentAdmin,
    group: 'Content',
    useAsTitle: 'name',
    defaultColumns: ['name', 'role', 'showOnAbout', 'isAuthor', '_status'],
    description: 'Real people only. Shown on the About page and as article authors.',
  },
  defaultSort: 'order',
  fields: [
    { name: 'name', type: 'text', required: true },
    { name: 'role', label: 'Job title', type: 'text' },
    { name: 'photo', type: 'upload', relationTo: 'media' },
    { name: 'bio', label: 'About this person', type: 'textarea' },
    { name: 'credentials', label: 'Experience and qualifications', type: 'textarea' },
    slugField('name', [], false),
    { name: 'showOnAbout', label: 'Show on the About page', type: 'checkbox', defaultValue: false, admin: { position: 'sidebar' } },
    { name: 'isAuthor', label: 'Writes or checks articles', type: 'checkbox', defaultValue: false, admin: { position: 'sidebar' } },
    orderField,
  ],
}

const CONSENT = 'You can publish this only after the customer has agreed. Save it as a draft until then.'

export const Testimonials: CollectionConfig = {
  ...publishable,
  slug: 'testimonials',
  labels: { singular: 'Customer review', plural: 'Customer reviews' },
  admin: {
    ...contentAdmin,
    group: 'Content',
    useAsTitle: 'name',
    defaultColumns: ['name', 'city', 'loanProduct', 'consentConfirmed', '_status'],
    description: 'Only real customers, in their own words. With no published reviews, this section is hidden on the website.',
  },
  defaultSort: 'order',
  hooks: {
    ...publishable.hooks,
    // Second lock: also covers scheduled publishing and any route that skips field validation.
    beforeChange: [
      ({ data, originalDoc }) => {
        const consent = data.consentConfirmed ?? originalDoc?.consentConfirmed
        if (data._status === 'published' && consent !== true) throw new APIError(CONSENT, 400, null, true)
        return data
      },
    ],
  },
  fields: [
    { name: 'name', type: 'text', required: true },
    { name: 'city', type: 'text' },
    { name: 'loanProduct', label: 'Loan type', type: 'relationship', relationTo: 'loan-products' },
    { name: 'quote', label: 'What they said', type: 'textarea', required: true, maxLength: 600 },
    { name: 'photo', type: 'upload', relationTo: 'media' },
    { name: 'videoUrl', label: 'YouTube video link', type: 'text', validate: webAddress },
    {
      name: 'consentConfirmed',
      label: 'The customer agreed in writing to show their name, words and photo here',
      type: 'checkbox',
      defaultValue: false,
      validate: (value: unknown) => value === true || CONSENT,
    },
    slugField('name', [], false),
    orderField,
  ],
}
