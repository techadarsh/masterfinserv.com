import config from '@payload-config'
import { sql } from '@payloadcms/db-postgres'
import { getPayload, type Payload } from 'payload'
import { normaliseMobile } from '@/lib/phone'
import { safeError } from '@/lib/safe-error'
import { readDetails } from './bundle'
import { MAX_FILES, MAX_TOTAL_BYTES, type PaperType } from './checklist'
import { documentsReady, sameText, sha256 } from './crypto'
import { dbOf, filesOf, inTransaction, leadBasics, linksOfLead, requestById, requestBySecret, type Db, type FileRow, type RequestRow } from './db'
import { checkGroup, groupOf, type Details } from './form'
import { isFinished } from './hooks'
import { evenTime, fromOurPage, readJson, refuse, reply, textOf, visitor, withinLimit, type Visitor } from './http'
import { createLenderLink, customerState, inDays, lenderState, REF } from './links'
import { record } from './log'
import { MAX_TRIES } from './policy'
import { openFrom, sealIn } from './sealed'
import { cookieFor, currentSession, endSession, startSession } from './sessions'
import { documentRules, type DocumentRules } from './settings'
import { KIND_LABEL } from './sniff'
import { enoughFiles, type CustomerFile, type CustomerStep, type CustomerView } from './steps'
import { hasSpace, removeStored, storeFile, UploadError, type Stored } from './store'

/** The customer's side. It takes things in and says what is done; nothing the customer sent ever comes back out. */

const NO_MATCH = 'This number and link do not fit together, or the link has ended. Check the number. If you have already sent everything, you do not need to do anything.'
const OPEN_AGAIN = 'For your safety the page was closed after a pause. Confirm your mobile number to go on. Everything you saved is still there.'

type Context = { payload: Payload; db: Db; who: Visitor; request: Request; ref: string }
type Handler = (c: Context, r: RequestRow, rest: string[]) => Promise<Response>

const pathFor = (ref: string) => `/documents/${ref}`

/** Digits are compared, so a number typed with +91, 0 or spaces is fine. */
const samePhone = (typed: string, saved: string): boolean => {
  const plain = (v: string) => normaliseMobile(v) ?? v.replace(/\D/g, '')
  return plain(typed).length >= 6 && sameText(plain(typed), plain(saved))
}

/** The one place that turns link + mobile number into a session. Never says which of the two was wrong. */
async function openLink({ payload, db, who, request, ref }: Context): Promise<Response> {
  if (!(await withinLimit(db, who))) return refuse(429, 'Too many tries from this internet connection. Please wait 10 minutes and try again.')
  const body = await readJson(request)
  const secret = textOf(body.secret, 100)
  const mobile = textOf(body.mobile, 30)
  return evenTime(async () => {
    const row = await requestBySecret(db, ref, sha256(secret))
    const lead = await leadBasics(db, row?.leadId ?? 0)
    const right = samePhone(mobile, lead?.phone ?? '0000000000')
    if (!row || !lead) return refuse(401, NO_MATCH)
    const base = { leadId: lead.id, actor: 'customer', ref, ip: who.ip } as const
    if (customerState(row) !== 'waiting' || isFinished(lead.stage) || lead.withdrawn) {
      await record(db, { ...base, event: 'customer_ended' })
      return refuse(401, NO_MATCH)
    }
    // Counted before the answer is known, so many tries at the same moment do not get more than five.
    const { rows } = await db.execute(sql`
      update document_requests set tries = tries + 1
      where id = ${row.id} and tries < ${MAX_TRIES} and state = 'open' and expires_at > now() returning tries`)
    if (!rows.length) return refuse(401, NO_MATCH)
    if (!right) {
      await record(db, { ...base, event: 'customer_wrong' })
      if (Number(rows[0]!.tries) >= MAX_TRIES) await record(db, { ...base, event: 'customer_locked' })
      return refuse(401, NO_MATCH)
    }
    await db.execute(sql`update document_requests set tries = 0 where id = ${row.id}`)
    const token = await startSession(db, 'customer', row.id)
    await record(db, { ...base, event: 'customer_opened' })
    return reply(await view(payload, db, row), 200, { 'Set-Cookie': cookieFor('customer', token, pathFor(ref)) })
  })
}

const fileView = (f: FileRow): CustomerFile => ({
  id: f.id, kind: KIND_LABEL[f.kind], size: f.size, earlier: f.sent, replaces: f.replaces, password: !!f.passwordEnc, pdf: f.kind === 'pdf',
})

/** Which screens there are and which are done. No names, no answers, no file names. */
function stepsOf(r: RequestRow, files: FileRow[]): CustomerStep[] {
  const draft = readDetails(r, 'draft_enc')
  return r.asked.flatMap((key): CustomerStep[] => {
    const group = key.startsWith('details:') ? groupOf(key.slice(8)) : undefined
    if (group) return [{ key, kind: 'details', title: group.title, required: true, done: !!draft[group.key] }]
    const paper = key.startsWith('file:') ? r.papers.find((p) => p.key === key.slice(5)) : undefined
    if (!paper) return []
    const own = files.filter((f) => f.type === paper.key).map(fileView)
    return [{
      key, kind: 'files', title: paper.label, help: paper.help, helpUrl: paper.helpUrl, required: paper.required,
      min: paper.min, max: paper.max, done: enoughFiles(own, paper.min, !!r.submittedAt), files: own,
    }]
  })
}

async function view(payload: Payload, db: Db, r: RequestRow, rules?: DocumentRules): Promise<CustomerView> {
  if (r.state !== 'open') return { state: 'sent' }
  const { consentText, maxBytes } = rules ?? (await documentRules(payload))
  return {
    state: 'open',
    again: !!r.submittedAt,
    note: r.noteEnc ? openFrom('document_requests', 'note_enc', r.leadId, r.noteEnc) : null,
    steps: stepsOf(r, await filesOf(db, r.id)),
    consentText,
    maxBytes,
  }
}

const saveDetails: Handler = async ({ payload, request, who, ref }, r) => {
  const body = await readJson(request)
  const group = groupOf(textOf(body.group, 40))
  if (!group || !r.asked.includes(`details:${group.key}`)) return refuse(400, 'This page is not part of your list.')
  const { values, errors } = checkGroup(group, (body.values ?? {}) as Record<string, unknown>)
  if (Object.keys(errors).length) return refuse(422, 'Please check the marked answers.', { fields: errors })
  return inTransaction(payload, async (db) => {
    const row = await requestById(db, r.id, true)
    if (!row || customerState({ ...row, tries: 0 }) !== 'waiting') return ended()
    const draft: Details = { ...readDetails(row, 'draft_enc'), [group.key]: values }
    await db.execute(sql`
      update document_requests set draft_enc = ${sealIn('document_requests', 'draft_enc', row.leadId, JSON.stringify(draft))},
        active_at = now(), first_data_at = coalesce(first_data_at, now()) where id = ${row.id}`)
    await record(db, { leadId: row.leadId, event: 'details_saved', actor: 'customer', ref, detail: group.title, ip: who.ip })
    return reply({ ok: true })
  })
}

const ended = () => refuse(401, OPEN_AGAIN, { closed: true })

const UPLOAD_ERRORS: Record<UploadError['reason'], [number, string]> = {
  'too-big': [413, 'This file is too big.'],
  empty: [422, 'This file is empty. Please choose it again.'],
  type: [415, 'We can only take a PDF or a photo (JPG, PNG, HEIC, WebP). Please take a photo of the paper, or save it as PDF.'],
  space: [507, 'We cannot take files just now. Please try again later or message us.'],
}
const uploadRefusal = (reason: UploadError['reason'], maxBytes: number): Response => {
  const [status, message] = UPLOAD_ERRORS[reason]
  return refuse(status, reason === 'too-big' ? `${message} The limit is ${Math.round(maxBytes / 1048576)} MB for each file.` : message)
}

/** Why this file cannot be added to its list, or null. */
function overLimit(paper: PaperType, files: FileRow[], replaces: number | null, size: number): string | null {
  const leaving = new Set([replaces, ...files.map((f) => f.replaces)])
  if (files.filter((f) => f.type === paper.key && !leaving.has(f.id)).length >= paper.max)
    return paper.max === 1 ? 'There is already a file here. Remove it first.' : `You can add at most ${paper.max} files here. Remove one first.`
  if (files.length >= MAX_FILES || files.reduce((sum, f) => sum + f.size, size) > MAX_TOTAL_BYTES)
    return 'You have added very many files. Please remove some that are not needed.'
  return null
}

/**
 * Uploads that have not reached the database yet, by request. The limits per list count only files that have arrived, so
 * without this one link could fill the disk that other sites share. The page itself sends one file at a time.
 */
const arriving = new Map<number, number>()
const MAX_AT_ONCE = 8

async function whileArriving(id: number, maxBytes: number, work: () => Promise<Response>): Promise<Response> {
  const own = arriving.get(id) ?? 0
  if (own >= MAX_AT_ONCE) return refuse(503, 'Too many files are arriving at the same time. Please wait a moment.')
  const others = [...arriving.values()].reduce((sum, n) => sum + n, 0)
  arriving.set(id, own + 1)
  try {
    return (await hasSpace(others * maxBytes)) ? await work() : uploadRefusal('space', maxBytes)
  } finally {
    const left = arriving.get(id)! - 1
    if (left) arriving.set(id, left)
    else arriving.delete(id)
  }
}

const addFile: Handler = async (c, r) => {
  const { payload, db, request } = c
  const params = new URL(request.url).searchParams
  const paper = r.papers.find((p) => p.key === params.get('type'))
  const upload = params.get('id') ?? ''
  const replaces = Number(params.get('replaces')) || null
  if (!paper || !r.asked.includes(`file:${paper.key}`) || !/^[\w-]{8,64}$/.test(upload)) return refuse(400, 'This page is not part of your list.')
  // The phone sends the same number again when it did not hear our answer: the file is then already here.
  const uploadKey = `${r.id}:${upload}`
  const files = await filesOf(db, r.id)
  const known = files.find((f) => f.uploadKey === uploadKey)
  if (known) return reply({ file: fileView(known) })
  const old = replaces ? files.find((f) => f.id === replaces) : null
  if (replaces && (!old?.sent || old.type !== paper.key || files.some((f) => f.replaces === replaces))) return refuse(400, 'This file was already replaced.')
  const { maxBytes } = await documentRules(payload)
  const size = Number(request.headers.get('content-length') ?? 0)
  if (size > maxBytes) return uploadRefusal('too-big', maxBytes)
  const full = overLimit(paper, files, replaces, size)
  if (full) return refuse(409, full)
  if (!request.body) return uploadRefusal('empty', maxBytes)
  return whileArriving(r.id, maxBytes, () => keepFile(c, r, { paper, uploadKey, replaces, maxBytes }))
}

type Incoming = { paper: PaperType; uploadKey: string; replaces: number | null; maxBytes: number }

async function keepFile({ payload, request, who, ref }: Context, r: RequestRow, { paper, uploadKey, replaces, maxBytes }: Incoming): Promise<Response> {
  let stored: Stored
  try {
    stored = await storeFile(request.body as unknown as AsyncIterable<Uint8Array>, maxBytes)
  } catch (error) {
    if (error instanceof UploadError) return uploadRefusal(error.reason, maxBytes)
    throw error
  }
  let kept = false
  try {
    const answer = await inTransaction(payload, async (tx): Promise<Response> => {
      const row = await requestById(tx, r.id, true)
      if (!row || row.round !== r.round || customerState({ ...row, tries: 0 }) !== 'waiting') return ended()
      const now = await filesOf(tx, r.id)
      const twin = now.find((f) => f.uploadKey === uploadKey)
      if (twin) return reply({ file: fileView(twin) })
      const problem = overLimit(paper, now, replaces, stored.size)
      if (problem) return refuse(409, problem)
      const { rows } = await tx.execute(sql`
        insert into document_files (request_id, upload_key, name, type, kind, size, round, sent, replaces, key_enc, name_enc)
        values (${r.id}, ${uploadKey}, ${stored.name}, ${paper.key}, ${stored.kind}, ${stored.size}, ${row.round}, false, ${replaces},
          ${stored.keyEnc}, ${sealIn('document_files', 'name_enc', stored.name, originalName(request.headers))}) returning id`)
      await tx.execute(sql`update document_requests set active_at = now(), first_data_at = coalesce(first_data_at, now()) where id = ${r.id}`)
      await record(tx, { leadId: r.leadId, event: 'file_added', actor: 'customer', ref, fileType: paper.label, detail: KIND_LABEL[stored.kind], ip: who.ip })
      kept = true
      return reply({ file: { id: Number(rows[0]!.id), kind: KIND_LABEL[stored.kind], size: stored.size, earlier: false, replaces, password: false, pdf: stored.kind === 'pdf' } satisfies CustomerFile })
    })
    return answer
  } catch (error) {
    kept = false
    throw error
  } finally {
    if (!kept) await removeStored([stored.name])
  }
}

const originalName = (headers: Headers): string => {
  try {
    return decodeURIComponent(headers.get('x-file-name') ?? '').slice(0, 200) || 'no name'
  } catch {
    return 'no name'
  }
}

/** A file that was already sent stays: it can only be replaced. */
const changeFile: Handler = async ({ payload, request, who, ref }, r, [id, action]) => {
  const body = await readJson(request)
  let gone: string[] = []
  const answer = await inTransaction(payload, async (db): Promise<Response> => {
    const row = await requestById(db, r.id, true)
    if (!row || customerState({ ...row, tries: 0 }) !== 'waiting') return ended()
    const file = (await filesOf(db, r.id)).find((f) => String(f.id) === id && !f.sent)
    if (action === 'remove') {
      if (!file) return reply({ ok: true }) // pressed twice
      await db.execute(sql`delete from document_files where id = ${file.id}`)
      await record(db, { leadId: r.leadId, event: 'file_removed', actor: 'customer', ref, fileType: r.papers.find((p) => p.key === file.type)?.label, ip: who.ip })
      gone = [file.name]
      return reply({ ok: true })
    }
    if (action !== 'password' || !file || file.kind !== 'pdf') return refuse(404, 'This file is no longer here.')
    const password = typeof body.password === 'string' ? body.password.replace(/[\u0000-\u001f\u007f]/g, '').slice(0, 100) : ''
    await db.execute(sql`
      update document_files set password_enc = ${password ? sealIn('document_files', 'password_enc', file.name, password) : null} where id = ${file.id}`)
    return reply({ ok: true, password: !!password })
  })
  await removeStored(gone)
  return answer
}

const submit: Handler = async ({ payload, request, who, ref }, r) => {
  const { agree } = await readJson(request)
  if (agree !== true) return refuse(422, 'Please tick the box to give your permission.', { fields: { agree: 'Please tick this box.' } })
  const rules = await documentRules(payload)
  let gone: string[] = []
  const answer = await inTransaction(payload, async (db): Promise<Response> => {
    const row = await requestById(db, r.id, true)
    if (row?.state === 'sent') return reply({ state: 'sent' } satisfies CustomerView) // pressed twice
    if (!row || customerState({ ...row, tries: 0 }) !== 'waiting') return ended()
    const files = await filesOf(db, r.id)
    const missing = stepsOf(row, files).filter((s) => s.required && !s.done)
    if (missing.length) return refuse(422, 'Some things are still missing.', { missing: missing.map((s) => s.key) })

    const details: Details = { ...readDetails(row), ...readDetails(row, 'draft_enc') }
    const leaving = files.filter((f) => files.some((other) => other.replaces === f.id))
    for (const f of leaving) await db.execute(sql`delete from document_files where id = ${f.id}`)
    await db.execute(sql`update document_files set sent = true, replaces = null where request_id = ${r.id}`)
    await db.execute(sql`
      update document_requests set state = 'sent', submitted_at = now(), active_at = now(), draft_enc = null, note_enc = null, tries = 0,
        details_enc = ${sealIn('document_requests', 'details_enc', row.leadId, JSON.stringify(details))} where id = ${r.id}`)
    const base = { leadId: r.leadId, actor: 'customer', ref, ip: who.ip } as const
    await record(db, { ...base, event: 'consent', detail: rules.consentText })
    await record(db, { ...base, event: 'sent', detail: `${files.length - leaving.length} files` })
    if (!(await linksOfLead(db, r.leadId)).some((l) => lenderState(l) === 'on')) {
      const link = await createLenderLink(db, { leadId: r.leadId, lender: 'First lender', expiresAt: inDays(rules.lenderDays), maxDownloads: rules.maxDownloads })
      await record(db, { leadId: r.leadId, event: 'lender_link', actor: 'system', ref: link, bank: 'First lender' })
    }
    gone = leaving.map((f) => f.name)
    return reply({ state: 'sent' } satisfies CustomerView)
  })
  await removeStored(gone)
  if (answer.ok) await moveLead(payload, r.leadId)
  return answer
}

/** After the papers are safe: a lead that cannot be saved for some other reason must not undo what the customer sent. */
async function moveLead(payload: Payload, id: number): Promise<void> {
  try {
    const lead = await payload.findByID({ collection: 'leads', id, depth: 0, overrideAccess: true, disableErrors: true })
    if (lead?.stage === 'new' || lead?.stage === 'contacted')
      await payload.update({ collection: 'leads', id, data: { stage: 'documents' }, depth: 0, overrideAccess: true })
  } catch (error) {
    payload.logger.error({ err: error, msg: 'Documents arrived, but the lead could not be moved to the Documents stage' })
  }
}

export async function customerRequest(request: Request, ref: string, path: string[]): Promise<Response> {
  try {
    if (!documentsReady()) return refuse(503, 'This page is closed for a moment. Please try again later.')
    if (!REF.test(ref)) return refuse(404, 'Not found')
    const [action = '', ...rest] = path
    const reading = request.method === 'GET'
    if (!reading && !fromOurPage(request.headers)) return refuse(403, 'Please use the page itself.')
    const payload = await getPayload({ config })
    const db = dbOf(payload)
    const c: Context = { payload, db, who: visitor(request.headers, payload), request, ref }
    if (!reading && action === 'open') return await openLink(c)

    const session = await currentSession(db, request.headers, 'customer')
    const row = session && (await requestById(db, session.targetId))
    if (!session || !row || row.ref !== ref) return ended()
    if (!reading && action === 'leave') {
      await endSession(db, session.id)
      return reply({ ok: true }, 200, { 'Set-Cookie': cookieFor('customer', '', pathFor(ref)) })
    }
    // Being locked by someone else's wrong tries does not stop a customer who is already in.
    const state = customerState({ ...row, tries: 0 })
    if (state === 'off' || state === 'expired') return ended()
    if (reading) return action === 'state' ? reply(await view(payload, db, row)) : refuse(404, 'Not found')
    if (action === 'submit') return await submit(c, row, rest)
    if (state === 'sent') return refuse(409, 'You have already sent everything.', { state: 'sent' })
    if (action === 'details') return await saveDetails(c, row, rest)
    if (action === 'files') return rest.length ? await changeFile(c, row, rest) : await addFile(c, row, rest)
    return refuse(404, 'Not found')
  } catch (error) {
    console.error('Customer documents failed', safeError(error))
    return refuse(500, 'Something went wrong on our side. Nothing you saved is lost. Please try again.')
  }
}
