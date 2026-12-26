import { sql } from '@payloadcms/db-postgres'
import type { Payload } from 'payload'
import { clientIp, hashIp } from '@/lib/leads/ip'
import { siteUrl } from '@/lib/site-url'
import type { Db } from './db'

export const reply = (body: unknown, status = 200, headers: Record<string, string> = {}): Response =>
  Response.json(body, { status, headers: { 'Cache-Control': 'no-store', ...headers } })

export const refuse = (status: number, message: string, more: object = {}): Response => reply({ message, errors: [{ message }], ...more }, status)

/**
 * Only our own pages may post here. The special header cannot be sent by another site without our permission, which we
 * never give; old browsers that send no Origin are covered by it too.
 */
export const fromOurPage = (headers: Headers): boolean => {
  const origin = headers.get('origin')
  return headers.get('x-requested-with') === 'documents' && (!origin || origin === new URL(siteUrl()).origin)
}

const MAX_JSON = 32 * 1024

export async function readJson(request: Request): Promise<Record<string, unknown>> {
  try {
    // Counted while it arrives: a sender does not have to say how much is coming, and anyone may post here.
    const parts: Uint8Array[] = []
    let size = 0
    for await (const part of (request.body ?? []) as unknown as AsyncIterable<Uint8Array>) {
      if ((size += part.length) > MAX_JSON) return {}
      parts.push(part)
    }
    const data: unknown = JSON.parse(Buffer.concat(parts).toString('utf8'))
    return data && typeof data === 'object' && !Array.isArray(data) ? (data as Record<string, unknown>) : {}
  } catch {
    return {}
  }
}

export const textOf = (value: unknown, max: number): string =>
  typeof value === 'string' ? value.replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max) : ''

/** Every answer about a link takes at least this long, so the time says nothing about what was wrong. */
export const ANSWER_MS = 700

export async function evenTime<T>(work: () => Promise<T>): Promise<T> {
  const wait = new Promise((done) => setTimeout(done, ANSWER_MS))
  try {
    return await work()
  } finally {
    await wait
  }
}

const WINDOW = 10 * 60_000
/** Phone networks and bank branches put many people behind one address, so this is only a brake on machines. */
export const TRIES_PER_ADDRESS = 40
const TRIES_UNKNOWN = 300

export type Visitor = { ip: string | null; key: string }
export const visitor = (headers: Headers, payload: Payload): Visitor => {
  const ip = clientIp(headers)
  return { ip, key: ip ? hashIp(ip, payload.secret) : 'unknown' }
}

/** Counts this try for the address. Insert first, then count what came before: safe when many arrive at once. */
export async function withinLimit(db: Db, who: Visitor, now = Date.now()): Promise<boolean> {
  const key = `docs:${who.key}`
  const since = new Date(now - WINDOW).toISOString()
  await db.execute(sql`delete from enquiry_attempts where ip_hash like 'docs:%' and created_at < ${since}`)
  const { rows } = await db.execute(sql`insert into enquiry_attempts (ip_hash) values (${key}) returning id`)
  const counted = await db.execute(sql`select count(*) as n from enquiry_attempts where ip_hash = ${key} and created_at > ${since} and id <= ${rows[0]!.id as number}`)
  if (Number(counted.rows[0]!.n) <= (who.ip ? TRIES_PER_ADDRESS : TRIES_UNKNOWN)) return true
  await db.execute(sql`delete from enquiry_attempts where id = ${rows[0]!.id as number}`)
  return false
}

export const attachment = (name: string, type: string): Record<string, string> => ({
  'Content-Type': type,
  'Content-Disposition': `attachment; filename="${name}"`,
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
  // Otherwise nginx writes what a slow reader has not taken yet to its own disk, in clear.
  'X-Accel-Buffering': 'no',
})

/** Sends pieces as the reader asks for them. When one fails the download breaks off instead of looking complete. */
export const streamOf = (parts: AsyncGenerator<Buffer>, onError: (error: unknown) => void): ReadableStream<Uint8Array> =>
  new ReadableStream<Uint8Array>({
    async pull(controller) {
      try {
        const { done, value } = await parts.next()
        if (done) controller.close()
        else controller.enqueue(new Uint8Array(value.buffer, value.byteOffset, value.length))
      } catch (error) {
        onError(error)
        controller.error(error)
      }
    },
    cancel: () => void parts.return(undefined),
  })
