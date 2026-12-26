import { sql } from '@payloadcms/db-postgres'
import { siteUrl } from '@/lib/site-url'
import { randomSecret, readableCode, sha256 } from './crypto'
import type { Db, LinkRow, RequestRow } from './db'
import { DAY_MS, MAX_TRIES } from './policy'
import { openFrom, sealIn } from './sealed'

export const REF = /^MFS-[2-9A-HJ-NP-Z]{6}$/
export const CODE_LENGTH = 8

const newRef = () => `MFS-${readableCode(6)}`
export const inDays = (days: number, now = new Date()): string => new Date(now.getTime() + days * DAY_MS).toISOString()

/** The part after "#" never leaves the browser by itself, so it is in no server log, preview or referrer. */
export const customerUrl = (r: RequestRow): string =>
  `${siteUrl()}/documents/${r.ref}#${openFrom('document_requests', 'secret_enc', r.leadId, r.secretEnc)}`
export const lenderUrl = (l: LinkRow): string => `${siteUrl()}/lender/${l.ref}#${openFrom('document_links', 'secret_enc', l.ref, l.secretEnc)}`
export const lenderCode = (l: LinkRow): string => openFrom('document_links', 'code_enc', l.ref, l.codeEnc)

/** Two links with the same reference are very unlikely; the unique index refuses the second one and we draw again. */
async function withNewRef<T>(db: Db, table: 'document_requests' | 'document_links', make: (ref: string) => Promise<T>): Promise<T> {
  for (;;) {
    const ref = newRef()
    const { rows } = await db.execute(
      table === 'document_requests' ? sql`select 1 from document_requests where ref = ${ref}` : sql`select 1 from document_links where ref = ${ref}`,
    )
    if (!rows.length) return make(ref)
  }
}

export type NewRequest = { leadId: number; work: string; papers: unknown; asked: string[]; expiresAt: string }

export const createRequest = (db: Db, r: NewRequest, now = new Date()): Promise<string> =>
  withNewRef(db, 'document_requests', async (ref) => {
    const secret = randomSecret()
    await db.execute(sql`
      insert into document_requests (lead_id, ref, secret_hash, secret_enc, work, papers, asked, state, expires_at, active_at)
      values (${r.leadId}, ${ref}, ${sha256(secret)}, ${sealIn('document_requests', 'secret_enc', r.leadId, secret)}, ${r.work},
        ${JSON.stringify(r.papers)}::jsonb, ${JSON.stringify(r.asked)}::jsonb, 'open', ${r.expiresAt}, ${now.toISOString()})`)
    return ref
  })

/** A link that was switched off never works again: this puts a new one in its place. */
export const renewRequestLink = (db: Db, r: RequestRow): Promise<string> =>
  withNewRef(db, 'document_requests', async (ref) => {
    const secret = randomSecret()
    await db.execute(sql`
      update document_requests set ref = ${ref}, secret_hash = ${sha256(secret)}, secret_enc = ${sealIn('document_requests', 'secret_enc', r.leadId, secret)}
      where id = ${r.id}`)
    return ref
  })

export const createLenderLink = (
  db: Db,
  l: { leadId: number; lender: string; expiresAt: string; maxDownloads: number | null },
): Promise<string> =>
  withNewRef(db, 'document_links', async (ref) => {
    const secret = randomSecret()
    await db.execute(sql`
      insert into document_links (lead_id, ref, secret_hash, secret_enc, code_enc, lender, state, expires_at, max_downloads)
      values (${l.leadId}, ${ref}, ${sha256(secret)}, ${sealIn('document_links', 'secret_enc', ref, secret)},
        ${sealIn('document_links', 'code_enc', ref, readableCode(CODE_LENGTH))}, ${l.lender}, 'on', ${l.expiresAt}, ${l.maxDownloads})`)
    return ref
  })

export type LinkState = 'on' | 'off' | 'locked' | 'expired'
export const lenderState = (l: LinkRow, now = new Date()): LinkState =>
  l.state !== 'on' ? 'off' : l.expiresAt <= now ? 'expired' : l.tries >= MAX_TRIES ? 'locked' : 'on'

export type CustomerState = 'waiting' | 'sent' | 'off' | 'locked' | 'expired'
export const customerState = (r: RequestRow, now = new Date()): CustomerState =>
  r.state === 'sent' ? 'sent' : r.state === 'off' ? 'off' : r.expiresAt <= now ? 'expired' : r.tries >= MAX_TRIES ? 'locked' : 'waiting'
