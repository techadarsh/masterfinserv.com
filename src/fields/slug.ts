import type { CollectionSlug, Field, FieldHook, TextFieldSingleValidation } from 'payload'
import { text } from 'payload/shared'
import { slugify } from '@/lib/slug'

/** Fills an empty slug from another field and keeps automatic ones unique. */
const fillSlug =
  (source: string): FieldHook =>
  async ({ value, data, originalDoc, collection, req }) => {
    if (typeof value === 'string' && value.trim()) return slugify(value)
    const from = data?.[source] ?? originalDoc?.[source]
    const base = typeof from === 'string' ? slugify(from) : ''
    if (!base || !collection) return undefined
    for (let n = 1; n < 50; n++) {
      const slug = n === 1 ? base : `${base}-${n}`
      const { totalDocs } = await req.payload.count({
        collection: collection.slug as CollectionSlug,
        where: {
          and: [
            { slug: { equals: slug } },
            ...(originalDoc?.id ? [{ id: { not_equals: originalDoc.id } }] : []),
          ],
        },
        req,
      })
      if (!totalDocs) return slug
    }
    return `${base}-${Date.now()}`
  }

export const slugField = (source: string, reserved: string[] = [], hasPage = true): Field => ({
  name: 'slug',
  label: 'Web address name',
  type: 'text',
  unique: true,
  index: true,
  validate: ((value, options) => {
    if (value && reserved.includes(value)) return 'This address is already used by another part of the site.'
    return text(value as string, options)
  }) as TextFieldSingleValidation,
  // A copy gets its own address from its own title.
  hooks: { beforeValidate: [fillSlug(source)], beforeDuplicate: [() => ''] },
  admin: {
    position: 'sidebar',
    description: hasPage
      ? 'The last part of the page link. Leave empty to create it for you. Changing it later breaks old links.'
      : 'Used internally. Leave empty to create it for you.',
  },
})

export const orderField: Field = {
  name: 'order',
  label: 'Position in lists',
  type: 'number',
  defaultValue: 100,
  index: true,
  admin: { position: 'sidebar', description: 'Lower numbers show first.' },
}
