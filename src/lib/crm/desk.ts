import type { Payload, TypedUser, Where } from 'payload'
import { OPEN_STAGES, STAGES, type Stage } from '@/lib/leads/stages'
import type { Lead } from '@/payload-types'
import { istDayStart } from './dates'

export const COLUMN_SIZE = 25
/** Longer columns are not readable; search or the list take over. */
export const COLUMN_MAX = 500
export const LIST_SIZE = 25

export type DeskFilters = { mine: boolean; due: boolean; loan: number | null; q: string }

export type LeadCard = Pick<
  Lead,
  'id' | 'name' | 'phone' | 'city' | 'amount' | 'stage' | 'priority' | 'followUpAt' | 'createdAt' | 'assignedToName'
> & { loan: number | null; assignedTo: number | null }

export type DeskPage = { cards: LeadCard[]; total: number }
export type BoardData = Record<Stage, DeskPage>
export type LoanOption = { id: number; name: string }

export const leadHref = (id: number) => `/admin/collections/leads/${id}`

/** Who is asking. Every read below runs with this person's own access. */
export type Asker = { payload: Payload; user: TypedUser | null }

export const isStage = (value: unknown): value is Stage => STAGES.some((s) => s.value === value)

const wholeNumber = (value: string | null, max: number): number | null => {
  const n = Number(value)
  return value && Number.isInteger(n) && n > 0 && n <= max ? n : null
}

export const readFilters = (params: URLSearchParams): DeskFilters => ({
  mine: params.get('mine') === '1',
  due: params.get('due') === '1',
  loan: wholeNumber(params.get('loan'), 2_147_483_647),
  q: (params.get('q') ?? '').trim().slice(0, 80),
})

export const filterParams = (f: DeskFilters): URLSearchParams => {
  const params = new URLSearchParams()
  if (f.mine) params.set('mine', '1')
  if (f.due) params.set('due', '1')
  if (f.loan) params.set('loan', String(f.loan))
  if (f.q) params.set('q', f.q)
  return params
}

/** Open leads whose follow-up day is today or already past. */
export const dueWhere = (now: Date): Where[] => [
  { followUpAt: { less_than: istDayStart(now, 1).toISOString() } },
  { stage: { in: OPEN_STAGES } },
]

export function deskWhere(filters: DeskFilters, userId: number | string, now: Date): Where[] {
  const and: Where[] = []
  if (filters.mine) and.push({ assignedTo: { equals: userId } })
  if (filters.due) and.push(...dueWhere(now))
  if (filters.loan) and.push({ loanProduct: { equals: filters.loan } })
  if (filters.q) {
    const or: Where[] = [{ name: { like: filters.q } }, { city: { like: filters.q } }, { email: { like: filters.q } }]
    // Numbers are saved as ten digits, people paste them as "+91 98765 43210".
    const digits = filters.q.replace(/\D/g, '')
    if (digits.length >= 3 && /^[+\d\s()-]+$/.test(filters.q)) or.push({ phone: { contains: digits.slice(-10) } })
    and.push({ or })
  }
  return and
}

const idOf = (value: unknown): number | null =>
  value && typeof value === 'object' ? (value as { id: number }).id : ((value as number | null | undefined) ?? null)

const CARD_FIELDS = {
  name: true, phone: true, city: true, amount: true, stage: true, priority: true, followUpAt: true,
  createdAt: true, assignedTo: true, assignedToName: true, loanProduct: true,
} as const

/** Leads that are being worked on: nearest follow-up first, then the newest. Others: the newest first. */
const sortFor = (stage: Stage | null, due: boolean): string[] =>
  due || (stage && stage !== 'new' && OPEN_STAGES.includes(stage)) ? ['followUpAt', '-lastEnquiryAt'] : ['-lastEnquiryAt', '-id']

export async function deskPage(
  { payload, user }: Asker,
  filters: DeskFilters,
  { stage = null, page = 1, limit = COLUMN_SIZE }: { stage?: Stage | null; page?: number; limit?: number },
  now = new Date(),
): Promise<DeskPage> {
  if (!user) return { cards: [], total: 0 }
  const where: Where[] = deskWhere(filters, user.id, now)
  if (stage) where.push({ stage: { equals: stage } })
  const { docs, totalDocs } = await payload.find({
    collection: 'leads',
    where: { and: where },
    sort: sortFor(stage, filters.due),
    limit: Math.min(limit, COLUMN_MAX),
    page,
    depth: 0,
    select: CARD_FIELDS,
    user,
    overrideAccess: false,
  })
  return {
    total: totalDocs,
    cards: docs.map((d) => ({
      id: d.id, name: d.name, phone: d.phone, city: d.city, amount: d.amount, stage: d.stage, priority: d.priority,
      followUpAt: d.followUpAt, createdAt: d.createdAt, assignedToName: d.assignedToName,
      loan: idOf(d.loanProduct), assignedTo: idOf(d.assignedTo),
    })),
  }
}

export async function boardData(asker: Asker, filters: DeskFilters, now = new Date()): Promise<BoardData> {
  const pages = await Promise.all(STAGES.map((s) => deskPage(asker, filters, { stage: s.value }, now)))
  return Object.fromEntries(STAGES.map((s, i) => [s.value, pages[i]])) as BoardData
}

export async function loanOptions({ payload, user }: Asker): Promise<LoanOption[]> {
  const { docs } = await payload.find({
    collection: 'loan-products', limit: 200, pagination: false, depth: 0, sort: 'order', select: { name: true }, user, overrideAccess: false,
  })
  return docs.map(({ id, name }) => ({ id, name }))
}
