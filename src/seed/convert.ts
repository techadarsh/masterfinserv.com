import type { Block, CollectionSlug, Field, TabAsField } from 'payload'

export type Json = Record<string, unknown>

export type ConvertContext = {
  /** Slug to id, or null when there is no such document (yet). */
  resolve: (collection: CollectionSlug, slug: string) => Promise<number | string | null>
  markdown: (text: string) => unknown
  warn: (message: string) => void
  /** Called for every relation that could not be found. */
  missing: (path: string, collection: string, slug: string) => void
}

type Named = Extract<Field, { name: string }> | (TabAsField & { type: 'tab'; name: string })

/** Fields as they appear in the data: rows, collapsibles and unnamed tabs disappear. */
export function dataFields(fields: Field[]): Map<string, Named> {
  const out = new Map<string, Named>()
  const add = (list: Field[]) => {
    for (const field of list) {
      if (field.type === 'tabs')
        for (const tab of field.tabs) {
          if ('name' in tab && tab.name) out.set(tab.name, { ...tab, type: 'tab' } as unknown as Named)
          else add(tab.fields)
        }
      else if ('name' in field && field.name) out.set(field.name, field as Named)
      else if ('fields' in field) add(field.fields)
    }
  }
  add(fields)
  return out
}

/** Friendlier names allowed in the content files. */
const ALIASES: Record<string, Record<string, string>> = {
  hero: { subheading: 'body' },
  whyUs: { items: 'points' },
}

const IGNORED = new Set(['id', 'blockType', 'blockName', 'createdAt', 'updatedAt'])

export async function convertFields(
  fields: Field[],
  source: Json,
  ctx: ConvertContext,
  at = '',
  aliases: Record<string, string> = {},
): Promise<Json> {
  const known = dataFields(fields)
  const out: Json = {}
  for (const [givenKey, value] of Object.entries(source)) {
    const key = aliases[givenKey] && !known.has(givenKey) ? aliases[givenKey] : givenKey
    const path = at ? `${at}.${givenKey}` : givenKey
    const field = known.get(key)
    if (!field) {
      if (!IGNORED.has(key)) ctx.warn(`${path}: no such field, ignored`)
      continue
    }
    if (value === undefined) continue
    const converted = await convertValue(field, value, ctx, path)
    if (converted !== undefined) out[key] = converted
  }
  return out
}

async function convertValue(field: Named, value: unknown, ctx: ConvertContext, path: string): Promise<unknown> {
  switch (field.type) {
    case 'group':
    case 'tab':
      return value && typeof value === 'object' && !Array.isArray(value)
        ? convertFields(field.fields, value as Json, ctx, path)
        : undefined

    case 'array': {
      if (!Array.isArray(value)) return undefined
      const only = [...dataFields(field.fields).keys()]
      return Promise.all(
        value.map((row, i) =>
          // ["a@b.c"] is accepted for a list whose rows have a single field.
          convertFields(
            field.fields,
            row && typeof row === 'object' ? (row as Json) : { [only[0] ?? 'value']: row },
            ctx,
            `${path}[${i}]`,
          ),
        ),
      )
    }

    case 'blocks': {
      if (!Array.isArray(value)) return undefined
      const rows: Json[] = []
      for (const [i, row] of (value as Json[]).entries()) {
        const slug = String(row?.blockType ?? '')
        const block = (field.blocks as Block[]).find((b) => b.slug === slug)
        if (!block) {
          ctx.warn(`${path}[${i}]: unknown section "${slug}", skipped`)
          continue
        }
        rows.push({
          ...(await convertFields(block.fields, row, ctx, `${path}[${i}:${slug}]`, ALIASES[slug])),
          blockType: slug,
        })
      }
      return rows
    }

    case 'richText':
      if (typeof value !== 'string') return value
      return value.trim() ? ctx.markdown(value) : null

    case 'relationship':
    case 'upload': {
      const collection = (Array.isArray(field.relationTo) ? field.relationTo[0] : field.relationTo) as CollectionSlug
      const one = async (ref: unknown) => {
        if (typeof ref !== 'string') return ref
        if (!ref) return null
        const id = await ctx.resolve(collection, ref)
        if (id === null) ctx.missing(path, collection, ref)
        return id
      }
      if (!('hasMany' in field && field.hasMany)) return one(value)
      const ids = await Promise.all((Array.isArray(value) ? value : [value]).map(one))
      return ids.filter((id) => id !== null && id !== undefined)
    }

    case 'select':
    case 'radio':
      return typeof value === 'number' ? String(value) : value === '' ? null : value

    case 'text':
      if ('hasMany' in field && field.hasMany && value !== null && !Array.isArray(value)) return [value]
      return value

    case 'date':
      return value === '' ? null : value

    default:
      return value
  }
}
