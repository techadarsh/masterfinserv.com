import config from '@payload-config'
import { sql } from '@payloadcms/db-postgres'
import { getPayload, type Payload } from 'payload'
import { dateTimeLabel } from '@/lib/crm/dates'
import { safeError } from '@/lib/safe-error'
import { contentOf, mimeOf, namedFiles, passwordOf, pdfOf, sectionsOf, zipOf } from './bundle'
import { documentsReady, plainCode, sameText, sha256 } from './crypto'
import { dbOf, linkById, linkBySecret, requestOfLead, type Db, type LinkRow, type RequestRow } from './db'
import { attachment, evenTime, fromOurPage, readJson, refuse, reply, streamOf, textOf, visitor, withinLimit, type Visitor } from './http'
import { filePage, messagePage, signInPage } from './lender-page'
import { CODE_LENGTH, lenderCode, lenderState, REF } from './links'
import { record, type LogLine } from './log'
import { MAX_TRIES } from './policy'
import { cookieFor, currentSession, endSession, startSession, type Session } from './sessions'
import { fileSize } from './size'

const NO_MATCH = 'This code and link do not fit together, or the link has ended. Check the code, or ask the sender for a new link.'
const pathFor = (ref: string) => `/lender/${ref}`

async function openLink(payload: Payload, db: Db, who: Visitor, request: Request, ref: string): Promise<Response> {
  if (!(await withinLimit(db, who))) return refuse(429, 'Too many tries from this internet connection. Please wait 10 minutes and try again.')
  const body = await readJson(request)
  const secret = textOf(body.secret, 100)
  const code = plainCode(textOf(body.code, 30))
  const name = textOf(body.name, 80)
  const bank = textOf(body.bank, 80)
  const email = textOf(body.email, 120)
  // Said before anything is looked up, so it tells nothing about the link.
  if (code.length !== CODE_LENGTH || name.length < 2 || bank.length < 2 || !/^[^\s@<>"]+@[^\s@<>"]+\.[A-Za-z]{2,}$/.test(email))
    return refuse(422, 'Please fill in all four boxes.')
  return evenTime(async () => {
    const link = await linkBySecret(db, ref, sha256(secret))
    const right = sameText(link ? lenderCode(link) : '--------', code)
    if (!link) return refuse(401, NO_MATCH)
    const base = { leadId: link.leadId, actor: 'lender', ref, person: `${name} <${email}>`, bank, ip: who.ip } as const
    if (lenderState(link) !== 'on' || !(await requestOfLead(db, link.leadId))?.submittedAt) {
      await record(db, { ...base, event: 'lender_ended' })
      return refuse(401, NO_MATCH)
    }
    const { rows } = await db.execute(sql`
      update document_links set tries = tries + 1
      where id = ${link.id} and tries < ${MAX_TRIES} and state = 'on' and expires_at > now() returning tries`)
    if (!rows.length) return refuse(401, NO_MATCH)
    if (!right) {
      await record(db, { ...base, event: 'lender_wrong' })
      if (Number(rows[0]!.tries) >= MAX_TRIES) await record(db, { ...base, event: 'lender_locked' })
      return refuse(401, NO_MATCH)
    }
    await db.execute(sql`update document_links set tries = 0 where id = ${link.id}`)
    const token = await startSession(db, 'lender', link.id, { person: base.person, bank })
    await record(db, { ...base, event: 'lender_opened' })
    return reply({ ok: true }, 200, { 'Set-Cookie': cookieFor('lender', token, pathFor(ref)) })
  })
}

type Open = { session: Session; link: LinkRow; request: RequestRow }

/** The file behind an open page. A link that was switched off or has ended closes its open pages too. */
async function openFile(db: Db, headers: Headers, ref: string): Promise<Open | null> {
  const session = await currentSession(db, headers, 'lender')
  const link = session && (await linkById(db, session.targetId))
  if (!session || !link || link.ref !== ref || lenderState({ ...link, tries: 0 }) !== 'on') return null
  const request = await requestOfLead(db, link.leadId)
  return request?.submittedAt ? { session, link, request } : null
}

/** Takes one download off the link's limit, in the same step that checks it. */
const takeDownload = async (db: Db, link: LinkRow): Promise<boolean> =>
  (await db.execute(sql`
    update document_links set downloads = downloads + 1 where id = ${link.id} and (max_downloads is null or downloads < max_downloads) returning id`)).rows.length > 0

const backToPage = (ref: string) => new Response(null, { status: 303, headers: { Location: pathFor(ref), 'Cache-Control': 'no-store' } })

async function download(payload: Payload, db: Db, who: Visitor, { session, link, request }: Open, path: string[]): Promise<Response> {
  const files = await namedFiles(db, request)
  const one = path[0] === 'files' && path.length === 2 ? files.find((f) => String(f.file.id) === path[1]) : undefined
  const what = path.length === 1 ? path[0] : one ? 'file' : ''
  if (!one && what !== 'all.zip' && what !== 'details.pdf') return new Response('Not found', { status: 404 })
  if (!(await takeDownload(db, link))) return backToPage(link.ref) // the page says that none are left
  const brokeOff = (error: unknown) => payload.logger.error({ err: error, msg: 'A download of a lender broke off' })
  const line: LogLine = { leadId: link.leadId, event: 'lender_download', actor: 'lender', ref: link.ref, person: session.person, bank: session.bank, ip: who.ip }
  if (one) {
    const content = await contentOf(one.file)
    await record(db, { ...line, fileType: one.label, detail: one.name })
    return new Response(streamOf(content.read(), brokeOff), { headers: attachment(one.name, mimeOf(one.file)) })
  }
  if (what === 'details.pdf') {
    const bytes = await pdfOf(request, link.ref, files)
    await record(db, { ...line, fileType: 'Details', detail: 'Details.pdf' })
    return new Response(new Uint8Array(bytes), { headers: attachment(`${link.ref}-Details.pdf`, 'application/pdf') })
  }
  await record(db, { ...line, event: 'lender_zip', detail: `${files.length} files` })
  const stream = streamOf(zipOf(request, link.ref, files), brokeOff)
  return new Response(stream, { headers: attachment(`${link.ref}.zip`, 'application/zip') })
}

export async function lenderRequest(request: Request, ref: string, path: string[] = []): Promise<Response> {
  try {
    if (!documentsReady()) return messagePage('Closed for a moment', 'Please try again later.')
    if (!REF.test(ref)) return signInPage() // the same page as for any other link that does not work
    const payload = await getPayload({ config })
    const db = dbOf(payload)
    const who = visitor(request.headers, payload)
    const [action] = path

    if (request.method !== 'GET') {
      if (!fromOurPage(request.headers)) return refuse(403, 'Please use the page itself.')
      if (action === 'open') return await openLink(payload, db, who, request, ref)
      if (action !== 'leave') return refuse(404, 'Not found')
      const session = await currentSession(db, request.headers, 'lender')
      if (session) await endSession(db, session.id)
      return reply({ ok: true }, 200, { 'Set-Cookie': cookieFor('lender', '', pathFor(ref)) })
    }

    const open = await openFile(db, request.headers, ref)
    if (action) return open ? await download(payload, db, who, open, path) : backToPage(ref)
    if (!open) return signInPage()
    const { session, link, request: r } = open
    const files = await namedFiles(db, r)
    const page = filePage({
      ref, base: pathFor(ref),
      sentAt: dateTimeLabel(r.submittedAt!.toISOString()),
      until: dateTimeLabel(link.expiresAt.toISOString()),
      left: link.maxDownloads === null ? null : Math.max(0, link.maxDownloads - link.downloads),
      sections: sectionsOf(r),
      files: files.map((f) => ({ id: f.file.id, name: f.name, label: f.label, size: fileSize(f.file.size), password: passwordOf(f.file) })),
      moreComing: r.state === 'open',
    })
    await record(db, { leadId: link.leadId, event: 'lender_viewed', actor: 'lender', ref, person: session.person, bank: session.bank, ip: who.ip })
    return page
  } catch (error) {
    console.error('Lender documents failed', safeError(error))
    return request.method === 'GET'
      ? new Response('Something went wrong on our side. Please try again.', { status: 500, headers: { 'Content-Type': 'text/plain; charset=utf-8' } })
      : refuse(500, 'Something went wrong on our side. Please try again.')
  }
}
