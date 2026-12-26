import { sql } from '@payloadcms/db-postgres'
import type { Endpoint, Payload, PayloadHandler, PayloadRequest } from 'payload'
import { encode } from 'uqr'
import { has } from '@/access/roles'
import { clientIp } from '@/lib/leads/ip'
import { documentsReady, plainCode, readableCode, sameText } from './crypto'
import { dbOf, inTransaction, type Db } from './db'
import { refuse, reply } from './http'
import { record } from './log'
import { DAY_MS, MAX_TRIES, SITE_NAME } from './policy'
import { openFrom, sealIn } from './sealed'
import { cookieFor, currentSession, endSessions, startSession } from './sessions'
import { base32, matchTotp, newTotpSecret, otpauthUrl } from './totp'

/**
 * The authenticator code that stands between a leaked staff password and the customers' papers.
 *
 * Setting it up is itself guarded: whoever has only the password must not be able to register their own phone. The
 * very first admin may set it up freely; everyone after that needs a one-time code from an admin who already has it, or from the server.
 */
const LOCK_MS = 15 * 60_000
const SETUP_MS = 2 * DAY_MS
const RECOVERY_CODES = 10
const RECOVERY_LENGTH = 12
const SETUP_LENGTH = 12

type AuthRow = { secret: string | null; pending: string | null; recovery: string[]; setup: string | null; lastStep: number; tries: number; lockedUntil: Date | null }

const userIdOf = (req: PayloadRequest): number => Number(req.user!.id)
const loginIdOf = (req: PayloadRequest): string => String((req.user as { _sid?: string } | null)?._sid ?? '')

async function readRow(db: Db, userId: number, now = new Date()): Promise<AuthRow | null> {
  const { rows } = await db.execute(sql`select * from authenticators where user_id = ${userId} for update`)
  const r = rows[0]
  if (!r) return null
  const open = (column: 'secret_enc' | 'pending_enc' | 'recovery_enc' | 'setup_enc') =>
    typeof r[column] === 'string' ? openFrom('authenticators', column, userId, r[column] as string) : null
  return {
    secret: open('secret_enc'), pending: open('pending_enc'), recovery: JSON.parse(open('recovery_enc') ?? '[]') as string[],
    setup: r.setup_until && new Date(r.setup_until as string) > now ? open('setup_enc') : null,
    lastStep: Number(r.last_step), tries: Number(r.tries), lockedUntil: r.locked_until ? new Date(r.locked_until as string) : null,
  }
}

const ensureRow = (db: Db, userId: number) => db.execute(sql`insert into authenticators (user_id) values (${userId}) on conflict (user_id) do nothing`)

/**
 * True from the first set-up on, for good. It must not depend on who is an admin now: with a leaked password someone
 * could remove the real admin and then be "the first". Every reset leaves either a confirmation or a set-up code here.
 */
const everSetUp = async (db: Db): Promise<boolean> =>
  (await db.execute(sql`select 1 from authenticators where confirmed_at is not null or setup_until is not null limit 1`)).rows.length > 0

/** So that two admins cannot both be "the first". */
const oneAtATime = (db: Db) => db.execute(sql`select pg_advisory_xact_lock(hashtext('authenticators'))`)

/** One wrong code more. After five the person waits 15 minutes. */
async function countWrong(db: Db, req: PayloadRequest, row: AuthRow): Promise<Response> {
  const tries = row.tries + 1
  const locked = tries >= MAX_TRIES
  await db.execute(sql`
    update authenticators set tries = ${locked ? 0 : tries}, locked_until = ${locked ? new Date(Date.now() + LOCK_MS).toISOString() : null}
    where user_id = ${userIdOf(req)}`)
  await record(db, { event: 'app_wrong', actor: 'staff', userId: userIdOf(req), ip: clientIp(req.headers) })
  return refuse(422, locked ? LOCKED : 'This code is not right. Check the app and type the newest code.')
}
const LOCKED = 'Too many wrong codes. Wait 15 minutes and try again.'
const isLocked = (row: AuthRow) => !!row.lockedUntil && row.lockedUntil > new Date()

/** True while this person has entered a code in this login during the last 8 hours. */
export async function hasStepUp(req: PayloadRequest): Promise<boolean> {
  if (!req.user) return false
  const session = await currentSession(dbOf(req.payload), req.headers, 'staff')
  return !!session && session.targetId === userIdOf(req) && session.loginId === loginIdOf(req)
}

export const needsStepUp = () => refuse(403, 'Enter the code of your authenticator app first.', { stepUp: true })

const letIn = async (db: Db, req: PayloadRequest, body: object = {}): Promise<Response> => {
  const token = await startSession(db, 'staff', userIdOf(req), { loginId: loginIdOf(req) })
  return reply({ ok: true, ...body }, 200, { 'Set-Cookie': cookieFor('staff', token, '/api') })
}

const readText = async (req: PayloadRequest, key: string): Promise<string> => {
  try {
    const value = ((await req.json?.()) as Record<string, unknown> | null)?.[key]
    return typeof value === 'string' || typeof value === 'number' ? String(value).slice(0, 60) : ''
  } catch {
    return ''
  }
}

const team =
  (handler: PayloadHandler): PayloadHandler =>
  (req) =>
    !has(req.user, 'admin', 'staff') ? refuse(403, 'You are not allowed to do this.')
    : !documentsReady() ? refuse(503, 'Documents are switched off on this server: DOCUMENTS_KEY is not set.')
    : handler(req)

const status: PayloadHandler = async (req) => {
  const db = dbOf(req.payload)
  const { rows } = await db.execute(sql`select confirmed_at from authenticators where user_id = ${userIdOf(req)}`)
  const setUp = !!rows[0]?.confirmed_at
  const free = has(req.user, 'admin') && !(await everSetUp(db))
  return reply({ setUp, open: await hasStepUp(req), needsSetupCode: !setUp && !free })
}

const start: PayloadHandler = async (req) => {
  const typed = plainCode(await readText(req, 'setupCode'))
  const inside = await hasStepUp(req)
  return inTransaction(req.payload, async (db) => {
    const id = userIdOf(req)
    await oneAtATime(db)
    await ensureRow(db, id)
    const row = (await readRow(db, id))!
    const free = has(req.user, 'admin') && !(await everSetUp(db))
    if (!inside && !free) {
      if (isLocked(row)) return refuse(429, LOCKED)
      if (!typed) return refuse(403, 'Ask an admin for a set-up code. They find it under Settings > Team logins, on your name.', { needsSetupCode: true })
      if (!row.setup || !sameText(row.setup, typed)) return countWrong(db, req, row)
    }
    const secret = newTotpSecret()
    await db.execute(sql`
      update authenticators set pending_enc = ${sealIn('authenticators', 'pending_enc', id, secret.toString('hex'))}, tries = 0 where user_id = ${id}`)
    const url = otpauthUrl(secret, req.user!.email ?? `user ${id}`, SITE_NAME)
    return reply({ key: base32(secret).match(/.{1,4}/g)!.join(' '), url, qr: encode(url, { ecc: 'M', border: 2 }).data.map((line) => line.map((on) => (on ? '1' : '0')).join('')) })
  })
}

const confirm: PayloadHandler = async (req) => {
  const code = (await readText(req, 'code')).replace(/\s/g, '')
  return inTransaction(req.payload, async (db) => {
    const id = userIdOf(req)
    await oneAtATime(db)
    const row = await readRow(db, id)
    if (!row?.pending) return refuse(409, 'Start again: this set-up was not finished in time.')
    if (isLocked(row)) return refuse(429, LOCKED)
    const step = matchTotp(Buffer.from(row.pending, 'hex'), code, Date.now())
    if (!step) return countWrong(db, req, row)
    const first = !(await everSetUp(db))
    const recovery = Array.from({ length: RECOVERY_CODES }, () => readableCode(RECOVERY_LENGTH))
    await db.execute(sql`
      update authenticators set secret_enc = ${sealIn('authenticators', 'secret_enc', id, row.pending)}, pending_enc = null, setup_enc = null, setup_until = null,
        recovery_enc = ${sealIn('authenticators', 'recovery_enc', id, JSON.stringify(recovery))}, last_step = ${step}, tries = 0, locked_until = null,
        confirmed_at = now() where user_id = ${id}`)
    // Someone else may have begun while it was still free. They need a set-up code now, like everyone.
    if (first) await db.execute(sql`update authenticators set pending_enc = null where user_id <> ${id}`)
    await endSessions(db, 'staff', id)
    await record(db, { event: 'app_set_up', actor: 'staff', userId: id, ip: clientIp(req.headers) })
    return letIn(db, req, { recovery: recovery.map((c) => c.match(/.{4}/g)!.join('-')) })
  })
}

const verify: PayloadHandler = async (req) => {
  const typed = plainCode(await readText(req, 'code'))
  return inTransaction(req.payload, async (db) => {
    const id = userIdOf(req)
    const row = await readRow(db, id)
    if (!row?.secret) return refuse(409, 'Set up your authenticator app first.', { needsSetup: true })
    if (isLocked(row)) return refuse(429, LOCKED)
    if (typed.length === RECOVERY_LENGTH) {
      const left = row.recovery.filter((c) => !sameText(c, typed))
      if (left.length === row.recovery.length) return countWrong(db, req, row)
      await db.execute(sql`
        update authenticators set recovery_enc = ${sealIn('authenticators', 'recovery_enc', id, JSON.stringify(left))}, tries = 0, locked_until = null where user_id = ${id}`)
      await record(db, { event: 'app_recovery', actor: 'staff', userId: id, detail: `${left.length} left`, ip: clientIp(req.headers) })
      return letIn(db, req, { recoveryLeft: left.length })
    }
    const step = matchTotp(Buffer.from(row.secret, 'hex'), typed, Date.now(), row.lastStep)
    if (!step) return countWrong(db, req, row)
    await db.execute(sql`update authenticators set last_step = ${step}, tries = 0, locked_until = null where user_id = ${id}`)
    return letIn(db, req)
  })
}

/** Takes away a person's app and returns the code with which they set up a new one. */
export async function resetAuthenticator(db: Db, userId: number, now = new Date()): Promise<string> {
  const code = readableCode(SETUP_LENGTH)
  await ensureRow(db, userId)
  await db.execute(sql`
    update authenticators set secret_enc = null, pending_enc = null, recovery_enc = null, confirmed_at = null, last_step = 0, tries = 0, locked_until = null,
      setup_enc = ${sealIn('authenticators', 'setup_enc', userId, code)}, setup_until = ${new Date(now.getTime() + SETUP_MS).toISOString()} where user_id = ${userId}`)
  await endSessions(db, 'staff', userId)
  return code.match(/.{4}/g)!.join('-')
}

const reset: PayloadHandler = async (req) => {
  if (!has(req.user, 'admin')) return refuse(403, 'Only an admin can do this.')
  if (!(await hasStepUp(req))) return needsStepUp()
  const id = Number(await readText(req, 'userId'))
  if (!Number.isSafeInteger(id) || id < 1) return refuse(400, 'Choose a person.')
  if (id === userIdOf(req)) return refuse(400, 'This is you. Use "Set up on a new phone" in the documents box of a lead.')
  const person = await req.payload.findByID({ collection: 'users', id, depth: 0, disableErrors: true, user: req.user, overrideAccess: false })
  if (!person || !has(person, 'admin', 'staff')) return refuse(404, 'This person does not work with leads.')
  return inTransaction(req.payload, async (db) => {
    const code = await resetAuthenticator(db, id)
    await record(db, { event: 'app_reset', actor: 'staff', userId: userIdOf(req), detail: `user ${id}`, ip: clientIp(req.headers) })
    return reply({ code, hours: SETUP_MS / 3600_000 })
  })
}

export async function authenticatorSetUp(payload: Payload, userId: number): Promise<boolean> {
  const { rows } = await dbOf(payload).execute(sql`select 1 from authenticators where user_id = ${userId} and confirmed_at is not null`)
  return rows.length > 0
}

export const authenticatorEndpoints: Endpoint[] = [
  { path: '/authenticator', method: 'get', handler: team(status) },
  { path: '/authenticator/start', method: 'post', handler: team(start) },
  { path: '/authenticator/confirm', method: 'post', handler: team(confirm) },
  { path: '/authenticator/verify', method: 'post', handler: team(verify) },
  { path: '/authenticator/reset', method: 'post', handler: team(reset) },
]
