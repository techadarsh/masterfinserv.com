import { sql } from '@payloadcms/db-postgres'
import { APIError, type CollectionAfterChangeHook, type CollectionAfterDeleteHook, type CollectionBeforeChangeHook } from 'payload'
import { has } from '@/access/roles'
import type { Lead } from '@/payload-types'
import { dbIn } from './db'
import { removeStored } from './store'
import { wipeLead } from './wipe'

const idOf = (value: unknown): number | null =>
  value && typeof value === 'object' ? Number((value as { id: number }).id) : value ? Number(value) : null

const FINISHED = ['disbursed', 'closed']
export const isFinished = (stage: unknown): boolean => FINISHED.includes(String(stage))

/**
 * Staff can give any lead to themselves, which would open the customer's papers to everyone on the team. Once papers
 * were asked for, only an admin or the person who has the lead may hand it on.
 */
export const guardHandover: CollectionBeforeChangeHook<Lead> = async ({ data, originalDoc, operation, req }) => {
  if (operation !== 'update' || !originalDoc || !req.user || has(req.user, 'admin')) return data
  const holder = idOf(originalDoc.assignedTo)
  if (data.assignedTo === undefined || idOf(data.assignedTo) === holder || holder === Number(req.user.id)) return data
  const { rows } = await (await dbIn(req)).execute(sql`select 1 from document_requests where lead_id = ${originalDoc.id}`)
  if (rows.length)
    throw new APIError("This lead has the customer's documents. Only an admin, or the person who has it now, can give it to someone else.", 403, null, true)
  return data
}

/** Starts and stops the clock for deletion, and removes everything when the customer takes the permission back. */
export const followLead: CollectionAfterChangeHook<Lead> = async ({ doc, previousDoc, operation, req }) => {
  if (operation !== 'update') return doc
  const withdrawn = !!doc.consent?.withdrawnAt && !previousDoc?.consent?.withdrawnAt
  if (!withdrawn && doc.stage === previousDoc?.stage) return doc
  const db = await dbIn(req)
  if (withdrawn) {
    const files = await wipeLead(db, doc.id, 'the customer took the permission back', { actor: req.user ? 'staff' : 'system', userId: req.user ? Number(req.user.id) : null })
    await removeStored(files)
  } else if (isFinished(doc.stage) !== isFinished(previousDoc?.stage))
    await db.execute(sql`update document_requests set finished_at = ${isFinished(doc.stage) ? new Date().toISOString() : null} where lead_id = ${doc.id}`)
  return doc
}

export const forgetLead: CollectionAfterDeleteHook<Lead> = async ({ id, req }) => {
  const files = await wipeLead(await dbIn(req), Number(id), 'the lead was deleted', { actor: req.user ? 'staff' : 'system', userId: req.user ? Number(req.user.id) : null })
  await removeStored(files)
}

export const forgetUser: CollectionAfterDeleteHook = async ({ id, req }) => {
  const db = await dbIn(req)
  // The empty row stays: it is the sign that the first set-up is over (stepup.ts).
  await db.execute(sql`
    update authenticators set secret_enc = null, pending_enc = null, recovery_enc = null, setup_enc = null where user_id = ${Number(id)}`)
  await db.execute(sql`delete from document_sessions where kind = 'staff' and target_id = ${Number(id)}`)
}
