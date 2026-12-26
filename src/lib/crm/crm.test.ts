import type { PayloadRequest } from 'payload'
import { describe, expect, it } from 'vitest'
import { niceTop } from '@/components/admin/dashboard/Charts'
import { STAGES } from '@/lib/leads/stages'
import type { Offer } from '@/payload-types'
import { cardIndex, moveCard } from './board-state'
import { countByDay, countByLoan } from './dashboard'
import { ageLabel, dueLabel, dueState, fromIst, istDateKey, istDayStart } from './dates'
import { deskWhere, filterParams, readFilters, type BoardData, type LeadCard } from './desk'
import { leadEndpoints, offerEndpoints } from './endpoints'
import { copyForPublishing, extendedEnd, hasPendingDraft } from './offers'
import { teamMembers } from './team'

/** 00:30 on 26 December in India, still the 25th in UTC. */
const NOW = new Date('2026-12-25T19:00:00Z')

describe('days in India', () => {
  it('starts the day at Indian midnight', () => {
    expect(istDateKey(NOW)).toBe('2026-12-26')
    expect(istDayStart(NOW).toISOString()).toBe('2026-12-25T18:30:00.000Z')
    expect(istDayStart(NOW, 1).toISOString()).toBe('2026-12-26T18:30:00.000Z')
  })
  it('reads a typed day and refuses days that do not exist', () => {
    expect(fromIst('2026-12-27')).toBe('2026-12-27T04:30:00.000Z')
    expect(fromIst('2026-02-30')).toBeNull()
    expect(fromIst('')).toBeNull()
  })
  it('treats a follow-up as due for the whole day', () => {
    expect(dueState(null, NOW)).toBeNull()
    expect(dueState('2026-12-25T18:29:00Z', NOW)).toBe('overdue')
    expect(dueState('2026-12-25T18:30:00Z', NOW)).toBe('today')
    expect(dueState('2026-12-26T18:30:00Z', NOW)).toBe('later')
  })
  it('writes short labels', () => {
    expect(dueLabel('2026-12-24T04:30:00Z', NOW)).toBe('Overdue 2 days')
    expect(dueLabel('2026-12-26T04:30:00Z', NOW)).toBe('Today')
    expect(dueLabel('2026-12-27T11:00:00Z', NOW)).toBe('Tomorrow, 4:30 pm')
    expect(ageLabel('2026-12-25T18:55:00Z', NOW)).toBe('5 min')
    expect(ageLabel('2026-12-24T18:00:00Z', NOW)).toBe('1 day')
  })
})

describe('filters', () => {
  it('survive the address bar and drop nonsense', () => {
    const filters = { mine: true, due: true, loan: 4, q: 'asha' }
    expect(readFilters(filterParams(filters))).toEqual(filters)
    expect(readFilters(new URLSearchParams('mine=x&loan=-1&due=0'))).toEqual({ mine: false, due: false, loan: null, q: '' })
    expect(readFilters(new URLSearchParams('loan=99999999999')).loan).toBeNull()
  })
  it('finds a pasted phone number, and not every number for a name', () => {
    const none = { mine: false, due: false, loan: null }
    expect(JSON.stringify(deskWhere({ ...none, q: '+91 98765 43210' }, 1, NOW))).toContain('"contains":"9876543210"')
    expect(JSON.stringify(deskWhere({ ...none, q: 'Asha 123' }, 1, NOW))).not.toContain('phone')
    expect(deskWhere({ ...none, q: '' }, 1, NOW)).toEqual([])
  })
})

describe('board moves', () => {
  const card = (id: number, stage: LeadCard['stage']): LeadCard =>
    ({ id, stage, name: `L${id}`, phone: '9000000000', createdAt: '', loan: null, assignedTo: null })
  const board = Object.fromEntries(STAGES.map((s) => [s.value, { cards: [], total: 0 }])) as unknown as BoardData
  board.new = { cards: [card(1, 'new'), card(2, 'new'), card(3, 'new')], total: 40 }

  it('moves the card and both totals, and a rollback restores the exact board', () => {
    const lead = board.new.cards[1]!
    const index = cardIndex(board, lead)
    const moved = moveCard(board, lead, 'contacted')
    expect(moved.new).toMatchObject({ total: 39, cards: [{ id: 1 }, { id: 3 }] })
    expect(moved.contacted).toMatchObject({ total: 1, cards: [{ id: 2, stage: 'contacted' }] })
    expect(moveCard(moved, moved.contacted.cards[0]!, 'new', index)).toEqual(board)
  })
  it('does nothing when dropped where it was', () => expect(moveCard(board, board.new.cards[0]!, 'new')).toBe(board))
})

describe('dashboard numbers', () => {
  it('counts by Indian day and keeps empty days', () => {
    const days = countByDay(['2026-12-25T18:29:00Z', '2026-12-25T18:31:00Z', '2020-01-01T00:00:00Z'], NOW, 3)
    expect(days).toEqual([{ day: '2026-12-24', count: 0 }, { day: '2026-12-25', count: 1 }, { day: '2026-12-26', count: 1 }])
  })
  it('folds small loan types together without losing any', () => {
    const names = new Map([[1, 'A'], [2, 'B'], [3, 'C'], [4, 'D']])
    const rows = countByLoan([1, 1, 1, 2, 2, 3, 4, null, 99], names, 3)
    expect(rows.map((r) => [r.label, r.count])).toEqual([['A', 3], ['B', 2], ['Other loan types', 2], ['Not chosen', 2]])
  })
  it('picks a round top for the axis', () => expect([0, 2, 3, 28, 61, 101].map(niceTop)).toEqual([2, 2, 4, 40, 100, 200]))
})

describe('offers', () => {
  it('extends from the end date, or from now when it is over', () => {
    expect(extendedEnd('2026-12-30T00:00:00.000Z', NOW)).toBe('2027-01-06T00:00:00.000Z')
    expect(extendedEnd('2026-01-01T00:00:00.000Z', NOW)).toBe('2027-01-01T19:00:00.000Z')
  })
  it('knows a pending draft and copies content only', () => {
    const live = { id: 1, title: 'x', _status: 'published', createdAt: '', updatedAt: '', liveStatus: 'Live' } as unknown as Offer
    expect(hasPendingDraft(live, { ...live, _status: 'draft' })).toBe(true)
    expect(hasPendingDraft(live, live)).toBe(false)
    expect(copyForPublishing(live)).toEqual({ title: 'x' })
  })
})

describe('who may call the endpoints', () => {
  const never = new Proxy({}, { get: () => { throw new Error('the database was touched') } })
  const call = (handler: (req: PayloadRequest) => Response | Promise<Response>, user: unknown) =>
    handler({ user, payload: never, searchParams: new URLSearchParams(), routeParams: { id: '1' }, json: async () => ({}) } as unknown as PayloadRequest)

  it.each(leadEndpoints.map((e) => [e.path, e.handler] as const))('leads%s refuses strangers, editors and switched-off staff', async (_, handler) => {
    for (const user of [null, { role: 'editor' }, { role: 'staff', active: false }]) expect((await call(handler, user)).status).toBe(403)
  })
  it.each(offerEndpoints.map((e) => [e.path, e.handler] as const))('offers%s refuses strangers and staff', async (_, handler) => {
    for (const user of [null, { role: 'staff' }]) expect((await call(handler, user)).status).toBe(403)
  })
  it('gives team names to nobody outside the lead team', async () => {
    for (const user of [null, { role: 'editor' }]) expect(await teamMembers(never as never, user)).toEqual([])
  })
})
