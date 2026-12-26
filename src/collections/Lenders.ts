import type { CollectionConfig } from 'payload'
import { readContentForLeads } from '@/access/roles'
import { orderField, slugField } from '@/fields/slug'
import { webAddress } from '@/fields/validate'
import { contentAdmin, publishable } from './content'

export const Lenders: CollectionConfig = {
  ...publishable,
  slug: 'lenders',
  labels: { singular: 'Lender', plural: 'Lenders' },
  access: { ...publishable.access, read: readContentForLeads },
  admin: {
    ...contentAdmin,
    group: 'Loan products',
    useAsTitle: 'name',
    defaultColumns: ['name', 'type', 'showOnSite', 'order', '_status'],
    description:
      'Banks and finance companies you actually work with. Add a logo only when the lender has given permission.',
  },
  defaultSort: 'order',
  fields: [
    { name: 'name', type: 'text', required: true },
    {
      name: 'type',
      type: 'select',
      required: true,
      options: [
        { label: 'Bank', value: 'bank' },
        { label: 'NBFC (finance company)', value: 'nbfc' },
        { label: 'Housing finance company', value: 'hfc' },
        { label: 'Small finance bank', value: 'sfb' },
      ],
    },
    { name: 'logo', type: 'upload', relationTo: 'media' },
    { name: 'website', type: 'text', validate: webAddress },
    slugField('name', [], false),
    {
      name: 'showOnSite',
      label: 'Show on the website',
      type: 'checkbox',
      defaultValue: true,
      admin: { position: 'sidebar', description: 'Turn off to keep using the lender in leads only.' },
    },
    orderField,
  ],
}
