import { sql, type PostgresAdapter } from '@payloadcms/db-postgres'
import { commitTransaction, createLocalReq, initTransaction, killTransaction, type Payload, type PayloadRequest } from 'payload'
import type { PaperType, WorkType } from './checklist'
import type { FileKind } from './sniff'

/**
 * Direct SQL for the document tables: tries, submissions and downloads are counted in the same statement that checks
 * them, so two requests at the same moment cannot both pass.
 */
type Statement = ReturnType<typeof sql>
type Row = Record<string, unknown>
export type Db = { execute: (query: Statement) => Promise<{ rows: Row[]; rowCount?: number | null }> }

export const dbOf = (payload: Payload): Db => (payload.db as unknown as PostgresAdapter).drizzle as unknown as Db

/** The connection of the change that is running, so that both succeed or fail together. */
export async function dbIn(req: PayloadRequest): Promise<Db> {
  const id = await req.transactionID
  const session = id ? (req.payload.db as unknown as PostgresAdapter).sessions[String(id)] : undefined
  return session ? (session.db as unknown as Db) : dbOf(req.payload)
}

export async function inTransaction<T>(payload: Payload, work: (db: Db, req: PayloadRequest) => Promise<T>): Promise<T> {
  const req = await createLocalReq({}, payload)
  if (!(await initTransaction(req))) throw new Error('The database did not start a transaction')
  try {
    const result = await work(await dbIn(req), req)
    await commitTransaction(req)
    return result
  } catch (error) {
    await killTransaction(req)
    throw error
  }
}

const n = (v: unknown): number => Number(v)
const nullable = (v: unknown): number | null => (v === null || v === undefined ? null : Number(v))
const at = (v: unknown): Date => new Date(v as string)
const when = (v: unknown): Date | null => (v ? new Date(v as string) : null)
const s = (v: unknown): string => String(v)
const maybe = (v: unknown): string | null => (typeof v === 'string' && v ? v : null)

export type RequestRow = {
  id: number; leadId: number; ref: string; secretEnc: string; work: WorkType; papers: PaperType[]; asked: string[]
  noteEnc: string | null; state: 'open' | 'sent' | 'off'; round: number; tries: number; expiresAt: Date
  draftEnc: string | null; detailsEnc: string | null; submittedAt: Date | null; firstDataAt: Date | null; activeAt: Date; createdAt: Date
}
export type FileRow = {
  id: number; requestId: number; uploadKey: string; name: string; type: string; kind: FileKind; size: number; round: number; sent: boolean
  replaces: number | null; keyEnc: string; nameEnc: string | null; passwordEnc: string | null; createdAt: Date
}
export type LinkRow = {
  id: number; leadId: number; ref: string; secretEnc: string; codeEnc: string; lender: string; state: 'on' | 'off'; tries: number
  expiresAt: Date; maxDownloads: number | null; downloads: number; createdAt: Date
}

const toRequest = (r: Row): RequestRow => ({
  id: n(r.id), leadId: n(r.lead_id), ref: s(r.ref), secretEnc: s(r.secret_enc), work: r.work as WorkType, papers: r.papers as PaperType[],
  asked: r.asked as string[], noteEnc: maybe(r.note_enc), state: r.state as RequestRow['state'], round: n(r.round), tries: n(r.tries),
  expiresAt: at(r.expires_at), draftEnc: maybe(r.draft_enc), detailsEnc: maybe(r.details_enc), submittedAt: when(r.submitted_at),
  firstDataAt: when(r.first_data_at), activeAt: at(r.active_at), createdAt: at(r.created_at),
})
const toFile = (r: Row): FileRow => ({
  id: n(r.id), requestId: n(r.request_id), uploadKey: s(r.upload_key), name: s(r.name), type: s(r.type), kind: r.kind as FileKind, size: n(r.size),
  round: n(r.round), sent: r.sent === true, replaces: nullable(r.replaces), keyEnc: s(r.key_enc), nameEnc: maybe(r.name_enc),
  passwordEnc: maybe(r.password_enc), createdAt: at(r.created_at),
})
const toLink = (r: Row): LinkRow => ({
  id: n(r.id), leadId: n(r.lead_id), ref: s(r.ref), secretEnc: s(r.secret_enc), codeEnc: s(r.code_enc), lender: s(r.lender), state: r.state as LinkRow['state'],
  tries: n(r.tries), expiresAt: at(r.expires_at), maxDownloads: nullable(r.max_downloads), downloads: n(r.downloads), createdAt: at(r.created_at),
})

const first = async <T>(db: Db, query: Statement, map: (r: Row) => T): Promise<T | null> => {
  const { rows } = await db.execute(query)
  return rows[0] ? map(rows[0]) : null
}

export const requestOfLead = (db: Db, leadId: number, lock = false) =>
  first(db, sql`select * from document_requests where lead_id = ${leadId} ${lock ? sql`for update` : sql``}`, toRequest)
export const requestById = (db: Db, id: number, lock = false) =>
  first(db, sql`select * from document_requests where id = ${id} ${lock ? sql`for update` : sql``}`, toRequest)
export const requestBySecret = (db: Db, ref: string, hash: string) =>
  first(db, sql`select * from document_requests where secret_hash = ${hash} and ref = ${ref}`, toRequest)

export const linkById = (db: Db, id: number) => first(db, sql`select * from document_links where id = ${id}`, toLink)
export const linkBySecret = (db: Db, ref: string, hash: string) =>
  first(db, sql`select * from document_links where secret_hash = ${hash} and ref = ${ref}`, toLink)
export const linkOfLead = (db: Db, leadId: number, ref: string) =>
  first(db, sql`select * from document_links where lead_id = ${leadId} and ref = ${ref}`, toLink)
export const linksOfLead = async (db: Db, leadId: number): Promise<LinkRow[]> =>
  (await db.execute(sql`select * from document_links where lead_id = ${leadId} order by id`)).rows.map(toLink)

export const filesOf = async (db: Db, requestId: number): Promise<FileRow[]> =>
  (await db.execute(sql`select * from document_files where request_id = ${requestId} order by id`)).rows.map(toFile)

/** Files in the order of the checklist, as banks and staff get them. */
export const sentFiles = async (db: Db, request: RequestRow): Promise<FileRow[]> => {
  const order = (f: FileRow) => request.papers.findIndex((p) => p.key === f.type)
  return (await filesOf(db, request.id)).filter((f) => f.sent).sort((a, b) => order(a) - order(b) || a.id - b.id)
}

export const leadBasics = async (db: Db, id: number): Promise<{ id: number; name: string; phone: string; stage: string; withdrawn: boolean } | null> =>
  first(db, sql`select id, name, phone, stage, consent_withdrawn_at from leads where id = ${id}`, (r) => ({
    id: n(r.id), name: s(r.name), phone: s(r.phone), stage: s(r.stage), withdrawn: !!r.consent_withdrawn_at,
  }))
