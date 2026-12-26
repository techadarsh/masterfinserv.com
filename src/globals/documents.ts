import { APIError, type Field, type GlobalConfig } from 'payload'
import { hiddenUnless, isAdmin } from '@/access/roles'
import { DEFAULT_BUSINESS, DEFAULT_SALARIED, toPapers, type ChecklistRow } from '@/lib/documents/checklist'
import { DEFAULT_CONSENT, KEEP_AFTER_FINISH, KEEP_AT_MOST } from '@/lib/documents/policy'

const papers = (name: string, label: string, description: string, defaultValue: ChecklistRow[]): Field => ({
  name,
  label,
  type: 'array',
  minRows: 1,
  maxRows: 15,
  labels: { singular: 'Document', plural: 'Documents' },
  admin: { description, initCollapsed: true },
  defaultValue,
  fields: [
    {
      type: 'row',
      fields: [
        { name: 'label', label: 'What the customer reads', type: 'text', required: true, maxLength: 80 },
        {
          name: 'fileName', label: 'File name for the bank', type: 'text', required: true, maxLength: 40,
          admin: { description: 'Short, for example PAN. Each one must be different.' },
          validate: (value: unknown) => /^[A-Za-z0-9][A-Za-z0-9 -]*$/.test(String(value ?? '')) || 'Use English letters, digits, spaces and dashes only.',
        },
      ],
    },
    { name: 'help', label: 'Help with an example', type: 'textarea', maxLength: 400 },
    {
      name: 'helpUrl', label: 'Help link (optional)', type: 'text', maxLength: 300,
      validate: (value: unknown) => !value || /^https:\/\/\S+$/.test(String(value)) || 'Start with https://',
    },
    {
      type: 'row',
      fields: [
        { name: 'required', label: 'Must be sent', type: 'checkbox', defaultValue: true },
        { name: 'min', label: 'Fewest files', type: 'number', required: true, min: 1, max: 12, defaultValue: 1 },
        {
          name: 'max', label: 'Most files', type: 'number', required: true, min: 1, max: 12, defaultValue: 1,
          validate: (value: unknown, { siblingData }: { siblingData: unknown }) =>
            (typeof value === 'number' && value >= ((siblingData as ChecklistRow).min ?? 1) && value <= 12) || 'From the fewest number up to 12.',
        },
      ],
    },
  ],
})

const days = (name: string, label: string, max: number, defaultValue: number, description?: string): Field => ({
  name, label, type: 'number', required: true, min: 1, max, defaultValue, admin: { step: 1, description },
})

export const DocumentSettings: GlobalConfig = {
  slug: 'document-settings',
  label: 'Document settings',
  access: { read: isAdmin, update: isAdmin, readVersions: isAdmin },
  admin: {
    group: 'Settings',
    hidden: hiddenUnless('admin'),
    description: 'What customers are asked to send, how long links work and when papers are deleted. Changes apply to new requests.',
  },
  hooks: {
    beforeChange: [
      ({ data }) => {
        for (const list of [data.salaried, data.business] as ChecklistRow[][]) {
          const keys = toPapers(list ?? []).map((p) => p.key)
          if (new Set(keys).size !== keys.length) throw new APIError('Two documents have the same file name. Give each its own.', 400, null, true)
        }
        return data
      },
    ],
  },
  fields: [
    {
      type: 'tabs',
      tabs: [
        {
          label: 'Documents to ask for',
          fields: [
            papers('salaried', 'Salaried customers', 'Never ask for OTP, card or bank login. The Aadhaar number is never typed: customers send a masked copy.', DEFAULT_SALARIED),
            papers('business', 'Business owners, doctors and self-employed', 'Income tax returns and registration take the place of salary slips.', DEFAULT_BUSINESS),
          ],
        },
        {
          label: 'Links and limits',
          fields: [
            days('customerDays', 'Customer link works for (days)', 30, 7),
            days('lenderDays', 'Lender link works for (days)', 30, 7),
            { name: 'maxDownloads', label: 'Downloads allowed for each lender link', type: 'number', min: 1, max: 500, admin: { step: 1, description: 'A ZIP counts as one. Leave empty for no limit.' } },
            days('maxFileMb', 'Largest file (MB)', 10, 10),
          ],
        },
        {
          label: 'Permission and deletion',
          fields: [
            { name: 'consentText', label: 'Permission the customer must tick', type: 'textarea', required: true, maxLength: 1200, defaultValue: DEFAULT_CONSENT },
            days('keepAfterFinish', 'Delete after the lead is paid out or closed (days)', KEEP_AFTER_FINISH, KEEP_AFTER_FINISH, `The privacy policy promises ${KEEP_AFTER_FINISH} days, so this can be shorter but not longer.`),
            days('keepAtMost', 'Delete at the latest after upload (days)', KEEP_AT_MOST, KEEP_AT_MOST, `The privacy policy promises ${KEEP_AT_MOST} days, so this can be shorter but not longer.`),
          ],
        },
      ],
    },
  ],
}
