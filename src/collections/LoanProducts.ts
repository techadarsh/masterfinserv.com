import type { CollectionConfig, Field } from 'payload'
import { readContentForLeads } from '@/access/roles'
import { editor } from '@/fields/editor'
import { seoField } from '@/fields/seo'
import { orderField, slugField } from '@/fields/slug'
import { notBelow } from '@/fields/validate'
import { withSlugRedirects } from '@/hooks/slugRedirects'
import { contentAdmin, publishable } from './content'

export const LOAN_ICONS = [
  { label: 'Personal loan', value: 'personal-loan' },
  { label: 'Business loan', value: 'business-loan' },
  { label: 'Loan against property', value: 'loan-against-property' },
  { label: 'Doctor loan', value: 'doctor-loan' },
  { label: 'Home loan', value: 'home-loan' },
  { label: 'Car loan', value: 'car-loan' },
  { label: 'Two-wheeler loan', value: 'two-wheeler-loan' },
  { label: 'Education loan', value: 'education-loan' },
  { label: 'Gold loan', value: 'gold-loan' },
  { label: 'Balance transfer', value: 'balance-transfer' },
  { label: 'Working capital', value: 'working-capital' },
  { label: 'Machinery loan', value: 'machinery-loan' },
  { label: 'Credit card', value: 'credit-card' },
  { label: 'Rupee sign (any other loan)', value: 'other' },
]

const lines = (name: string, label: string, description?: string): Field => ({
  name,
  label,
  type: 'text',
  hasMany: true,
  maxLength: 300,
  admin: { description: description ?? 'Type one point and press Enter, then type the next.' },
})

export const LoanProducts: CollectionConfig = {
  ...publishable,
  slug: 'loan-products',
  labels: { singular: 'Loan type', plural: 'Loan types' },
  access: { ...publishable.access, read: readContentForLeads },
  hooks: withSlugRedirects(publishable.hooks, '/loans'),
  admin: {
    ...contentAdmin,
    group: 'Loan products',
    useAsTitle: 'name',
    defaultColumns: ['name', 'rateMin', 'rateMax', 'featured', 'order', '_status'],
    preview: (doc) => (doc?.id ? `/api/preview?collection=loan-products&id=${String(doc.id)}` : null),
    description: 'Each loan type has its own page on the website. Empty boxes are simply not shown.',
  },
  defaultSort: 'order',
  fields: [
    {
      type: 'tabs',
      tabs: [
        {
          label: 'Basics',
          fields: [
            { name: 'name', type: 'text', required: true, maxLength: 80 },
            {
              name: 'shortDescription',
              type: 'textarea',
              required: true,
              maxLength: 240,
              admin: { description: 'One or two sentences shown in lists and at the top of the page.' },
            },
            { name: 'intro', label: 'Main text', type: 'richText', editor },
            lines('features', 'What makes it useful'),
          ],
        },
        {
          label: 'Rates and amounts',
          description:
            'Shown with "Indicative, as of <date>. The lender decides the final rate and charges." Update the date whenever you change a rate.',
          fields: [
            {
              type: 'row',
              fields: [
                { name: 'rateMin', label: 'Rate from (% a year)', type: 'number', min: 0, max: 60, admin: { step: 0.05 } },
                {
                  name: 'rateMax',
                  label: 'Rate up to (% a year)',
                  type: 'number',
                  min: 0,
                  max: 60,
                  admin: { step: 0.05 },
                  validate: notBelow('rateMin', 'This must be the same as or higher than "Rate from".'),
                },
                {
                  name: 'ratesAsOf',
                  label: 'Rates checked on',
                  type: 'date',
                  admin: { date: { pickerAppearance: 'dayOnly', displayFormat: 'd MMM yyyy' } },
                  validate: (value: unknown, { siblingData }: { siblingData: unknown }) => {
                    const row = siblingData as { rateMin?: number | null; rateMax?: number | null }
                    return (row.rateMin == null && row.rateMax == null) || value
                      ? true
                      : 'Enter the date you checked these rates. It is shown next to the rate.'
                  },
                },
              ],
            },
            { name: 'rateNote', type: 'text', maxLength: 300 },
            {
              type: 'row',
              fields: [
                { name: 'amountMin', label: 'Smallest amount (₹)', type: 'number', min: 0 },
                {
                  name: 'amountMax',
                  label: 'Largest amount (₹)',
                  type: 'number',
                  min: 0,
                  validate: notBelow('amountMin', 'This must be the same as or higher than the smallest amount.'),
                },
              ],
            },
            {
              type: 'row',
              fields: [
                { name: 'tenureMinMonths', label: 'Shortest period (months)', type: 'number', min: 1, max: 480 },
                {
                  name: 'tenureMaxMonths',
                  label: 'Longest period (months)',
                  type: 'number',
                  min: 1,
                  max: 480,
                  validate: notBelow('tenureMinMonths', 'This must be the same as or longer than the shortest period.'),
                },
              ],
            },
            {
              name: 'typicalTime',
              label: 'Usual time taken',
              type: 'text',
              admin: { description: 'For example "3 to 7 working days after documents are complete". Do not promise a time.' },
            },
            { name: 'feesNote', label: 'Fees and charges', type: 'textarea' },
          ],
        },
        {
          label: 'Eligibility and documents',
          fields: [
            lines('eligibility', 'Who can apply'),
            lines('documentsSalaried', 'Documents: salaried'),
            lines('documentsSelfEmployed', 'Documents: self-employed'),
          ],
        },
        {
          label: 'Questions and links',
          fields: [
            {
              name: 'faqs',
              label: 'Common questions',
              type: 'array',
              labels: { singular: 'Question', plural: 'Questions' },
              admin: { initCollapsed: true },
              fields: [
                { name: 'q', label: 'Question', type: 'text', required: true },
                { name: 'a', label: 'Answer', type: 'textarea', required: true },
              ],
            },
            { name: 'lenders', type: 'relationship', relationTo: 'lenders', hasMany: true },
            {
              name: 'relatedProducts',
              label: 'Related loan types',
              type: 'relationship',
              relationTo: 'loan-products',
              hasMany: true,
              filterOptions: ({ id }) => (id ? { id: { not_equals: id } } : true),
            },
            {
              name: 'calculatorDefaults',
              label: 'EMI calculator starts with',
              type: 'group',
              fields: [
                {
                  type: 'row',
                  fields: [
                    { name: 'amount', label: 'Amount (₹)', type: 'number', min: 0 },
                    { name: 'rate', label: 'Rate (% a year)', type: 'number', min: 0, max: 60 },
                    { name: 'months', type: 'number', min: 1, max: 480 },
                  ],
                },
              ],
            },
          ],
        },
        { label: 'Google and sharing', fields: [seoField] },
      ],
    },
    slugField('name'),
    {
      name: 'icon',
      type: 'select',
      defaultValue: 'other',
      options: LOAN_ICONS,
      admin: { position: 'sidebar' },
    },
    {
      name: 'featured',
      label: 'Show on the home page',
      type: 'checkbox',
      defaultValue: false,
      admin: { position: 'sidebar' },
    },
    orderField,
  ],
}
