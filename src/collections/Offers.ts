import type { CollectionConfig } from 'payload'
import { orderField, slugField } from '@/fields/slug'
import { after } from '@/fields/validate'
import { offerState } from '@/lib/offers'
import { contentAdmin, publishable } from './content'

const STATE_LABELS = { draft: 'Draft', scheduled: 'Scheduled', live: 'Live', expired: 'Expired' }

const dateTime = { date: { pickerAppearance: 'dayAndTime' as const, displayFormat: 'd MMM yyyy, h:mm a' } }

export const Offers: CollectionConfig = {
  ...publishable,
  slug: 'offers',
  labels: { singular: 'Offer', plural: 'Offers' },
  admin: {
    ...contentAdmin,
    group: 'Loan products',
    useAsTitle: 'title',
    defaultColumns: ['title', 'liveStatus', 'loanProduct', 'startsAt', 'endsAt', 'pinned'],
    description:
      'Offers appear on the website at the start time and disappear by themselves at the end time. "Live" means visitors can see it now.',
  },
  defaultSort: 'order',
  // The Status column is worked out from these, so always load them.
  forceSelect: { startsAt: true, endsAt: true, _status: true },
  fields: [
    { name: 'title', type: 'text', required: true, maxLength: 100 },
    { name: 'summary', type: 'textarea', required: true, maxLength: 300 },
    {
      name: 'terms',
      label: 'Terms and conditions',
      type: 'textarea',
      required: true,
      admin: { description: 'Who gives the offer, who can get it, and the main conditions. Always shown with the offer.' },
    },
    {
      type: 'row',
      fields: [
        { name: 'startsAt', label: 'Starts', type: 'date', admin: { ...dateTime, description: 'Empty: starts when published.' } },
        {
          name: 'endsAt',
          label: 'Ends',
          type: 'date',
          admin: { ...dateTime, description: 'Empty: stays until you remove it.' },
          validate: after('startsAt', 'The end must be later than the start.'),
        },
      ],
    },
    {
      type: 'row',
      fields: [
        { name: 'loanProduct', label: 'Loan type', type: 'relationship', relationTo: 'loan-products' },
        { name: 'lender', type: 'relationship', relationTo: 'lenders' },
      ],
    },
    {
      type: 'row',
      fields: [
        { name: 'badge', type: 'text', maxLength: 30, admin: { description: 'Short tag, for example "Lower fee".' } },
        { name: 'ctaLabel', label: 'Button text', type: 'text', maxLength: 40, defaultValue: 'Ask about this offer' },
      ],
    },
    { name: 'image', type: 'upload', relationTo: 'media' },
    slugField('title', [], false),
    { name: 'pinned', label: 'Always show first', type: 'checkbox', defaultValue: false, admin: { position: 'sidebar' } },
    orderField,
    {
      name: 'liveStatus',
      label: 'On the website',
      type: 'text',
      virtual: true,
      admin: { readOnly: true, position: 'sidebar', disableListFilter: true, description: 'Worked out from the dates.' },
      hooks: { afterRead: [({ data }) => STATE_LABELS[offerState(data ?? {})]] },
    },
  ],
}
