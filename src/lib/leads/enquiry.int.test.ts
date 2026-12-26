import config from '@payload-config'
import { getPayload, type Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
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

  it('stops the sixth try from one address, even when they arrive together', async () => {
    const results = await Promise.all(Array.from({ length: 12 }, () => withinRateLimit(payload, 'int-test')))
    expect(results.filter(Boolean).length).toBeLessThanOrEqual(RATE_LIMIT)
    await payload.db.deleteMany({ collection: 'enquiry-attempts', where: { ipHash: { equals: 'int-test' } } })
    const oneByOne: boolean[] = []
    for (let i = 0; i < 7; i++) oneByOne.push(await withinRateLimit(payload, 'int-test'))
    expect(oneByOne).toEqual([true, true, true, true, true, false, false])
    expect(await withinRateLimit(payload, 'int-test-other')).toBe(true)
    await payload.db.deleteMany({ collection: 'enquiry-attempts', where: { ipHash: { equals: 'int-test-other' } } })
  })
})
