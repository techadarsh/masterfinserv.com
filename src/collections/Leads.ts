import type { CollectionConfig, Field } from 'payload'
import { anyRole, hiddenUnless, isAdmin, isAdminField, nobody, nobodyField } from '@/access/roles'
import { phoneNumber } from '@/fields/validate'
import { guardLeadSort, tidyLead, trackLead } from '@/hooks/leads'
import { leadEndpoints } from '@/lib/crm/endpoints'
import { followLead, forgetLead, guardHandover } from '@/lib/documents/hooks'
import { documentEndpoints } from '@/lib/documents/staff'
import { exportLeadsHandler } from '@/lib/leads/export'
import { UTM_KEYS } from '@/lib/leads/schema'
import { PRIORITIES, STAGES } from '@/lib/leads/stages'

/** Written by the website only. */
const systemOnly = { create: nobodyField, update: nobodyField }

const system = (field: Field): Field =>
  ({ ...field, access: systemOnly, admin: { ...('admin' in field ? field.admin : {}), readOnly: true } }) as Field

/** A paid out loan without amount or date would make every total wrong. */
const whenDisbursed = (message: string) => (value: unknown, { data }: { data: unknown }) =>
  (data as { stage?: string }).stage !== 'disbursed' || !!value || message

/** These are changed with the buttons of the panel once the lead exists, so the form asks for them only on a new lead. */
const NEW_ONLY = (name: string) => `/components/admin/leads/CreateFieldsClient#${name}`

export const Leads: CollectionConfig = {
  slug: 'leads',
  labels: { singular: 'Lead', plural: 'Leads' },
  admin: {
    group: 'Leads',
    useAsTitle: 'name',
    defaultColumns: ['name', 'phone', 'loanProduct', 'amount', 'stage', 'followUpAt', 'createdAt'],
    listSearchableFields: ['name', 'phone', 'email', 'city'],
    hidden: hiddenUnless('admin', 'staff'),
    description:
      'People who asked for a loan. Treat their details as private. A lead nobody has worked on for 24 months is deleted by itself, unless its follow-up date is still to come.',
    components: {
      listMenuItems: ['/components/admin/ExportLeads#ExportLeads'],
      views: { list: { Component: '/components/admin/leads/LeadsView#LeadsView' } },
    },
  },
  defaultSort: '-createdAt',
  access: {
    read: anyRole('admin', 'staff'),
    create: anyRole('admin', 'staff'),
    update: anyRole('admin', 'staff'),
    delete: isAdmin,
  },
  hooks: { beforeOperation: [guardLeadSort], beforeValidate: [tidyLead], beforeChange: [guardHandover, trackLead], afterChange: [followLead], afterDelete: [forgetLead] },
  endpoints: [{ path: '/export-csv', method: 'get', handler: exportLeadsHandler }, ...leadEndpoints, ...documentEndpoints],
  fields: [
    { name: 'desk', type: 'ui', admin: { disableListColumn: true, components: { Field: '/components/admin/leads/LeadPanel#LeadPanelField' } } },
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
          label: 'Result',
          fields: [
            { name: 'lender', type: 'relationship', relationTo: 'lenders' },
            {
              type: 'row',
              fields: [
                { name: 'disbursedAmount', label: 'Amount disbursed (₹)', type: 'number', min: 0, validate: whenDisbursed('Write the amount the lender paid out.') },
                { name: 'disbursedOn', type: 'date', validate: whenDisbursed('Choose the day the lender paid out.'), admin: { date: { pickerAppearance: 'dayOnly', displayFormat: 'd MMM yyyy' } } },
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
              admin: { description: 'Proof of what the person agreed to. Only an admin can record that it was withdrawn.' },
              fields: [
                system({ name: 'text', type: 'textarea' }),
                system({ name: 'marketing', label: 'Agreed to receive offers', type: 'checkbox' }),
                system({ name: 'marketingText', type: 'textarea' }),
                system({ name: 'at', label: 'Time', type: 'date', admin: { date: { pickerAppearance: 'dayAndTime' } } }),
                {
                  name: 'withdrawnAt',
                  label: 'Permission withdrawn on',
                  type: 'date',
                  access: { create: nobodyField, update: isAdminField },
                  admin: {
                    date: { pickerAppearance: 'dayOnly', displayFormat: 'd MMM yyyy' },
                    description: 'Fill in when the person asks us to stop, then close the lead. To erase their details, delete the lead.',
                  },
                },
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
    // Notes and history are shown and written in the panel at the top, so they are kept out of the form: saving an
    // open form must never put back an older list.
    {
      name: 'notes',
      type: 'array',
      labels: { singular: 'Note', plural: 'Notes' },
      admin: { disabled: true },
      fields: [
        { name: 'text', type: 'textarea', required: true, maxLength: 2000 },
        { name: 'author', type: 'text' },
        { name: 'at', type: 'date' },
      ],
    },
    {
      name: 'activity',
      type: 'array',
      access: systemOnly,
      admin: { disabled: true },
      fields: [
        { name: 'text', type: 'textarea', required: true },
        { name: 'by', type: 'text' },
        { name: 'at', type: 'date' },
      ],
    },
    {
      name: 'stage',
      type: 'select',
      required: true,
      defaultValue: 'new',
      index: true,
      options: [...STAGES],
      admin: { position: 'sidebar', components: { Field: NEW_ONLY('StageOnCreate') } },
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
    { name: 'followUpAt', label: 'Follow up on', type: 'date', index: true, admin: { position: 'sidebar', components: { Field: NEW_ONLY('FollowUpOnCreate') }, date: { pickerAppearance: 'dayAndTime', displayFormat: 'd MMM yyyy, h:mm a' } } },
    { name: 'assignedTo', label: 'Given to', type: 'relationship', relationTo: 'users', index: true, admin: { position: 'sidebar', components: { Field: '/components/admin/leads/CreateFields#AssigneeOnCreate' } } },
    {
      name: 'assignedToName',
      label: 'Given to (name)',
      type: 'text',
      access: systemOnly,
      admin: { hidden: true },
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
