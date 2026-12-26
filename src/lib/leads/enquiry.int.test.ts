import config from '@payload-config'
import { getPayload, type Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { deleteOldLeads } from './retention'
import { RATE_LIMIT, REPEAT_WINDOW, saveEnquiry, withinRateLimit, type EnquiryContext } from './enquiry'

/** Needs a migrated throwaway database: `pnpm test:int` with DATABASE_URL set. */
const PHONE = '9000000001'
const ctx: EnquiryContext = {
  pageUrl: '/loans/personal-loan', utm: { source: 'test' }, ip: '203.0.113.9', ipHash: 'int-test',
  consentText: 'I agree', marketing: false, marketingText: 'Offers',
}

describe.skipIf(process.env.RUN_DB_TESTS !== '1')('enquiries in the database', () => {
  let payload: Payload
  const clean = async () => {
    await payload.delete({ collection: 'leads', where: { phone: { equals: PHONE } } })
    await payload.db.deleteMany({ collection: 'enquiry-attempts', where: { ipHash: { equals: 'int-test' } } })
  }
  beforeAll(async () => {
    payload = await getPayload({ config })
    await clean()
  })
  afterAll(async () => {
    await clean()
    await payload.destroy()
  })

  it('saves consent, joins a repeat within seven days, and starts again after that', async () => {
    const first = await saveEnquiry(payload, { name: 'Asha', phone: PHONE, amount: 500000 }, ctx, 'Personal Loan')
    expect(first.repeat).toBe(false)
    expect(first.lead).toMatchObject({
      stage: 'new', source: 'Website', utm: { source: 'test' },
      consent: { text: 'I agree', marketing: false, ip: '203.0.113.9' },
    })
    expect(first.lead.consent?.at).toBeTruthy()

    const second = await saveEnquiry(payload, { name: 'Someone else', phone: PHONE, amount: 900000 }, ctx, 'Home Loan')
    expect(second.repeat).toBe(true)
    expect(second.lead).toMatchObject({ id: first.lead.id, name: 'Asha', amount: 500000 })
    expect(second.lead.activity).toHaveLength(2)
    expect(second.lead.activity![1]!.text).toContain('Home Loan')

    const later = new Date(Date.now() + REPEAT_WINDOW + 60_000)
    const third = await saveEnquiry(payload, { name: 'Asha', phone: PHONE }, ctx, null, later)
    expect(third.repeat).toBe(false)

    await payload.update({ collection: 'leads', where: { phone: { equals: PHONE } }, data: { stage: 'closed', closedReason: 'Test' } })
    expect((await saveEnquiry(payload, { name: 'Asha', phone: PHONE }, ctx, null)).repeat).toBe(false)
  })

  it('stops too many tries from one address, even when they arrive together', async () => {
    const results = await Promise.all(Array.from({ length: RATE_LIMIT + 5 }, () => withinRateLimit(payload, 'int-test')))
    expect(results.filter(Boolean).length).toBeLessThanOrEqual(RATE_LIMIT)
    await payload.db.deleteMany({ collection: 'enquiry-attempts', where: { ipHash: { equals: 'int-test' } } })
    const oneByOne: boolean[] = []
    for (let i = 0; i < RATE_LIMIT + 2; i++) oneByOne.push(await withinRateLimit(payload, 'int-test'))
    expect(oneByOne).toEqual([...Array(RATE_LIMIT).fill(true), false, false])
    expect(await withinRateLimit(payload, 'int-test-other')).toBe(true)
    await payload.db.deleteMany({ collection: 'enquiry-attempts', where: { ipHash: { equals: 'int-test-other' } } })
  })

  const mine = () => payload.find({ collection: 'leads', where: { phone: { equals: PHONE } }, sort: 'id', depth: 0 })

  it('makes one lead when the same person sends many times at once', async () => {
    await clean()
    const results = await Promise.all(Array.from({ length: 25 }, () => saveEnquiry(payload, { name: 'Asha', phone: PHONE }, ctx, null)))
    expect(results.filter((r) => !r.repeat)).toHaveLength(1)
    const { docs } = await mine()
    expect(docs).toHaveLength(1)
    expect(docs[0]!.activity).toHaveLength(25)
  })

  it('records a withdrawal, and takes a later enquiry as a new permission', async () => {
    await clean()
    const { lead } = await saveEnquiry(payload, { name: 'Asha', phone: PHONE }, ctx, null)
    const doc = await payload.update({ collection: 'leads', id: lead.id, data: { consent: { withdrawnAt: '2026-12-26T00:00:00.000Z' } } })
    expect(doc.consent).toMatchObject({ text: 'I agree', withdrawnAt: '2026-12-26T00:00:00.000Z' })
    expect(doc.activity!.at(-1)!.text).toContain('Permission withdrawn')
    expect((await saveEnquiry(payload, { name: 'Asha', phone: PHONE }, ctx, null)).repeat).toBe(false)
  })

  it('deletes only leads that were left alone for 24 months', async () => {
    await clean()
    const old = '2020-01-01T00:00:00.000Z'
    const make = async (data: object) => {
      const { id } = await payload.create({ collection: 'leads', data: { name: 'Asha', phone: PHONE, stage: 'new', lastEnquiryAt: old, ...data } })
      return id
    }
    const [gone, wrote, planned, touched] = [
      await make({}), await make({ lastEnquiryAt: new Date().toISOString() }),
      await make({ followUpAt: new Date(Date.now() + 86_400_000).toISOString() }), await make({}),
    ]
    for (const id of [gone, wrote, planned]) await payload.db.updateOne({ collection: 'leads', id, data: { updatedAt: old } })
    await deleteOldLeads(payload)
    const left = (await mine()).docs.map((d) => d.id)
    expect(left).toEqual([wrote, planned, touched])
    expect(left).not.toContain(gone)
  })
})
