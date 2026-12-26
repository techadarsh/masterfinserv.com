import { randomBytes } from 'node:crypto'
import { sql } from '@payloadcms/db-postgres'
import type { Db } from './db'
import { openFrom, sealIn } from './sealed'

/** What happened, in the words staff read. Never a secret, a code or anything the customer wrote or sent. */
export const EVENTS = {
  asked: 'Asked the customer for documents',
  asked_again: 'Asked the customer for missing papers',
  customer_link_shown: 'Copied the customer link',
  customer_opened: 'Customer opened the link',
  customer_wrong: 'Wrong mobile number on the customer link',
  customer_locked: 'Customer link locked after 5 wrong tries',
  customer_ended: 'Someone tried a customer link that has ended',
  details_saved: 'Customer filled in',
  file_added: 'Customer added',
  file_removed: 'Customer removed',
  sent: 'Customer sent everything',
  consent: 'Customer gave this permission',
  extended: 'Extended the customer link',
  unlocked: 'Unlocked the customer link',
  switched_off: 'Switched off the customer link',
  lender_link: 'Made a lender link',
  lender_link_shown: 'Copied a lender link',
  lender_code_shown: 'Copied an access code',
  lender_extended: 'Extended a lender link',
  lender_new_code: 'Made a new access code',
  lender_renamed: 'Renamed a lender link',
  lender_off: 'Switched off a lender link',
  lender_opened: 'Opened the file',
  lender_wrong: 'Wrong access code',
  lender_locked: 'Lender link locked after 5 wrong tries',
  lender_ended: 'Someone tried a lender link that has ended',
  lender_viewed: 'Looked at the details',
  lender_download: 'Downloaded',
  lender_zip: 'Downloaded everything as one ZIP',
  staff_viewed: 'Looked at the details',
  staff_download: 'Downloaded',
  staff_zip: 'Downloaded everything as one ZIP',
  file_deleted: 'Deleted a file',
  deleted: 'All documents, details and links deleted',
  unfinished_deleted: 'Unfinished documents deleted',
  app_set_up: 'Set up the authenticator app',
  app_wrong: 'Wrong authenticator code',
  app_recovery: 'Used a recovery code',
  app_reset: 'Gave a new set-up code to',
} as const
export type DocumentEvent = keyof typeof EVENTS
export type Actor = 'customer' | 'staff' | 'lender' | 'system'

export type LogLine = {
  leadId?: number | null
  event: DocumentEvent
  actor: Actor
  userId?: number | null
  /** Name and email of a bank officer. Stored encrypted. */
  person?: string | null
  bank?: string | null
  ref?: string | null
  fileType?: string | null
  detail?: string | null
  ip?: string | null
}

export async function record(db: Db, line: LogLine, now = new Date()): Promise<void> {
  const uid = randomBytes(12).toString('hex')
  const person = line.person ? sealIn('document_log', 'person_enc', uid, line.person) : null
  await db.execute(sql`
    insert into document_log (lead_id, at, event, actor, user_id, uid, person_enc, bank, ref, file_type, detail, ip)
    values (${line.leadId ?? null}, ${now.toISOString()}, ${line.event}, ${line.actor}, ${line.userId ?? null}, ${uid}, ${person},
      ${line.bank ?? null}, ${line.ref ?? null}, ${line.fileType ?? null}, ${line.detail ?? null}, ${line.ip ?? null})`)
}

export type TimelineEntry = { id: number; at: string; text: string; by: string; ip: string | null; alert: boolean }

const ALERTS: string[] = ['customer_locked', 'lender_wrong', 'lender_locked', 'lender_ended', 'customer_ended', 'deleted']

/** The lead's history, newest first. */
export async function timeline(db: Db, leadId: number, limit = 200): Promise<TimelineEntry[]> {
  const { rows } = await db.execute(sql`
    select l.*, u.name as user_name from document_log l left join users u on u.id = l.user_id
    where l.lead_id = ${leadId} order by l.at desc, l.id desc limit ${limit}`)
  return rows.map((r) => {
    let person = ''
    if (r.person_enc)
      try {
        person = openFrom('document_log', 'person_enc', String(r.uid), String(r.person_enc))
      } catch {
        person = 'name not readable'
      }
    const by =
      r.actor === 'customer' ? 'Customer'
      : r.actor === 'system' ? 'Automatic'
      : r.actor === 'staff' ? String(r.user_name ?? 'Former team member')
      : [person || 'Bank officer', r.bank].filter(Boolean).join(', ')
    const what = [r.file_type, r.detail].filter(Boolean).join(', ')
    return {
      id: Number(r.id),
      at: new Date(r.at as string).toISOString(),
      text: `${EVENTS[r.event as DocumentEvent] ?? String(r.event)}${what ? `: ${what}` : ''}`,
      by: r.ref && r.actor !== 'customer' ? `${by} (${String(r.ref)})` : by,
      ip: typeof r.ip === 'string' ? r.ip : null,
      alert: ALERTS.includes(String(r.event)),
    }
  })
}
