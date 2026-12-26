import { sql } from '@payloadcms/db-postgres'
import type { Endpoint, PayloadHandler, PayloadRequest } from 'payload'
import { has } from '@/access/roles'
import { dateTimeLabel } from '@/lib/crm/dates'
import { clientIp } from '@/lib/leads/ip'
import { formatDate } from '@/lib/format'
import { contentOf, mimeOf, namedFiles, passwordOf, pdfOf, readDetails, sectionsOf, zipOf } from './bundle'
import { guessWork, toPapers, type PaperType, type WorkType } from './checklist'
import { documentsReady, grouped, readableCode } from './crypto'
import { dbOf, filesOf, inTransaction, linkOfLead, linksOfLead, requestOfLead, type Db, type LinkRow, type RequestRow } from './db'
import { DETAIL_GROUPS } from './form'
import { isFinished } from './hooks'
import { attachment, refuse, reply, streamOf, textOf } from './http'
import { CODE_LENGTH, createLenderLink, createRequest, customerState, customerUrl, inDays, lenderCode, lenderState, lenderUrl, renewRequestLink } from './links'
import { record, timeline, type DocumentEvent, type LogLine } from './log'
import { SITE_NAME } from './policy'
import { sealIn } from './sealed'
import { endSessions } from './sessions'
import { documentRules } from './settings'
import { fileSize } from './size'
import type { DocumentsOverview, StaffFile } from './staff-view'
import { hasStepUp, needsStepUp } from './stepup'
import { removeStored } from './store'
import { wipeLead } from './wipe'

/** The documents box on a lead. Each request checks the role, the lead and, for anything readable, the authenticator code. */

type Lead = { id: number; name: string; phone: string; stage: string; withdrawn: boolean; employmentType: string | null }
type Context = { req: PayloadRequest; db: Db; lead: Lead; body: Record<string, unknown> }
type Action = (c: Context) => Promise<Response>

const userId = (req: PayloadRequest) => Number(req.user!.id)
const line = (c: Context, event: DocumentEvent, more: Partial<LogLine> = {}): LogLine => ({
  leadId: c.lead.id, event, actor: 'staff', userId: userId(c.req), ip: clientIp(c.req.headers), ...more,
})

const days = (value: unknown, fallback: number): number => {
  const n = Number(value)
  return value !== undefined && value !== null && value !== '' && Number.isInteger(n) ? Math.min(Math.max(n, 1), 30) : fallback
}

const guarded =
  (action: Action, { code = false, admin = false } = {}): PayloadHandler =>
  async (req) => {
    if (!has(req.user, 'admin', 'staff')) return refuse(403, 'You are not allowed to do this.')
    if (admin && !has(req.user, 'admin')) return refuse(403, 'Only an admin can do this.')
    const id = Number(req.routeParams?.id)
    if (!Number.isSafeInteger(id) || id < 1) return refuse(404, 'This lead no longer exists.')
    const doc = await req.payload.findByID({ collection: 'leads', id, depth: 0, user: req.user, overrideAccess: false, disableErrors: true })
    if (!doc) return refuse(404, 'This lead no longer exists.')
    const holder = typeof doc.assignedTo === 'object' ? doc.assignedTo?.id : doc.assignedTo
    if (!has(req.user, 'admin') && Number(holder) !== userId(req))
      return refuse(403, 'Documents are shown only to an admin and to the person this lead is given to.', { closed: true })
    if (!documentsReady()) return refuse(503, 'Documents are switched off on this server: DOCUMENTS_KEY is not set.', { off: true })
    if (code && !(await hasStepUp(req))) return needsStepUp()
    let body: unknown = {}
    if (req.method !== 'GET')
      try {
        body = await req.json?.()
      } catch {
        // An empty body is fine for most buttons.
      }
    const lead: Lead = { id, name: doc.name, phone: doc.phone, stage: doc.stage, withdrawn: !!doc.consent?.withdrawnAt, employmentType: doc.employmentType ?? null }
    return action({ req, db: dbOf(req.payload), lead, body: (body && typeof body === 'object' ? body : {}) as Record<string, unknown> })
  }

const overview: Action = async ({ req, db, lead }) => {
  const [r, links, rules, inside, history] = await Promise.all([
    requestOfLead(db, lead.id), linksOfLead(db, lead.id), documentRules(req.payload), hasStepUp(req), timeline(db, lead.id),
  ])
  const files = r ? await filesOf(db, r.id) : []
  const draft = r ? readDetails(r, 'draft_enc') : {}
  const view: DocumentsOverview = {
    inside,
    isAdmin: has(req.user, 'admin'),
    canAsk: !isFinished(lead.stage) && !lead.withdrawn,
    guess: guessWork(lead.employmentType),
    papers: rules.papers,
    defaults: { customerDays: rules.customerDays, lenderDays: rules.lenderDays, maxDownloads: rules.maxDownloads },
    request: r && {
      ref: r.ref, state: customerState(r), again: !!r.submittedAt && r.state !== 'sent', work: r.work,
      askedAt: r.createdAt.toISOString(), expiresAt: r.expiresAt.toISOString(), submittedAt: r.submittedAt?.toISOString() ?? null,
      steps: r.asked.map((key) => {
        const group = key.startsWith('details:') ? DETAIL_GROUPS.find((g) => g.key === key.slice(8)) : undefined
        const paper = r.papers.find((p) => key === `file:${p.key}`)
        const count = files.filter((f) => f.type === paper?.key && (r.state === 'sent' || !f.sent)).length
        return group
          ? { key, title: group.title, done: r.state === 'sent' || !!draft[group.key], files: null }
          : { key, title: paper?.label ?? key, done: count >= (r.submittedAt ? 1 : (paper?.min ?? 1)), files: count }
      }),
      papers: r.papers,
    },
    links: links.map((l) => ({
      ref: l.ref, lender: l.lender, state: lenderState(l), expiresAt: l.expiresAt.toISOString(), downloads: l.downloads, maxDownloads: l.maxDownloads,
    })),
    history,
  }
  return reply(view)
}

/** First request, a changed list, or "please send the missing papers". All three put a list on the customer's link. */
const ask: Action = async (c) => {
  const { req, lead, body } = c
  if (lead.withdrawn) return refuse(400, 'This person has taken their permission back.')
  if (isFinished(lead.stage)) return refuse(400, 'This lead is finished. Move it to another stage first.')
  const rules = await documentRules(req.payload)
  const work: WorkType = body.work === 'business' ? 'business' : 'salaried'
  const list = (value: unknown): string[] => (Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string') : [])
  const other: WorkType = work === 'business' ? 'salaried' : 'business'
  const extra = textOf(body.extra, 80)
  const note = textOf(body.note, 500)
  return inTransaction(req.payload, async (db) => {
    // Two taps on the button, or two people at once, must not make two requests.
    await db.execute(sql`select pg_advisory_xact_lock(hashtext(${`documents:${lead.id}`}))`)
    const r = await requestOfLead(db, lead.id, true)
    const known = new Map<string, PaperType>([...rules.papers[other], ...rules.papers[work], ...(r?.papers ?? [])].map((p) => [p.key, p]))
    const chosen = list(body.papers).map((k) => known.get(k)).filter((p): p is PaperType => !!p)
    if (extra) {
      const paper = toPapers([{ label: extra, fileName: extra, help: note ? '' : 'All pages, easy to read.', max: 6 }])[0]!
      if (!known.has(paper.key)) chosen.push(paper)
    }
    const again = !!r?.submittedAt
    const groups = DETAIL_GROUPS.map((g) => g.key).filter((k) => (again ? list(body.details).includes(k) : true))
    const asked = [...groups.map((k) => `details:${k}`), ...new Set(chosen.map((p) => `file:${p.key}`))]
    if (!chosen.length && (!again || !groups.length)) return refuse(400, 'Choose at least one document.')
    const expiresAt = inDays(days(body.days, rules.customerDays))

    if (!r) {
      const ref = await createRequest(db, { leadId: lead.id, work, papers: chosen, asked, expiresAt })
      if (note) await db.execute(sql`update document_requests set note_enc = ${sealIn('document_requests', 'note_enc', lead.id, note)} where lead_id = ${lead.id}`)
      await record(db, line(c, 'asked', { ref, detail: `${chosen.length} kinds of documents` }))
      return reply({ ok: true })
    }
    // Labels of papers that are already here must stay, or their files would lose their names.
    const have = new Set((await filesOf(db, r.id)).map((f) => f.type))
    const papers = [...new Map([...r.papers.filter((p) => have.has(p.key)), ...chosen].map((p) => [p.key, p])).values()]
    const ref = r.state === 'off' ? await renewRequestLink(db, r) : r.ref
    await db.execute(sql`
      update document_requests set state = 'open', tries = 0, work = ${work}, papers = ${JSON.stringify(papers)}::jsonb, asked = ${JSON.stringify(asked)}::jsonb,
        round = ${r.state === 'sent' ? r.round + 1 : r.round}, expires_at = ${expiresAt}, active_at = now(),
        note_enc = ${note ? sealIn('document_requests', 'note_enc', lead.id, note) : null} where id = ${r.id}`)
    await record(db, line(c, again ? 'asked_again' : 'asked', { ref, detail: chosen.map((p) => p.label).join(', ') || 'details' }))
    return reply({ ok: true })
  })
}

const until = (at: Date) => dateTimeLabel(at.toISOString())
const firstName = (name: string) => name.trim().split(/\s+/)[0] ?? ''

const customerMessage = (r: RequestRow, lead: Lead): string =>
  [
    `Hello ${firstName(lead.name)}, this is ${SITE_NAME}.`,
    r.submittedAt ? 'We need a few more papers for your loan.' : 'To go on with your loan we need your details and a few papers.',
    `Please open this private link on your phone and follow the steps:\n${customerUrl(r)}\n`,
    `First you confirm your mobile number ending in ${lead.phone.slice(-4)}. The link works until ${formatDate(r.expiresAt)}.`,
    'We never ask for an OTP, PIN, card number or bank login.',
  ].join('\n')

const lenderMessage = (l: LinkRow): string =>
  `${SITE_NAME}: documents for a loan application, reference ${l.ref}.\nOpen this link on your office computer:\n${lenderUrl(l)}\n\nThe access code comes in a separate message. The link works until ${until(l.expiresAt)}. Please do not forward it.`
const codeMessage = (l: LinkRow): string => `Access code for ${l.ref}: ${grouped(lenderCode(l))}\nPlease do not forward it.`

const NO_REQUEST = 'Ask the customer for documents first.'

const customerLink: Action = async (c) => {
  const { req, lead, body } = c
  const rules = await documentRules(req.payload)
  return inTransaction(req.payload, async (db) => {
    const r = await requestOfLead(db, lead.id, true)
    if (!r) return refuse(404, NO_REQUEST)
    if (r.state !== 'open') return refuse(409, r.state === 'sent' ? 'The customer has sent everything. To get more, ask for missing papers.' : 'This link is switched off. Ask again to make a new one.')
    switch (body.action) {
      case 'show':
        await record(db, line(c, 'customer_link_shown', { ref: r.ref }))
        return reply({ url: customerUrl(r), message: customerMessage(r, lead), phone: lead.phone })
      case 'extend':
        await db.execute(sql`update document_requests set expires_at = ${inDays(days(body.days, rules.customerDays))} where id = ${r.id}`)
        await record(db, line(c, 'extended', { ref: r.ref }))
        return reply({ ok: true })
      case 'unlock':
        await db.execute(sql`update document_requests set tries = 0 where id = ${r.id}`)
        await record(db, line(c, 'unlocked', { ref: r.ref }))
        return reply({ ok: true })
      case 'off':
        await db.execute(sql`update document_requests set state = 'off' where id = ${r.id}`)
        await endSessions(db, 'customer', r.id)
        await record(db, line(c, 'switched_off', { ref: r.ref }))
        return reply({ ok: true })
      default:
        return refuse(400, 'Unknown action.')
    }
  })
}

const makeLenderLink: Action = async (c) => {
  const { req, lead, body } = c
  const lender = textOf(body.lender, 80)
  if (lender.length < 2) return refuse(400, 'Write the name of the bank.')
  const rules = await documentRules(req.payload)
  const wanted = Number(body.maxDownloads)
  const maxDownloads = body.maxDownloads === undefined ? rules.maxDownloads : Number.isInteger(wanted) && wanted > 0 ? Math.min(wanted, 500) : null
  return inTransaction(req.payload, async (db) => {
    const r = await requestOfLead(db, lead.id, true)
    if (!r?.submittedAt) return refuse(409, 'You can make lender links after the customer has sent the documents.')
    if ((await linksOfLead(db, lead.id)).length >= 50) return refuse(409, 'This lead already has 50 lender links.')
    const ref = await createLenderLink(db, { leadId: lead.id, lender, expiresAt: inDays(days(body.days, rules.lenderDays)), maxDownloads })
    await record(db, line(c, 'lender_link', { ref, bank: lender }))
    return reply({ ok: true, ref })
  })
}

const lenderLink: Action = async (c) => {
  const { req, lead, body } = c
  const rules = await documentRules(req.payload)
  return inTransaction(req.payload, async (db) => {
    const l = await linkOfLead(db, lead.id, textOf(body.ref, 20))
    if (!l) return refuse(404, 'This link no longer exists.')
    const log = (event: DocumentEvent, bank = l.lender) => record(db, line(c, event, { ref: l.ref, bank }))
    const state = lenderState(l)
    if (state === 'off') return refuse(409, 'This link is switched off for good. Make a new one.')
    switch (body.action) {
      case 'show':
        await log('lender_link_shown')
        return reply({ url: lenderUrl(l), message: lenderMessage(l) })
      case 'code':
        await log('lender_code_shown')
        return reply({ code: grouped(lenderCode(l)), message: codeMessage(l) })
      case 'extend':
        await db.execute(sql`update document_links set expires_at = ${inDays(days(body.days, rules.lenderDays))} where id = ${l.id}`)
        await log('lender_extended')
        return reply({ ok: true })
      case 'newcode':
        // Also the way to open a locked link again: whoever guessed starts from nothing.
        await db.execute(sql`
          update document_links set code_enc = ${sealIn('document_links', 'code_enc', l.ref, readableCode(CODE_LENGTH))}, tries = 0 where id = ${l.id}`)
        await endSessions(db, 'lender', l.id)
        await log('lender_new_code')
        return reply({ ok: true })
      case 'rename': {
        const lender = textOf(body.lender, 80)
        if (lender.length < 2) return refuse(400, 'Write the name of the bank.')
        await db.execute(sql`update document_links set lender = ${lender} where id = ${l.id}`)
        await log('lender_renamed', lender)
        return reply({ ok: true })
      }
      default:
        return refuse(400, 'Unknown action.')
    }
  })
}

/** Needs no authenticator code: when a link has leaked, the fastest answer is the best one. */
const lenderOff: Action = async (c) => {
  const l = await linkOfLead(c.db, c.lead.id, textOf(c.body.ref, 20))
  if (!l) return refuse(404, 'This link no longer exists.')
  await c.db.execute(sql`update document_links set state = 'off' where id = ${l.id}`)
  await endSessions(c.db, 'lender', l.id)
  await record(c.db, line(c, 'lender_off', { ref: l.ref, bank: l.lender }))
  return reply({ ok: true })
}

const sentRequest = async (c: Context): Promise<RequestRow | null> => {
  const r = await requestOfLead(c.db, c.lead.id)
  return r?.submittedAt ? r : null
}
const NOTHING_YET = 'The customer has not sent anything yet.'

const details: Action = async (c) => {
  const r = await sentRequest(c)
  if (!r) return refuse(404, NOTHING_YET)
  const files = await namedFiles(c.db, r)
  const list: StaffFile[] = files.map((f) => ({ id: f.file.id, name: f.name, label: f.label, size: fileSize(f.file.size), password: passwordOf(f.file) }))
  await record(c.db, line(c, 'staff_viewed'))
  return reply({ sections: sectionsOf(r), files: list })
}

const download: Action = async (c) => {
  const r = await sentRequest(c)
  if (!r) return refuse(404, NOTHING_YET)
  const files = await namedFiles(c.db, r)
  const what = String(c.req.routeParams?.what)
  const brokeOff = (error: unknown) => c.req.payload.logger.error({ err: error, msg: 'A download of staff broke off' })
  if (what === 'all.zip') {
    await record(c.db, line(c, 'staff_zip', { detail: `${files.length} files` }))
    const stream = streamOf(zipOf(r, r.ref, files), brokeOff)
    return new Response(stream, { headers: attachment(`Lead-${c.lead.id}.zip`, 'application/zip') })
  }
  if (what === 'details.pdf') {
    const pdf = await pdfOf(r, r.ref, files)
    await record(c.db, line(c, 'staff_download', { fileType: 'Details', detail: 'Details.pdf' }))
    return new Response(new Uint8Array(pdf), { headers: attachment(`Lead-${c.lead.id}-Details.pdf`, 'application/pdf') })
  }
  const one = files.find((f) => String(f.file.id) === what)
  if (!one) return refuse(404, 'This file no longer exists.')
  const content = await contentOf(one.file)
  await record(c.db, line(c, 'staff_download', { fileType: one.label, detail: one.name }))
  return new Response(streamOf(content.read(), brokeOff), { headers: attachment(one.name, mimeOf(one.file)) })
}

const remove: Action = async (c) => {
  const { req, lead, body } = c
  let gone: string[] = []
  const answer = await inTransaction(req.payload, async (db): Promise<Response> => {
    const r = await requestOfLead(db, lead.id, true)
    if (!r) return refuse(404, 'There is nothing to delete.')
    if (body.all === true) {
      gone = await wipeLead(db, lead.id, 'by an admin', { actor: 'staff', userId: userId(req) })
      return reply({ ok: true })
    }
    const file = (await filesOf(db, r.id)).find((f) => f.id === Number(body.file))
    if (!file) return refuse(404, 'This file no longer exists.')
    await db.execute(sql`delete from document_files where id = ${file.id}`)
    await record(db, line(c, 'file_deleted', { fileType: r.papers.find((p) => p.key === file.type)?.label ?? file.type }))
    gone = [file.name]
    return reply({ ok: true })
  })
  await removeStored(gone)
  return answer
}

const base = '/:id/documents'
export const documentEndpoints: Endpoint[] = [
  { path: base, method: 'get', handler: guarded(overview) },
  { path: `${base}/ask`, method: 'post', handler: guarded(ask) },
  { path: `${base}/customer`, method: 'post', handler: guarded(customerLink) },
  { path: `${base}/lender/new`, method: 'post', handler: guarded(makeLenderLink, { code: true }) },
  { path: `${base}/lender/off`, method: 'post', handler: guarded(lenderOff) },
  { path: `${base}/lender`, method: 'post', handler: guarded(lenderLink, { code: true }) },
  { path: `${base}/details`, method: 'get', handler: guarded(details, { code: true }) },
  { path: `${base}/download/:what`, method: 'get', handler: guarded(download, { code: true }) },
  { path: `${base}/delete`, method: 'post', handler: guarded(remove, { code: true, admin: true }) },
]
