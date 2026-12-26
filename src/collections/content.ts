import type { CollectionConfig } from 'payload'
import { contentAccess, hiddenUnless } from '@/access/roles'
import { revalidateCollection } from '@/hooks/revalidate'

/** Shared behaviour of everything the owner can draft, schedule and publish. */
export const publishable = {
  access: contentAccess,
  hooks: revalidateCollection,
  versions: { drafts: { schedulePublish: true }, maxPerDoc: 20 },
} satisfies Partial<CollectionConfig>

export const contentAdmin = {
  hidden: hiddenUnless('admin', 'editor'),
} satisfies CollectionConfig['admin']
