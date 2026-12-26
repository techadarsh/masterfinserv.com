import type { Block, CollectionConfig, Field, GlobalConfig } from 'payload'

/** Names every list row by its content, so a closed row still says what it is. */
const nameRows = (fields: Field[]): Field[] =>
  fields.map((field): Field => {
    if (field.type === 'tabs')
      return { ...field, tabs: field.tabs.map((tab) => ({ ...tab, fields: nameRows(tab.fields) })) }
    if (field.type === 'blocks')
      return { ...field, blocks: field.blocks.map((b): Block => ({ ...b, fields: nameRows(b.fields) })) }
    if (field.type === 'array') {
      const singular = field.labels && 'singular' in field.labels ? field.labels.singular : null
      return {
        ...field,
        fields: nameRows(field.fields),
        admin: {
          ...field.admin,
          components: {
            ...field.admin?.components,
            RowLabel: {
              path: '/components/admin/RowLabel#RowLabel',
              clientProps: { noun: typeof singular === 'string' ? singular : 'Row' },
            },
          },
        },
      }
    }
    if ('fields' in field && Array.isArray(field.fields)) return { ...field, fields: nameRows(field.fields) } as Field
    return field
  })

/** Owner-friendly panel defaults: readable rows, no developer "API" tab. */
export const friendly = <T extends CollectionConfig | GlobalConfig>(config: T): T => ({
  ...config,
  admin: { ...config.admin, hideAPIURL: true },
  fields: nameRows(config.fields),
})
