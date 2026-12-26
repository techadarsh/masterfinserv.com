/**
 * Loads starter content into the database. Safe to run again and again:
 *   pnpm seed            adds what is missing and updates what nobody has edited
 *   pnpm seed --force    also overwrites edited and re-creates deleted documents
 *   pnpm seed --dir <x>  reads JSON from another folder
 */
import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import config from '@payload-config'
import { convertMarkdownToLexical, editorConfigFactory } from '@payloadcms/richtext-lexical'
import { getPayload, type CollectionSlug, type GlobalSlug, type Payload } from 'payload'
import { MIN_PASSWORD } from '@/collections/Users'
import { editor } from '@/fields/editor'
import { slugify } from '@/lib/slug'
import { convertFields, type ConvertContext, type Json } from './convert'

const args = process.argv.slice(2)
const FORCE = args.includes('--force')
const dirFlag = args.indexOf('--dir')
const DIR = path.resolve(
  (dirFlag >= 0 && args[dirFlag + 1]) || path.join(path.dirname(fileURLToPath(import.meta.url)), 'content'),
)

/** Referenced collections come first; loops are closed by the second pass. */
const COLLECTIONS: { slug: CollectionSlug; name: string }[] = [
  { slug: 'categories', name: 'name' },
  { slug: 'lenders', name: 'name' },
  { slug: 'team', name: 'name' },
  { slug: 'loan-products', name: 'name' },
  { slug: 'offers', name: 'title' },
  { slug: 'posts', name: 'title' },
  { slug: 'faqs', name: 'question' },
  { slug: 'pages', name: 'title' },
  { slug: 'cities', name: 'name' },
]

/** What the seed wrote last time. A newer `updatedAt` on the document means a person has edited it. */
type Receipt = { id?: number | string; hash: string; updatedAt: string; incomplete: boolean }

const context = { disableRevalidate: true }
const count = { created: 0, updated: 0, unchanged: 0, edited: 0, deleted: 0, failed: 0 }
const warnings = new Map<string, number>()
const warn = (message: string) => {
  // Item numbers are noise when every entry has the same problem.
  const key = message.replace(/\[\d+\]/g, '[]')
  warnings.set(key, (warnings.get(key) ?? 0) + 1)
}
const problems: string[] = []
const hash = (value: unknown) => createHash('sha256').update(JSON.stringify(value)).digest('hex')
const reason = (error: unknown): string => {
  const e = error as { message?: string; data?: { errors?: { path?: string; message?: string }[] } }
  const details = (e.data?.errors ?? []).map((x) => `${x.path}: ${x.message}`).join('; ')
  return details || e.message || String(error)
}

function load(name: string): unknown {
  const file = path.join(DIR, `${name}.json`)
  if (!existsSync(file)) {
    warn(`${name}.json is missing, skipped`)
    return null
  }
  try {
    return JSON.parse(readFileSync(file, 'utf8'))
  } catch (error) {
    count.failed++
    problems.push(`${name}.json cannot be read: ${reason(error)}`)
    return null
  }
}

async function seedAdmin(payload: Payload): Promise<void> {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase()
  const password = process.env.ADMIN_PASSWORD
  if (!email || !password) {
    const { totalDocs } = await payload.count({ collection: 'users' })
    if (!totalDocs)
      warn('ADMIN_EMAIL and ADMIN_PASSWORD are not set and there is no login yet. Until one exists, ANYONE who opens /admin can become the admin.')
    return
  }
  const { totalDocs } = await payload.count({ collection: 'users', where: { email: { equals: email } } })
  if (totalDocs) return console.log(`Admin ${email}: already there, password not touched`)
  if (password.length < MIN_PASSWORD) {
    count.failed++
    problems.push(`ADMIN_PASSWORD needs at least ${MIN_PASSWORD} characters. Admin not created.`)
    return
  }
  await payload.create({
    collection: 'users',
    data: { email, password, name: process.env.ADMIN_NAME || 'Admin', role: 'admin' },
    context,
  })
  console.log(`Admin ${email}: created`)
}

/** Uploads lender-logos/*.png|webp to media. lenders.json refers to them by file name. */
async function seedLogos(payload: Payload): Promise<void> {
  const dir = path.join(DIR, 'lender-logos')
  const lenders = load('lenders')
  if (!existsSync(dir) || !Array.isArray(lenders)) return
  for (const file of readdirSync(dir).filter((f) => /\.(png|webp)$/.test(f))) {
    const lender = (lenders as Json[]).find((l) => l.logo === file)
    if (!lender) {
      warn(`lender-logos/${file} is not used in lenders.json, skipped`)
      continue
    }
    const key = `seed:media:${file}`
    const filePath = path.join(dir, file)
    const fingerprint = createHash('sha256').update(readFileSync(filePath)).digest('hex')
    const receipt = await payload.kv.get<Receipt>(key)
    const { docs } = await payload.find({ collection: 'media', where: { filename: { equals: file } }, depth: 0, limit: 1 })
    const existing = docs[0]
    if (!FORCE && !existing && receipt) {
      count.deleted++
      continue
    }
    if (existing && (receipt?.hash === fingerprint || (!receipt && !FORCE))) {
      count.unchanged++
      continue
    }
    if (existing && receipt && receipt.updatedAt !== existing.updatedAt && !FORCE) {
      count.edited++
      continue
    }
    try {
      const data = { alt: `${String(lender.name)} logo` }
      const doc = existing
        ? await payload.update({ collection: 'media', id: existing.id, data, filePath, overwriteExistingFiles: true, context })
        : await payload.create({ collection: 'media', data, filePath, context })
      await payload.kv.set(key, { id: doc.id, hash: fingerprint, updatedAt: doc.updatedAt, incomplete: false } satisfies Receipt)
      count[existing ? 'updated' : 'created']++
    } catch (error) {
      count.failed++
      problems.push(`lender-logos/${file}: ${reason(error)}`)
    }
  }
}

async function run(payload: Payload): Promise<void> {
  const editorConfig = await editorConfigFactory.fromEditor({ config: payload.config, editor })
  const ids = new Map<string, number | string | null>()

  const findId = async (collection: CollectionSlug, slug: string) => {
    const key = `${collection}:${slug}`
    if (ids.get(key) == null) {
      const { docs } = await payload.find({
        collection,
        where: collection === 'media' ? { filename: { equals: slug } } : { slug: { equals: slug } },
        depth: 0,
        limit: 1,
      })
      ids.set(key, docs[0]?.id ?? null)
    }
    return ids.get(key) ?? null
  }

  /** `final` is false on the first pass, when a missing relation may still be created later. */
  const convert = async (fields: ConvertFields, source: Json, label: string, final: boolean) => {
    let incomplete = false
    const ctx: ConvertContext = {
      resolve: findId,
      markdown: (text) => convertMarkdownToLexical({ editorConfig, markdown: text }),
      warn: (message) => {
        if (!final) warn(`${label} ${message}`)
      },
      missing: (at, collection, slug) => {
        incomplete = true
        if (final) warn(`${label} ${at}: "${slug}" was not found in ${collection}, left empty`)
      },
    }
    return { data: await convertFields(fields, source, ctx), incomplete }
  }

  const newest = async (collection: CollectionSlug, id: number | string) => {
    const doc = await payload.findByID({ collection, id, depth: 0, draft: true, disableErrors: true })
    return doc ? { updatedAt: String((doc as { updatedAt?: string }).updatedAt) } : null
  }

  await seedLogos(payload)

  const again: (() => Promise<void>)[] = []

  for (const { slug: collection, name } of COLLECTIONS) {
    const entries = load(collection)
    if (entries === null) continue
    if (!Array.isArray(entries)) {
      count.failed++
      problems.push(`${collection}.json must be a list.`)
      continue
    }
    const settings = payload.collections[collection].config
    const hasDrafts = !!settings.versions?.drafts
    const seen = new Set<string>()

    for (const entry of entries as Json[]) {
      const slug = slugify(String(entry.slug || entry[name] || ''))
      const label = `${collection}/${slug || '(no name)'}`
      if (!slug || seen.has(slug)) {
        count.failed++
        problems.push(`${label}: ${slug ? 'appears twice' : 'has no slug or name'}, skipped`)
        continue
      }
      seen.add(slug)

      const { status, _status, ...source } = entry
      const wanted = (_status ?? status) === 'draft' ? 'draft' : 'published'
      const key = `seed:${collection}:${slug}`
      const receipt = await payload.kv.get<Receipt>(key)
      const fingerprint = hash(entry)
      // By id first, so a document whose address was changed by the owner is still recognised.
      let id = receipt?.id !== undefined && (await newest(collection, receipt.id)) ? receipt.id : null
      id ??= await findId(collection, slug)

      if (!FORCE) {
        if (id === null && receipt) {
          count.deleted++
          continue
        }
        if (id !== null && (!receipt || receipt.updatedAt !== (await newest(collection, id))?.updatedAt)) {
          count.edited++
          ids.set(`${collection}:${slug}`, id)
          continue
        }
        if (id !== null && receipt?.hash === fingerprint && !receipt.incomplete) {
          count.unchanged++
          ids.set(`${collection}:${slug}`, id)
          continue
        }
      }

      const existed = id !== null
      const write = async (final: boolean): Promise<void> => {
        const { data, incomplete } = await convert(settings.fields, source, label, final)
        const save = async (state: 'draft' | 'published') => {
          const payloadData = { ...data, slug, ...(hasDrafts ? { _status: state } : {}) }
          const options = { collection, context, depth: 0, draft: hasDrafts && state === 'draft' } as const
          const doc =
            id === null
              ? await payload.create({ ...options, data: payloadData } as unknown as Parameters<Payload['create']>[0])
              : await payload.update({ ...options, id, data: payloadData } as unknown as Parameters<Payload['update']>[0])
          return (doc as { id: number | string }).id
        }
        try {
          id = await save(wanted)
        } catch (error) {
          if (!hasDrafts || wanted === 'draft') throw error
          id = await save('draft')
          if (final || !incomplete) warn(`${label} was saved as a DRAFT because it cannot be published: ${reason(error)}`)
        }
        ids.set(`${collection}:${slug}`, id)
        const updatedAt = (await newest(collection, id))?.updatedAt ?? ''
        await payload.kv.set(key, { id, hash: fingerprint, updatedAt, incomplete } satisfies Receipt)
        if (incomplete && !final) again.push(() => write(true))
      }
      try {
        await write(false)
        count[existed ? 'updated' : 'created']++
      } catch (error) {
        count.failed++
        problems.push(`${label}: ${reason(error)}`)
      }
    }
  }

  for (const step of again)
    await step().catch((error) => {
      count.failed++
      problems.push(`Second pass: ${reason(error)}`)
    })

  const globals = load('globals')
  for (const [slug, entry] of Object.entries((globals ?? {}) as Record<string, Json>)) {
    const settings = payload.config.globals.find((g) => g.slug === slug)
    if (!settings) {
      warn(`globals.json: no settings page called "${slug}", ignored`)
      continue
    }
    const target = slug as GlobalSlug
    const key = `seed:global:${slug}`
    const receipt = await payload.kv.get<Receipt>(key)
    const stamp = async () => (await payload.findGlobal({ slug: target, depth: 0 })).updatedAt ?? null
    const current = await stamp()
    const fingerprint = hash(entry)
    if (!FORCE && current) {
      if (current !== receipt?.updatedAt) {
        count.edited++
        continue
      }
      if (receipt.hash === fingerprint && !receipt.incomplete) {
        count.unchanged++
        continue
      }
    }
    try {
      await convert(settings.fields, entry, `globals/${slug}`, false)
      const { data, incomplete } = await convert(settings.fields, entry, `globals/${slug}`, true)
      await payload.updateGlobal({ slug: target, data, depth: 0, context } as Parameters<Payload['updateGlobal']>[0])
      await payload.kv.set(key, { hash: fingerprint, updatedAt: (await stamp()) ?? '', incomplete } satisfies Receipt)
      count[current ? 'updated' : 'created']++
    } catch (error) {
      count.failed++
      problems.push(`globals/${slug}: ${reason(error)}`)
    }
  }
}

type ConvertFields = Parameters<typeof convertFields>[0]

/** A running site keeps pages in its cache; ask it to read the database again. */
async function refreshSite(): Promise<void> {
  const { SITE_URL, CRON_SECRET } = process.env
  if (!SITE_URL || !CRON_SECRET) return
  try {
    const res = await fetch(`${SITE_URL.replace(/\/+$/, '')}/api/cron?task=refresh`, {
      headers: { authorization: `Bearer ${CRON_SECRET}` },
      signal: AbortSignal.timeout(5000),
      redirect: 'error',
    })
    console.log(res.ok ? 'The running website was refreshed.' : `The running website was not refreshed (${res.status}).`)
  } catch {
    console.log('No running website to refresh. If it is running elsewhere, restart it or wait up to an hour.')
  }
}

let payload: Payload | undefined
try {
  payload = await getPayload({ config })
  console.log(`Seeding from ${DIR}${FORCE ? ' (force: edited documents will be overwritten)' : ''}`)
  await seedAdmin(payload)
  await run(payload)
} catch (error) {
  count.failed++
  const text = reason(error) + String((error as { cause?: unknown }).cause ?? '')
  problems.push(/does not exist/.test(text) ? `${text}\n    The database has no tables yet: run "pnpm migrate" first.` : text)
}

console.log(
  `\nCreated ${count.created}, updated ${count.updated}, unchanged ${count.unchanged}, ` +
    `kept because edited ${count.edited}, stayed deleted ${count.deleted}, failed ${count.failed}`,
)
if (warnings.size) {
  console.log(`\nPlease check (${warnings.size}):`)
  for (const [message, times] of warnings) console.log(`  - ${message}${times > 1 ? ` (${times} times)` : ''}`)
}
if (problems.length) {
  console.log(`\nNot saved (${problems.length}):`)
  for (const problem of problems) console.log(`  x ${problem}`)
}
if (count.created || count.updated) await refreshSite()
await payload?.destroy().catch(() => undefined)
process.exit(count.failed ? 1 : 0)
