import { sql } from '@payloadcms/db-postgres'
import { parseCookies } from 'payload'
import { randomSecret, sha256 } from './crypto'
import type { Db } from './db'
import { IDLE_MS, SESSION_MS, STAFF_SESSION_MS } from './policy'
import { openFrom, sealIn } from './sealed'

export type SessionKind = 'customer' | 'lender' | 'staff'
export type Session = { id: number; targetId: number; loginId: string | null; person: string | null; bank: string | null; startedAt: Date }

const COOKIE: Record<SessionKind, string> = { customer: 'mfs-documents', lender: 'mfs-lender', staff: 'mfs-authenticator' }
/** Total length and longest pause. Staff enter their code again after 8 hours, however busy they are. */
const LIMITS: Record<SessionKind, { total: number; idle: number }> = {
  customer: { total: SESSION_MS, idle: IDLE_MS },
  lender: { total: SESSION_MS, idle: IDLE_MS },
  staff: { total: STAFF_SESSION_MS, idle: STAFF_SESSION_MS },
}

const secure = () => ((process.env.SITE_URL ?? '').startsWith('https://') ? '; Secure' : '')

export const cookieFor = (kind: SessionKind, token: string, path: string): string =>
  `${COOKIE[kind]}=${token}; Path=${path}; Max-Age=${token ? LIMITS[kind].total / 1000 : 0}; HttpOnly; SameSite=Strict${secure()}`

/** Makes a session and returns the secret for the cookie. Only its fingerprint is stored. */
export async function startSession(
  db: Db,
  kind: SessionKind,
  targetId: number,
  more: { loginId?: string; person?: string; bank?: string } = {},
  now = new Date(),
): Promise<string> {
  const token = randomSecret()
  const hash = sha256(token)
  const at = now.toISOString()
  await db.execute(sql`
    insert into document_sessions (token_hash, kind, target_id, login_id, person_enc, bank, started_at, seen_at)
    values (${hash}, ${kind}, ${targetId}, ${more.loginId ?? null},
      ${more.person ? sealIn('document_sessions', 'person_enc', hash, more.person) : null}, ${more.bank ?? null}, ${at}, ${at})`)
  return token
}

/** The open session of this request, or null. Using it counts as activity. */
export async function currentSession(db: Db, headers: Headers, kind: SessionKind, now = new Date()): Promise<Session | null> {
  const token = parseCookies(headers).get(COOKIE[kind])
  if (!token) return null
  const hash = sha256(token)
  const { total, idle } = LIMITS[kind]
  const { rows } = await db.execute(sql`
    update document_sessions set seen_at = ${now.toISOString()}
    where token_hash = ${hash} and kind = ${kind}
      and seen_at > ${new Date(now.getTime() - idle).toISOString()} and started_at > ${new Date(now.getTime() - total).toISOString()}
    returning *`)
  const r = rows[0]
  if (!r) return null
  return {
    id: Number(r.id),
    targetId: Number(r.target_id),
    loginId: (r.login_id as string | null) ?? null,
    person: r.person_enc ? openFrom('document_sessions', 'person_enc', hash, String(r.person_enc)) : null,
    bank: (r.bank as string | null) ?? null,
    startedAt: new Date(r.started_at as string),
  }
}

export const endSessions = (db: Db, kind: SessionKind, targetId: number) =>
  db.execute(sql`delete from document_sessions where kind = ${kind} and target_id = ${targetId}`)
export const endSession = (db: Db, id: number) => db.execute(sql`delete from document_sessions where id = ${id}`)
