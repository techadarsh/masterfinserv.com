import { sql } from '@payloadcms/db-postgres'
import type { Payload } from 'payload'
import { safeError } from '@/lib/safe-error'
import { documentsReady, keyRing, sealedWith, unsealBytes, seal } from './crypto'
import { dbOf, inTransaction, type Db } from './db'
import { record } from './log'
import { DAY_MS, KEEP_LOG_MONTHS, KEEP_UNFINISHED } from './policy'
import { context, SEALED } from './sealed'
import { documentRules } from './settings'
import { listStored, removeLeftover, removeStored } from './store'
import { wipeLead } from './wipe'

/** The end of life that the privacy policy promises. /api/cron calls this every minute; the work is done every 15. */
const EVERY_MS = 15 * 60_000
/** /api/health tells the owner when the last good run is older than this. */
const LATE_MS = 2 * 60 * 60_000
const LEFTOVER_MS = 6 * 60 * 60_000
const STATE = 'documents-sweep'

type SweepState = { ranAt: string; okAt: string | null; failed: number; missing: number }
export type SweepResult = { wiped: number; failed: number; leftovers: number; missing: number; resealed: number }

export async function sweepDocuments(payload: Payload, { force = false, now = new Date() } = {}): Promise<SweepResult | null> {
  if (!documentsReady()) return null
  const last = await payload.kv.get<SweepState>(STATE)
  if (!force && last && now.getTime() - new Date(last.ranAt).getTime() < EVERY_MS) return null
  // Noted first: a run that breaks off half-way must not start again every minute.
  await payload.kv.set(STATE, { ranAt: now.toISOString(), okAt: last?.okAt ?? null, failed: 1, missing: last?.missing ?? 0 } satisfies SweepState)

  const result: SweepResult = { wiped: 0, failed: 0, leftovers: 0, missing: 0, resealed: 0 }
  const attempt = async (what: string, work: () => Promise<void>) => {
    try {
      await work()
    } catch (error) {
      result.failed++
      payload.logger.error({ err: safeError(error), msg: `Documents: ${what} failed` })
    }
  }
  const db = dbOf(payload)
  const rules = await documentRules(payload)
  const before = (days: number) => new Date(now.getTime() - days * DAY_MS).toISOString()

  const due: [string, ReturnType<typeof sql>][] = [
    [`${rules.keepAfterFinish} days after the lead was finished`, sql`select lead_id from document_requests where finished_at < ${before(rules.keepAfterFinish)}`],
    [`${rules.keepAtMost} days after upload`, sql`select lead_id from document_requests where first_data_at < ${before(rules.keepAtMost)}`],
    [`not finished within ${KEEP_UNFINISHED} days`, sql`
      select lead_id from document_requests where submitted_at is null and active_at < ${before(KEEP_UNFINISHED)}
        and (first_data_at is not null or expires_at < ${now.toISOString()})`],
    ['the customer took the permission back', sql`select r.lead_id from document_requests r join leads l on l.id = r.lead_id where l.consent_withdrawn_at is not null`],
    ['the lead was deleted', sql`select lead_id from document_requests where not exists (select 1 from leads where leads.id = document_requests.lead_id)`],
  ]
  for (const [why, query] of due)
    await attempt('looking for old papers', async () => {
      for (const { lead_id } of (await db.execute(query)).rows)
        await attempt('deleting old papers', async () => {
          await removeStored(await inTransaction(payload, (tx) => wipeLead(tx, Number(lead_id), why)))
          result.wiped++
        })
    })

  await attempt('deleting unfinished extra papers', () => dropUnfinishedRounds(payload, before(KEEP_UNFINISHED)))
  await attempt('tidying up', async () => {
    await db.execute(sql`delete from document_sessions where seen_at < ${before(1)}`)
    const old = new Date(now)
    old.setUTCMonth(old.getUTCMonth() - KEEP_LOG_MONTHS)
    await db.execute(sql`delete from document_log where at < ${old.toISOString()}`)
  })
  await attempt('looking for leftover files', async () => {
    await db.execute(sql`delete from document_files f where not exists (select 1 from document_requests r where r.id = f.request_id)`)
    const { names, old } = await listStored(now.getTime() - LEFTOVER_MS)
    const known = new Set((await db.execute(sql`select name from document_files`)).rows.map((r) => String(r.name)))
    for (const entry of old)
      if (!known.has(entry)) {
        await removeLeftover(entry)
        result.leftovers++
      }
    // A file that arrived in between is not in the first list, so any gap is looked at again.
    for (const name of known) if (!names.has(name)) result.missing++
    if (result.missing) result.missing = await stillMissing(db)
    if (result.missing) payload.logger.error(`Documents: ${result.missing} files are in the database but not on the disk`)
  })
  await attempt('sealing again with the new key', async () => {
    result.resealed = await resealOld(payload)
  })

  await payload.kv.set(STATE, {
    ranAt: now.toISOString(), okAt: result.failed ? (last?.okAt ?? null) : now.toISOString(), failed: result.failed, missing: result.missing,
  } satisfies SweepState)
  if (result.wiped) payload.logger.info(`Documents: deleted the papers of ${result.wiped} leads whose time was over`)
  if (result.resealed) payload.logger.info(`Documents: sealed ${result.resealed} values again with the new key`)
  return result
}

async function stillMissing(db: Db): Promise<number> {
  const { names } = await listStored(0)
  const rows = (await db.execute(sql`select name from document_files`)).rows
  return rows.filter((r) => !names.has(String(r.name))).length
}

/** Extra papers that the customer started and never sent. What was sent before stays. */
async function dropUnfinishedRounds(payload: Payload, before: string): Promise<void> {
  const { rows } = await dbOf(payload).execute(sql`
    select id, lead_id from document_requests where submitted_at is not null and state <> 'sent' and active_at < ${before}`)
  for (const { id, lead_id } of rows) {
    const gone = await inTransaction(payload, async (db) => {
      const locked = await db.execute(sql`select 1 from document_requests where id = ${id as number} and state <> 'sent' and active_at < ${before} for update`)
      if (!locked.rows.length) return []
      const files = await db.execute(sql`delete from document_files where request_id = ${id as number} and sent = false returning name`)
      await db.execute(sql`update document_requests set state = 'sent', draft_enc = null, note_enc = null where id = ${id as number}`)
      if (files.rows.length) await record(db, { leadId: Number(lead_id), event: 'unfinished_deleted', actor: 'system' })
      return files.rows.map((r) => String(r.name))
    })
    await removeStored(gone)
  }
}

const RESEAL_BATCH = 500

/** After a key change, moves values to the new key bit by bit. Files themselves stay: only their wrapped keys change. */
async function resealOld(payload: Payload): Promise<number> {
  const ring = keyRing()
  if (ring.all.size < 2) return 0
  let count = 0
  for (const [table, { row, columns }] of Object.entries(SEALED))
    for (const column of columns)
      count += await inTransaction(payload, async (db) => {
        await db.execute(sql`set local documents.reseal = 'on'`)
        const [t, r, c] = [sql.identifier(table), sql.identifier(row), sql.identifier(column)]
        const { rows } = await db.execute(sql`
          select id, ${r} as row, ${c} as value from ${t} where ${c} is not null and not starts_with(${c}, ${sealedWith(ring.current.id)}) limit ${RESEAL_BATCH} for update`)
        for (const { id, row: of, value } of rows) {
          const place = context(table, column, String(of))
          await db.execute(sql`update ${t} set ${c} = ${seal(unsealBytes(String(value), place, ring), place, ring)} where id = ${id as number}`)
        }
        return rows.length
      })
  return count
}

/** For /api/health: "off" without a key, "attention" when papers were not deleted on time or files are missing. */
export async function documentsHealth(payload: Payload, now = new Date()): Promise<'ok' | 'off' | 'attention'> {
  if (!documentsReady()) {
    const { rows } = await dbOf(payload).execute(sql`select 1 from document_requests limit 1`)
    return rows.length ? 'attention' : 'off'
  }
  const state = await payload.kv.get<SweepState>(STATE)
  if (!state) return 'ok' // the first run comes within a minute
  const good = state.okAt ? now.getTime() - new Date(state.okAt).getTime() < LATE_MS : now.getTime() - new Date(state.ranAt).getTime() < LATE_MS && !state.failed
  return good && !state.missing ? 'ok' : 'attention'
}
