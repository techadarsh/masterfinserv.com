import type { CollectionSlug, Where } from 'payload'
import { OPEN_STAGES, STAGES, type Stage } from '@/lib/leads/stages'
import type { Lead } from '@/payload-types'
import { istDateKey, istDayStart } from './dates'
import { deskPage, dueWhere, loanOptions, type Asker, type LeadCard } from './desk'

export const CHART_DAYS = 30
const FOLLOW_UPS_SHOWN = 8

export type DayCount = { day: string; count: number }
export type NamedCount = { key: string; label: string; count: number }

export type LeadSummary = {
  newToday: number
  overdue: number
  dueToday: number
  unassigned: number
  followUps: LeadCard[]
  stages: (NamedCount & { key: Stage })[]
  loans: NamedCount[]
  days: DayCount[]
}

/** One entry for each of the last `days` days in India, also for days without leads. */
export function countByDay(createdAt: string[], now: Date, days = CHART_DAYS): DayCount[] {
  const counts = new Map<string, number>()
  for (let back = days - 1; back >= 0; back--) counts.set(istDateKey(istDayStart(now, -back)), 0)
  for (const at of createdAt) {
    const day = istDateKey(new Date(at))
    if (counts.has(day)) counts.set(day, counts.get(day)! + 1)
  }
  return [...counts].map(([day, count]) => ({ day, count }))
}

/** The biggest first; whatever does not fit goes into "Other". */
export function countByLoan(loans: (number | null)[], names: Map<number, string>, max = 7): NamedCount[] {
  const counts = new Map<string, number>()
  for (const id of loans) {
    const key = id !== null && names.has(id) ? String(id) : ''
    counts.set(key, (counts.get(key) ?? 0) + 1)
  }
  const none = counts.get('') ?? 0
  counts.delete('')
  const named = [...counts]
    .map(([key, count]) => ({ key, label: names.get(Number(key))!, count }))
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label))
  const top = named.length > max ? named.slice(0, max - 1) : named
  const rest = named.slice(top.length).reduce((sum, n) => sum + n.count, 0)
  if (rest) top.push({ key: 'other', label: 'Other loan types', count: rest })
  if (none) top.push({ key: 'none', label: 'Not chosen', count: none })
  return top
}

export async function leadSummary(asker: Asker, now = new Date()): Promise<LeadSummary> {
  const { payload, user } = asker
  const count = async (and: Where[]) =>
    (await payload.count({ collection: 'leads', where: { and }, user, overrideAccess: false })).totalDocs
  const today = istDayStart(now).toISOString()

  const [newToday, due, overdue, unassigned, followUps, names, recent, ...stages] = await Promise.all([
    count([{ createdAt: { greater_than_equal: today } }]),
    count(dueWhere(now)),
    count([{ followUpAt: { less_than: today } }, { stage: { in: OPEN_STAGES } }]),
    count([{ assignedTo: { exists: false } }, { stage: { in: OPEN_STAGES } }]),
    deskPage(asker, { mine: false, due: true, loan: null, q: '' }, { limit: FOLLOW_UPS_SHOWN }, now),
    loanOptions(asker),
    payload.find({
      collection: 'leads',
      where: { createdAt: { greater_than_equal: istDayStart(now, 1 - CHART_DAYS).toISOString() } },
      select: { createdAt: true, loanProduct: true },
      depth: 0,
      pagination: false,
      user,
      overrideAccess: false,
    }),
    ...STAGES.map((s) => count([{ stage: { equals: s.value } }])),
  ])
  const docs = recent.docs as Pick<Lead, 'createdAt' | 'loanProduct'>[]

  return {
    newToday,
    overdue,
    dueToday: due - overdue,
    unassigned,
    followUps: followUps.cards,
    stages: STAGES.map((s, i) => ({ key: s.value, label: s.label, count: stages[i]! })),
    loans: countByLoan(
      docs.map((d) => (typeof d.loanProduct === 'number' ? d.loanProduct : null)),
      new Map(names.map((n) => [n.id, n.name])),
    ),
    days: countByDay(docs.map((d) => d.createdAt), now),
  }
}

export type SetupTask = { label: string; why: string; href: string; done: boolean }
export type DraftItem = { label: string; kind: string; href: string; changed: string }
export type ContentSummary = {
  ending: { id: number; title: string; endsAt: string }[]
  drafts: DraftItem[]
  moreDrafts: number
  tasks: SetupTask[]
}

/** Everything the owner publishes, with the field that names it. */
const PUBLISHED_KINDS = [
  ['offers', 'title', 'Offer'],
  ['posts', 'title', 'Article'],
  ['pages', 'title', 'Page'],
  ['loan-products', 'name', 'Loan type'],
  ['lenders', 'name', 'Lender'],
  ['testimonials', 'name', 'Customer review'],
  ['faqs', 'question', 'Common question'],
  ['team', 'name', 'Team member'],
  ['cities', 'name', 'City'],
] as const satisfies readonly (readonly [CollectionSlug, string, string])[]
const DRAFTS_SHOWN = 8

/** `focus` opens the right tab and jumps to the field, see FocusField. */
const settingsLink = (global: string, tab: string, field: string) =>
  `/admin/globals/${global}?tab=${encodeURIComponent(tab)}&focus=${encodeURIComponent(field)}`

export async function contentSummary({ payload, user }: Asker, isAdmin: boolean, now = new Date()): Promise<ContentSummary> {
  const own = { user, overrideAccess: false, depth: 0 } as const
  const count = async (collection: CollectionSlug, where?: Where) => (await payload.count({ collection, where, user, overrideAccess: false })).totalDocs
  const published: Where = { _status: { equals: 'published' } }

  const [ending, settings, seo, about, reviews, lenders, ...drafts] = await Promise.all([
    payload.find({
      ...own,
      collection: 'offers',
      where: {
        and: [
          published,
          { endsAt: { greater_than: now.toISOString() } },
          { endsAt: { less_than: new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000).toISOString() } },
        ],
      },
      select: { title: true, endsAt: true },
      sort: 'endsAt',
      limit: 10,
    }),
    payload.findGlobal({ ...own, slug: 'site-settings' }),
    payload.findGlobal({ ...own, slug: 'seo-settings' }),
    payload.findGlobal({ ...own, slug: 'about-page' }),
    count('testimonials', published),
    count('lenders', published),
    ...PUBLISHED_KINDS.map(([collection]) =>
      payload.find({ ...own, collection, draft: true, where: { _status: { equals: 'draft' } }, sort: '-updatedAt', limit: DRAFTS_SHOWN }),
    ),
  ])

  const all = PUBLISHED_KINDS.flatMap(([collection, title, kind], i): DraftItem[] =>
    drafts[i]!.docs.map((doc) => ({
      kind,
      label: String((doc as unknown as Record<string, unknown>)[title] || 'No title yet'),
      href: `/admin/collections/${collection}/${doc.id}`,
      changed: doc.updatedAt,
    })),
  ).sort((a, b) => b.changed.localeCompare(a.changed))
  const total = drafts.reduce((sum, d) => sum + d.totalDocs, 0)

  // Settings belong to admins, so an editor sees only the jobs they can do.
  const adminTasks: SetupTask[] = [
    { label: 'Office address', why: 'Shown on Contact and needed by Google.', href: settingsLink('site-settings', 'Contact', 'contact.address'), done: !!settings.contact?.address },
    { label: 'Google Maps link', why: 'Lets visitors open directions.', href: settingsLink('site-settings', 'Contact', 'contact.mapsUrl'), done: !!settings.contact?.mapsUrl },
    { label: 'Opening hours', why: 'People call when they know you are open.', href: settingsLink('site-settings', 'Contact', 'contact.hours'), done: !!settings.contact?.hours?.length },
    { label: 'Google Analytics ID', why: 'Counts visits after the visitor accepts.', href: settingsLink('seo-settings', 'Tracking and verification', 'ga4Id'), done: !!seo.ga4Id },
  ]
  const tasks: SetupTask[] = [
    ...(isAdmin ? adminTasks : []),
    { label: 'Photos of you and the office', why: 'Real photos build trust.', href: '/admin/globals/about-page?focus=photos', done: !!about.photos?.length },
    { label: 'Customer reviews', why: 'Hidden on the website until you publish one.', href: '/admin/collections/testimonials/create', done: reviews > 0 },
    { label: 'Lenders you work with', why: 'Shown on the website. List only real partners.', href: '/admin/collections/lenders', done: lenders > 0 },
  ]
  return {
    ending: ending.docs.map(({ id, title, endsAt }) => ({ id, title, endsAt: endsAt! })),
    drafts: all.slice(0, DRAFTS_SHOWN),
    moreDrafts: Math.max(0, total - DRAFTS_SHOWN),
    tasks,
  }
}
