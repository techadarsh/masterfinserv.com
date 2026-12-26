import type { CollectionConfig, Field } from 'payload'
import { anyRole, hiddenUnless, isAdmin, isAdminField, nobody, nobodyField } from '@/access/roles'
import { phoneNumber } from '@/fields/validate'
import { tidyLead, trackLead } from '@/hooks/leads'
import { exportLeadsHandler } from '@/lib/leads/export'
import { UTM_KEYS } from '@/lib/leads/schema'
import { PRIORITIES, STAGES } from '@/lib/leads/stages'

/** Written by the website only. */
const systemOnly = { create: nobodyField, update: nobodyField }

const system = (field: Field): Field =>
  ({ ...field, access: systemOnly, admin: { ...('admin' in field ? field.admin : {}), readOnly: true } }) as Field

export const Leads: CollectionConfig = {
  slug: 'leads',
  labels: { singular: 'Lead', plural: 'Leads' },
  admin: {
    group: 'Leads',
    useAsTitle: 'name',
    defaultColumns: ['name', 'phone', 'loanProduct', 'amount', 'stage', 'followUpAt', 'createdAt'],
    listSearchableFields: ['name', 'phone', 'email', 'city'],
    hidden: hiddenUnless('admin', 'staff'),
    description: 'People who asked for a loan. Treat their details as private.',
    components: { listMenuItems: ['/components/admin/ExportLeads#ExportLeads'] },
  },
  defaultSort: '-createdAt',
  access: {
    read: anyRole('admin', 'staff'),
    create: anyRole('admin', 'staff'),
    update: anyRole('admin', 'staff'),
    delete: isAdmin,
  },
  hooks: { beforeValidate: [tidyLead], beforeChange: [trackLead] },
  endpoints: [{ path: '/export-csv', method: 'get', handler: exportLeadsHandler }],
  fields: [
    {
      type: 'tabs',
      tabs: [
        {
          label: 'Enquiry',
          fields: [
            {
              type: 'row',
              fields: [
                { name: 'name', type: 'text', required: true, maxLength: 150 },
                { name: 'phone', type: 'text', required: true, index: true, maxLength: 20, validate: phoneNumber },
              ],
            },
            {
              type: 'row',
              fields: [
                { name: 'email', type: 'email' },
                { name: 'city', type: 'text', maxLength: 150 },
              ],
            },
            {
              type: 'row',
              fields: [
                { name: 'loanProduct', label: 'Loan type', type: 'relationship', relationTo: 'loan-products' },
                { name: 'amount', label: 'Amount needed (₹)', type: 'number', min: 0 },
              ],
            },
            {
              type: 'row',
              fields: [
                { name: 'employmentType', label: 'Type of work', type: 'text', maxLength: 100 },
                { name: 'monthlyIncome', label: 'Monthly income (₹)', type: 'number', min: 0 },
              ],
            },
            { name: 'message', type: 'textarea', maxLength: 2000 },
            system({
              name: 'answers',
              label: 'Other answers from the form',
              type: 'json',
              admin: { components: { Field: '/components/admin/LeadAnswers#LeadAnswers' } },
            }),
          ],
        },
        {
          label: 'Notes and history',
          fields: [
            {
              name: 'notes',
              type: 'array',
              labels: { singular: 'Note', plural: 'Notes' },
              admin: { description: 'Your name and the time are added for you.' },
              fields: [
                { name: 'text', type: 'textarea', required: true, maxLength: 2000 },
                {
                  type: 'row',
                  fields: [
                    { name: 'author', type: 'text', admin: { readOnly: true } },
                    { name: 'at', label: 'Time', type: 'date', admin: { readOnly: true, date: { pickerAppearance: 'dayAndTime' } } },
                  ],
                },
              ],
            },
            system({
              name: 'activity',
              label: 'History (automatic)',
              type: 'array',
              admin: { initCollapsed: true },
              fields: [
                { name: 'text', type: 'textarea', required: true },
                { name: 'by', type: 'text' },
                { name: 'at', label: 'Time', type: 'date', admin: { date: { pickerAppearance: 'dayAndTime' } } },
              ],
            }),
          ],
        },
        {
          label: 'Result',
          fields: [
            { name: 'lender', type: 'relationship', relationTo: 'lenders' },
            {
              type: 'row',
              fields: [
                { name: 'disbursedAmount', label: 'Amount disbursed (₹)', type: 'number', min: 0 },
                { name: 'disbursedOn', type: 'date', admin: { date: { pickerAppearance: 'dayOnly', displayFormat: 'd MMM yyyy' } } },
              ],
            },
          ],
        },
        {
          label: 'Source and consent',
          fields: [
            system({ name: 'pageUrl', label: 'Page they wrote from', type: 'text' }),
            {
              name: 'utm',
              label: 'Advert details',
              type: 'group',
              fields: UTM_KEYS.map((name) => system({ name, type: 'text' })),
            },
            {
              name: 'consent',
              label: 'Permission given',
              type: 'group',
              admin: { description: 'Proof of what the person agreed to. Cannot be edited.' },
              fields: [
                system({ name: 'text', type: 'textarea' }),
                system({ name: 'marketing', label: 'Agreed to receive offers', type: 'checkbox' }),
                system({ name: 'marketingText', type: 'textarea' }),
                system({ name: 'at', label: 'Time', type: 'date', admin: { date: { pickerAppearance: 'dayAndTime' } } }),
                {
                  name: 'ip',
                  label: 'Internet address',
                  type: 'text',
                  access: { ...systemOnly, read: isAdminField },
                  admin: { readOnly: true },
                },
              ],
            },
            {
              name: 'ipHash',
              type: 'text',
              index: true,
              access: { ...systemOnly, read: nobodyField },
              admin: { hidden: true },
            },
          ],
        },
      ],
    },
    {
      name: 'stage',
      type: 'select',
      required: true,
      defaultValue: 'new',
      index: true,
      options: [...STAGES],
      admin: { position: 'sidebar' },
    },
    {
      name: 'closedReason',
      label: 'Why it was closed',
      type: 'text',
      maxLength: 300,
      admin: { position: 'sidebar', condition: (data) => data?.stage === 'closed' },
      validate: (value: unknown, { data }: { data: unknown }) =>
        (data as { stage?: string }).stage !== 'closed' || !!value || 'Write why, for example "Not interested" or "Rejected by lender".',
    },
    { name: 'priority', type: 'select', defaultValue: 'normal', options: [...PRIORITIES], admin: { position: 'sidebar' } },
    { name: 'followUpAt', label: 'Follow up on', type: 'date', index: true, admin: { position: 'sidebar', date: { pickerAppearance: 'dayAndTime', displayFormat: 'd MMM yyyy, h:mm a' } } },
    { name: 'assignedTo', label: 'Given to', type: 'relationship', relationTo: 'users', index: true, admin: { position: 'sidebar' } },
    {
      name: 'assignedToName',
      label: 'Given to (name)',
      type: 'text',
      access: systemOnly,
      admin: { position: 'sidebar', readOnly: true, condition: (data) => !!data?.assignedToName },
    },
    {
      name: 'source',
      type: 'text',
      maxLength: 60,
      defaultValue: 'Added by hand',
      admin: { position: 'sidebar', description: 'Website, Walk-in, Referral and so on.' },
    },
    {
      name: 'lastEnquiryAt',
      label: 'Last wrote on',
      type: 'date',
      index: true,
      access: systemOnly,
      admin: { position: 'sidebar', readOnly: true, date: { pickerAppearance: 'dayAndTime' }, description: 'Changes when the same person writes again.' },
    },
  ],
}

/** One row per form submission, used only to slow down abuse. Holds no personal data. */
export const EnquiryAttempts: CollectionConfig = {
  slug: 'enquiry-attempts',
  admin: { hidden: true },
  access: { read: nobody, create: nobody, update: nobody, delete: nobody },
  fields: [{ name: 'ipHash', type: 'text', required: true, index: true }],
}
