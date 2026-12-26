import type { PayloadHandler, Where } from 'payload'
import { has } from '@/access/roles'
import type { Lead } from '@/payload-types'
import { csvRow } from './csv'

const name = (rel: unknown): string => (rel && typeof rel === 'object' ? String((rel as { name?: string }).name ?? '') : '')

const COLUMNS: [string, (l: Lead) => unknown][] = [
  ['ID', (l) => l.id],
  ['Received', (l) => l.createdAt],
  ['Last enquiry', (l) => l.lastEnquiryAt],
  ['Name', (l) => l.name],
  ['Phone', (l) => l.phone],
  ['Email', (l) => l.email],
  ['City', (l) => l.city],
  ['Loan type', (l) => name(l.loanProduct)],
  ['Amount', (l) => l.amount],
  ['Type of work', (l) => l.employmentType],
  ['Monthly income', (l) => l.monthlyIncome],
  ['Message', (l) => l.message],
  ['Other answers', (l) => (l.answers ? JSON.stringify(l.answers) : '')],
  ['Stage', (l) => l.stage],
  ['Closed reason', (l) => l.closedReason],
  ['Priority', (l) => l.priority],
  ['Assigned to', (l) => l.assignedToName],
  ['Follow up on', (l) => l.followUpAt],
  ['Lender', (l) => name(l.lender)],
  ['Disbursed amount', (l) => l.disbursedAmount],
  ['Disbursed on', (l) => l.disbursedOn],
  ['Source', (l) => l.source],
  ['Page', (l) => l.pageUrl],
  ['UTM source', (l) => l.utm?.source],
  ['UTM medium', (l) => l.utm?.medium],
  ['UTM campaign', (l) => l.utm?.campaign],
  ['Consent time', (l) => l.consent?.at],
  ['Agreed to offers', (l) => (l.consent?.marketing && !l.consent.withdrawnAt ? 'yes' : 'no')],
  ['Permission withdrawn on', (l) => l.consent?.withdrawnAt],
  ['Notes', (l) => (l.notes ?? []).map((n) => `${n.author ?? ''}: ${n.text}`).join('\n')],
]

const PAGE = 500

/**
 * GET /api/leads/export-csv, admin only. The role is checked here because an endpoint is not covered by the
 * collection's access rules. Optional `stage`, `from` and `to` narrow the file.
 */
export const exportLeadsHandler: PayloadHandler = async (req) => {
  if (!has(req.user, 'admin')) return Response.json({ message: 'Only an admin can export leads.' }, { status: 403 })

  const and: Where[] = []
  const params = req.searchParams
  const stage = params.get('stage')
  if (stage) and.push({ stage: { equals: stage } })
  for (const [key, operator] of [['from', 'greater_than_equal'], ['to', 'less_than_equal']] as const) {
    const value = params.get(key)
    if (!value) continue
    if (Number.isNaN(Date.parse(value))) return Response.json({ message: `Bad date in "${key}".` }, { status: 400 })
    and.push({ createdAt: { [operator]: new Date(value).toISOString() } })
  }

  let after = 0
  let started = false
  const encoder = new TextEncoder()
  const stream = new ReadableStream<Uint8Array>({
    async pull(controller) {
      try {
        if (!started) {
          started = true
          // The byte order mark makes Excel read Indian names and the rupee sign correctly.
          controller.enqueue(encoder.encode('\uFEFF' + csvRow(COLUMNS.map(([title]) => title))))
        }
        const { docs } = await req.payload.find({
          collection: 'leads',
          where: { and: [...and, { id: { greater_than: after } }] },
          sort: 'id',
          limit: PAGE,
          pagination: false,
          depth: 1,
          user: req.user,
          overrideAccess: false,
        })
        if (docs.length) {
          after = docs[docs.length - 1]!.id
          controller.enqueue(encoder.encode(docs.map((l) => csvRow(COLUMNS.map(([, get]) => get(l)))).join('')))
        }
        if (docs.length < PAGE) controller.close()
      } catch (error) {
        req.payload.logger.error({ err: error, msg: 'Lead export failed' })
        controller.error(error)
      }
    },
  })
  req.payload.logger.info({ msg: 'Leads exported', user: req.user?.id })

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="leads-${new Date().toISOString().slice(0, 10)}.csv"`,
      'Cache-Control': 'no-store',
    },
  })
}
