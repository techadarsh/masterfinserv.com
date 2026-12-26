import { afterEach, describe, expect, it, vi } from 'vitest'
import { isSafeLink } from '@/fields/validate'
import { isCronRequest } from './cron'
import { formatDate, formatINR, formatLakhCrore, formatMonths, formatPercent, formatRateRange, parseAmount, startingRateNote } from './format'
import { offerFits, offerFloor, offerState } from './offers'
import { normaliseMobile, telUrl, whatsappUrl } from './phone'
import { slugify } from './slug'

describe('format', () => {
  it('writes rupees the Indian way', () => {
    expect(formatINR(1234567)).toBe('₹12,34,567')
    expect(formatLakhCrore(1000000)).toBe('₹10 lakh')
    expect(formatLakhCrore(1250000)).toBe('₹12.5 lakh')
    expect(formatLakhCrore(9999999)).toBe('₹1 crore')
    expect(formatLakhCrore(2000000000)).toBe('₹200 crore')
    expect(formatLakhCrore(50000)).toBe('₹50,000')
    expect(formatINR(NaN)).toBe('')
  })
  it('writes rates, periods and dates', () => {
    expect(formatPercent(10.5)).toBe('10.5%')
    expect(formatRateRange(10, 24)).toBe('10% to 24%')
    expect(formatRateRange(10, 10)).toBe('10%')
    expect(formatRateRange(null, null)).toBe('')
    expect([formatMonths(48), formatMonths(18), formatMonths(1), formatMonths(0)]).toEqual(['4 years', '1 year 6 months', '1 month', ''])
    expect(formatDate('2026-12-25T20:00:00Z')).toBe('26 Dec 2026')
    expect(formatDate('nonsense')).toBe('')
  })
  it('reads amounts as people type them', () => {
    expect(['10,00,000', '₹ 10 lakh', '1.5 cr', '50k', 'Rs. 5000/-', '2 lacs'].map(parseAmount)).toEqual([
      1000000, 1000000, 15000000, 50000, 5000, 200000,
    ])
    expect(['', 'ten', '-5', '1.2.3', '5 dollars'].map(parseAmount)).toEqual([null, null, null, null, null])
  })
})

it('phone', () => {
  for (const ok of ['9876543210', '+91 98765 43210', '09876543210', '0091-9876543210'])
    expect(normaliseMobile(ok)).toBe('9876543210')
  for (const bad of ['12345', '5876543210', '98765432101', 'call me', '']) expect(normaliseMobile(bad)).toBeNull()
  expect(whatsappUrl('98765 43210', 'Hi & bye')).toBe('https://wa.me/919876543210?text=Hi%20%26%20bye')
  expect(whatsappUrl('')).toBe('')
  expect(telUrl('022 4000 0000')).toBe('tel:+912240000000')
  expect(telUrl('+44 20 7946 0958')).toBe('tel:+442079460958')
  expect(telUrl('+91 98765 43210')).toBe('tel:+919876543210')
})

it('offerState follows the clock', () => {
  const now = new Date('2026-06-15T00:00:00Z')
  const at = (startsAt: string | null, endsAt: string | null, _status = 'published') => offerState({ startsAt, endsAt, _status }, now)
  expect(at(null, null)).toBe('live')
  expect(at('2026-06-16', null)).toBe('scheduled')
  expect(at('2026-06-01', '2026-06-15T00:00:00Z')).toBe('expired')
  expect(at('2026-06-01', '2026-06-20')).toBe('live')
  expect(at(null, null, 'draft')).toBe('draft')
})

it('general offers show only on loans large enough for them', () => {
  expect(offerFloor('Zero processing fee on loans above ₹15 lakh')).toBe(1500000)
  expect(offerFloor('Home loans from 8.5%')).toBe(0)
  expect(offerFloor('Festive offer')).toBe(0)
  const offer = { title: 'Zero processing fee on loans above ₹15 lakh' }
  const loan = (amountMax: number | null, usual?: number) => ({ slug: 'x', amountMax, calculatorDefaults: usual ? { amount: usual } : null })
  expect(offerFits(offer, loan(10000000))).toBe(true)
  expect(offerFits(offer, loan(1000000))).toBe(false) // a small loan
  expect(offerFits(offer, loan(null, 700000))).toBe(false) // car: no limit on record
  expect(offerFits(offer, loan(null, 2500000))).toBe(true) // balance transfer
  expect(offerFits({ title: 'Any' }, loan(null))).toBe(false) // credit card
  expect(offerFits({ title: 'Any', loanProduct: { slug: 'x' } }, loan(null))).toBe(true)
})

it('the starting rate is said only for the lowest rate of a range', () => {
  const loan = { name: 'Personal loan', rateMin: 9.99, rateMax: 23.99 }
  expect(startingRateNote(9.99, loan)).toBe(
    '9.99% is the starting rate. The lender may set a higher one (personal loan: 9.99% to 23.99%).',
  )
  expect(startingRateNote(12, loan)).toBe('')
  expect(startingRateNote(9.99, undefined)).toBe('')
})

it('slugify', () => {
  expect(slugify("  What's FOIR? & Why ")).toBe('whats-foir-and-why')
  expect(slugify('ऋण')).toBe('')
})

it('links cannot run scripts', () => {
  for (const ok of ['/loans', '#top', 'https://x.in/a', 'tel:+91', 'mailto:a@b.in']) expect(isSafeLink(ok)).toBe(true)
  for (const bad of ['javascript:alert(1)', '//evil.com', '/\\evil.com', 'data:text/html,x', 'loans']) expect(isSafeLink(bad)).toBe(false)
})

describe('cron secret', () => {
  afterEach(() => vi.unstubAllEnvs())
  const ask = (value?: string) => isCronRequest(new Headers(value ? { authorization: value } : {}))
  it('fails closed when it is unset, blank or short', () => {
    vi.stubEnv('CRON_SECRET', undefined)
    expect([ask(), ask('Bearer undefined'), ask('Bearer ')]).toEqual([false, false, false])
    vi.stubEnv('CRON_SECRET', 'short')
    expect(ask('Bearer short')).toBe(false)
  })
  it('accepts only the exact secret', () => {
    vi.stubEnv('CRON_SECRET', 'a-long-enough-secret')
    expect([ask('Bearer a-long-enough-secret'), ask('a-long-enough-secret'), ask('Bearer a-long-enough-secreT')]).toEqual([true, false, false])
  })
})
