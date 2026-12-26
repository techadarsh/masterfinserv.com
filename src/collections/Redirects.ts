import type { CollectionConfig } from 'payload'
import { contentAccess, has, hiddenUnless, isSiteRead } from '@/access/roles'
import { revalidateCollection } from '@/hooks/revalidate'
import { checkFrom, checkTo, normalisePath } from '@/lib/redirects'

export const Redirects: CollectionConfig = {
  slug: 'redirects',
  labels: { singular: 'Redirect', plural: 'Redirects' },
  admin: {
    group: 'Content',
    hidden: hiddenUnless('admin', 'editor'),
    useAsTitle: 'from',
    defaultColumns: ['from', 'to', 'permanent', 'updatedAt'],
    description:
      'Sends an old address to a new one. It works only when nothing is published at the old address. Renaming an article or loan type adds one for you.',
  },
  access: { ...contentAccess, read: ({ req }) => has(req.user, 'admin', 'editor') || isSiteRead(req) },
  hooks: revalidateCollection,
  fields: [
    {
      name: 'from',
      label: 'Old address',
      type: 'text',
      required: true,
      unique: true,
      index: true,
      validate: (value: unknown) => checkFrom(value),
      hooks: { beforeValidate: [({ value }) => (typeof value === 'string' && checkFrom(value) === true ? normalisePath(value) : value)] },
      admin: { description: 'The part after your domain, for example /blog/old-name' },
    },
    {
      name: 'to',
      label: 'New address',
      type: 'text',
      required: true,
      validate: (value: unknown, { siblingData }: { siblingData: unknown }) => {
        const from = (siblingData as { from?: string }).from
        if (typeof value === 'string' && from && normalisePath(value) === normalisePath(from)) return 'The new address is the same as the old one.'
        return checkTo(value)
      },
      hooks: { beforeValidate: [({ value }) => (typeof value === 'string' ? value.trim() : value)] },
      admin: { description: 'A page on this site such as /loans/personal-loan, or a full https:// address.' },
    },
    {
      name: 'permanent',
      label: 'The move is permanent',
      type: 'checkbox',
      defaultValue: true,
      admin: { description: 'Leave ticked unless the old address will come back.' },
    },
  ],
}
