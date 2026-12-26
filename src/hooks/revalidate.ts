import { revalidateTag } from 'next/cache'
import type {
  CollectionAfterChangeHook,
  CollectionAfterDeleteHook,
  GlobalAfterChangeHook,
} from 'payload'

/** Every cache tag is the slug of the collection or global it came from. */
const refresh = (tag: string, context: Record<string, unknown>) => {
  // Scripts (seed, migrations) run outside Next, where revalidateTag throws.
  if (!context.disableRevalidate) revalidateTag(tag, { expire: 0 })
}

const afterChange: CollectionAfterChangeHook = ({ collection, doc, req }) => {
  refresh(collection.slug, req.context)
  return doc
}

const afterDelete: CollectionAfterDeleteHook = ({ collection, doc, req }) => {
  refresh(collection.slug, req.context)
  return doc
}

export const revalidateCollection = { afterChange: [afterChange], afterDelete: [afterDelete] }

export const revalidateGlobal: GlobalAfterChangeHook = ({ global, doc, req }) => {
  refresh(global.slug, req.context)
  return doc
}
