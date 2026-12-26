import { sql } from '@payloadcms/db-postgres'
import type { Db } from './db'
import { record, type Actor } from './log'

/**
 * Removes everything about a lead's documents: rows, keys, links and open pages, and the names in the log. Returns the
 * stored files, which the caller deletes. Without the rows they can no longer be decrypted.
 */
export async function wipeLead(
  db: Db,
  leadId: number,
  why: string,
  by: { actor: Actor; userId?: number | null } = { actor: 'system' },
): Promise<string[]> {
  // An upload that is just being added holds this row. Waiting for it here means its file goes too.
  await db.execute(sql`select 1 from document_requests where lead_id = ${leadId} for update`)
  const files = await db.execute(sql`
    delete from document_files where request_id in (select id from document_requests where lead_id = ${leadId}) returning name`)
  await db.execute(sql`
    delete from document_sessions where (kind = 'customer' and target_id in (select id from document_requests where lead_id = ${leadId}))
      or (kind = 'lender' and target_id in (select id from document_links where lead_id = ${leadId}))`)
  const links = await db.execute(sql`delete from document_links where lead_id = ${leadId} returning id`)
  const requests = await db.execute(sql`delete from document_requests where lead_id = ${leadId} returning id`)
  await db.execute(sql`update document_log set person_enc = null, ip = null where lead_id = ${leadId} and (person_enc is not null or ip is not null)`)
  if (requests.rows.length || links.rows.length) await record(db, { leadId, event: 'deleted', detail: why, ...by })
  return files.rows.map((r) => String(r.name))
}
