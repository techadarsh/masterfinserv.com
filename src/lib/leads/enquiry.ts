import { sql, type PostgresAdapter } from '@payloadcms/db-postgres'
import { commitTransaction, createLocalReq, initTransaction, killTransaction, type Payload, type PayloadRequest } from 'payload'
import { MAX_ACTIVITY } from '@/hooks/leads'
import { formatINR } from '@/lib/format'
import type { Lead } from '@/payload-types'
import type { Answers, EnquiryStep, Utm } from './schema'
import { OPEN_STAGES } from './stages'

const MINUTE = 60_000
export const RATE_WINDOW = 10 * MINUTE
export const RATE_LIMIT = 10
/** When the visitor's address is unknown, everyone shares one counter, so it has to be generous. */
export const RATE_LIMIT_UNKNOWN = 100
export const REPEAT_WINDOW = 7 * 24 * 60 * MINUTE
/** Nobody reads and fills the form faster than this. */
export const MIN_FILL_TIME = 3_000

export const filledTooFast = (startedAt: string, now: number): boolean => {
  const started = Number(startedAt)
  // A missing or odd value is not proof of a robot (scripts blocked, wrong phone clock), so let it pass.
  if (!startedAt || !Number.isFinite(started) || started > now) return false
  return now - started < MIN_FILL_TIME
}

/** Path on our own site, without the query (it may hold personal data or advert ids). */
export const cleanPagePath = (raw: string): string | null => {
  try {
    const { pathname } = new URL(raw, 'http://site.invalid')
    return raw && pathname ? pathname.slice(0, 300) : null
  } catch {
    return null
  }
}

/** Counts this submission and says whether it may go on. Insert first, then count: safe when many arrive at once. */
export async function withinRateLimit(payload: Payload, ipHash: string | null, now = Date.now()): Promise<boolean> {
  const key = ipHash ?? 'unknown'
  const since = new Date(now - RATE_WINDOW).toISOString()
  const attempt = await payload.create({
    collection: 'enquiry-attempts',
    data: { ipHash: key },
    overrideAccess: true,
  })
  const { totalDocs } = await payload.count({
    collection: 'enquiry-attempts',
    where: { and: [{ ipHash: { equals: key } }, { createdAt: { greater_than: since } }] },
    overrideAccess: true,
  })
  const allowed = totalDocs <= (ipHash ? RATE_LIMIT : RATE_LIMIT_UNKNOWN)
  // A refused try must not push the end of the wait further away.
  if (!allowed) await payload.delete({ collection: 'enquiry-attempts', id: attempt.id, overrideAccess: true })
  await payload.db.deleteMany({ collection: 'enquiry-attempts', where: { createdAt: { less_than: since } } })
  return allowed
}

export type LeadData = {
  name: string
  phone: string
  email?: string
  city?: string
  loanProduct?: number
  amount?: number
  employmentType?: string
  monthlyIncome?: number
  message?: string
  answers?: Record<string, string | number>
}

/** Splits the checked answers into lead fields and "other answers", using the owner's form. */
export function toLeadData(
  steps: EnquiryStep[],
  values: Answers,
  productIds: Record<string, number>,
): LeadData {
  const lead: Record<string, unknown> = {}
  const other: Record<string, string | number> = {}
  for (const field of steps.flatMap((s) => s.fields)) {
    const value = values[field.key]
    if (value === undefined) continue
    const label = field.options.find((o) => o.value === value)?.label
    if (field.mapsTo === 'none') other[field.label] = label ?? value
    else if (field.mapsTo === 'loanProduct') {
      const id = productIds[value]
      if (id) lead.loanProduct = id
      else other[field.label] = label ?? value
    } else if (field.mapsTo === 'amount' || field.mapsTo === 'monthlyIncome') lead[field.mapsTo] = Number(value)
    else lead[field.mapsTo] = String(label ?? value)
  }
  if (Object.keys(other).length) lead.answers = other
  return lead as LeadData
}

export type EnquiryContext = {
  pageUrl: string | null
  utm: Utm
  ip: string | null
  ipHash: string | null
  consentText: string
  marketing: boolean
  marketingText: string | null
}

const describe = (data: LeadData, loanName: string | null): string =>
  [
    ['Name', data.name],
    ['Loan', loanName],
    ['Amount', data.amount && formatINR(data.amount)],
    ['City', data.city],
    ['Email', data.email],
    ['Type of work', data.employmentType],
    ['Monthly income', data.monthlyIncome && formatINR(data.monthlyIncome)],
    ['Message', data.message],
    ...Object.entries(data.answers ?? {}),
  ]
    .filter(([, v]) => v)
    .map(([k, v]) => `${k}: ${v}`)
    .join('\n')

/**
 * Saves the enquiry. The same phone number within seven days adds to the open lead instead of making a second one.
 * The first details are kept as they are: anyone can type someone else's number, so new ones go to the history.
 */
export async function saveEnquiry(
  payload: Payload,
  data: LeadData,
  ctx: EnquiryContext,
  loanName: string | null,
  now = new Date(),
): Promise<{ lead: Lead; repeat: boolean }> {
  const req = await createLocalReq({}, payload)
  await initTransaction(req)
  try {
    // One at a time for each number, or two taps on Send would both find no lead and make one each.
    const { sessions } = payload.db as unknown as PostgresAdapter
    const session = sessions[String(await req.transactionID)]
    if (!session) throw new Error('The database did not start a transaction')
    await session.db.execute(sql`select pg_advisory_xact_lock(hashtext(${`enquiry:${data.phone}`}))`)
    const saved = await saveOnce(req, data, ctx, loanName, now)
    await commitTransaction(req)
    return saved
  } catch (error) {
    await killTransaction(req)
    throw error
  }
}

async function saveOnce(
  req: PayloadRequest,
  data: LeadData,
  ctx: EnquiryContext,
  loanName: string | null,
  now: Date,
): Promise<{ lead: Lead; repeat: boolean }> {
  const { payload } = req
  const at = now.toISOString()
  const { docs } = await payload.find({
    collection: 'leads',
    where: {
      and: [
        { phone: { equals: data.phone } },
        { stage: { in: OPEN_STAGES } },
        // A new yes after a withdrawal is a new permission, so it gets its own lead.
        { 'consent.withdrawnAt': { exists: false } },
        {
          or: [
            { createdAt: { greater_than: new Date(now.getTime() - REPEAT_WINDOW).toISOString() } },
            { lastEnquiryAt: { greater_than: new Date(now.getTime() - REPEAT_WINDOW).toISOString() } },
          ],
        },
      ],
    },
    sort: '-createdAt',
    limit: 1,
    depth: 0,
    overrideAccess: true,
    req,
  })
  const existing = docs[0]

  if (existing) {
    const text = [
      'Wrote again from the website.',
      describe(data, loanName),
      `Agreed to be contacted: yes. Agreed to receive offers: ${ctx.marketing ? 'yes' : 'no'}.`,
      ctx.pageUrl && `Page: ${ctx.pageUrl}`,
    ]
      .filter(Boolean)
      .join('\n')
    const lead = await payload.update({
      collection: 'leads',
      id: existing.id,
      data: {
        lastEnquiryAt: at,
        activity: [...(existing.activity ?? []), { text, by: 'Website', at }].slice(-MAX_ACTIVITY),
      },
      depth: 0,
      overrideAccess: true,
      req,
    })
    return { lead, repeat: true }
  }

  const lead = await payload.create({
    collection: 'leads',
    data: {
      ...data,
      stage: 'new',
      priority: 'normal',
      source: 'Website',
      lastEnquiryAt: at,
      pageUrl: ctx.pageUrl,
      utm: ctx.utm,
      consent: {
        text: ctx.consentText,
        marketing: ctx.marketing,
        marketingText: ctx.marketing ? ctx.marketingText : null,
        at,
        ip: ctx.ip,
      },
      ipHash: ctx.ipHash,
      activity: [{ text: 'Enquiry from the website', by: 'Website', at }],
    },
    depth: 0,
    overrideAccess: true,
    req,
  })
  return { lead, repeat: false }
}

/** Alert to the team and reply to the visitor. Failures are logged and never reach the visitor. */
export async function sendEnquiryEmails(
  payload: Payload,
  data: LeadData,
  details: { leadId: number; repeat: boolean; loanName: string | null },
): Promise<void> {
  if (!process.env.SMTP_HOST) return
  try {
    const form = await payload.findGlobal({ slug: 'enquiry-form', depth: 0, overrideAccess: true })
    const to = (form.notifyEmails ?? []).map((n) => n.email)
    const admin = `${(process.env.SITE_URL ?? '').replace(/\/+$/, '')}/admin/collections/leads/${details.leadId}`
    const loan = details.loanName ?? 'loan'
    const jobs: Promise<unknown>[] = []
    if (to.length)
      jobs.push(
        payload.sendEmail({
          to,
          subject: `${details.repeat ? 'Repeat enquiry' : 'New enquiry'}: ${loan}`,
          text: `Phone: ${data.phone}\n${describe(data, details.loanName)}\n\nOpen the lead: ${admin}`,
        }),
      )
    // Only the owner's fixed text goes out, never anything typed in the form.
    if (data.email && form.autoReply && !details.repeat)
      jobs.push(payload.sendEmail({ to: data.email, subject: 'We have your enquiry', text: form.autoReply }))
    for (const result of await Promise.allSettled(jobs))
      if (result.status === 'rejected') payload.logger.error({ err: result.reason, msg: 'Enquiry email failed' })
  } catch (error) {
    payload.logger.error({ err: error, msg: 'Enquiry email failed' })
  }
}
