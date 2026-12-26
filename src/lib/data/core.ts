import 'server-only'
import config from '@payload-config'
import { unstable_cache } from 'next/cache'
import { getPayload, type CollectionSlug, type GlobalSlug } from 'payload'
import { SITE_CONTEXT } from '@/access/roles'

export const payloadClient = () => getPayload({ config })

/** Reads as the public website: published only, no private fields, at every depth. */
export const asSite = () => ({ overrideAccess: false as const, context: { ...SITE_CONTEXT }, depth: 1 })

type Tag = CollectionSlug | GlobalSlug

/**
 * Tags are collection and global slugs; saving one of them in the panel clears every reader that lists it.
 * The hourly refresh is only a safety net for changes made outside the running app, such as the seed.
 */
export const cached = <A extends unknown[], T>(
  key: string,
  tags: Tag[],
  read: (...args: A) => Promise<T>,
  revalidate = 3600,
): ((...args: A) => Promise<T>) => unstable_cache(read, [key], { tags, revalidate })

/** A relation that is a draft, deleted or private comes back as a bare id. Treat that as "not there". */
export const related = <T extends object>(value: T | number | null | undefined): T | null =>
  value && typeof value === 'object' ? value : null

export const relatedList = <T extends object>(values: (T | number)[] | null | undefined): T[] =>
  (values ?? []).filter((v): v is T => !!v && typeof v === 'object')
