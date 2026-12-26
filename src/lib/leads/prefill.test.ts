import { describe, expect, it } from 'vitest'
import { prefillValues, readPrefill } from './prefill'
import type { EnquiryField, EnquiryStep } from './schema'

const field = (f: Partial<EnquiryField>): EnquiryField => ({
  key: 'x', label: 'X', type: 'text', options: [], required: false, width: 'full', mapsTo: 'none', ...f,
})
const steps: EnquiryStep[] = [
  {
    fields: [
      field({ key: 'loan', type: 'select', mapsTo: 'loanProduct', options: [{ label: 'Home loan', value: 'home-loan' }] }),
      field({ key: 'sum', type: 'amount', mapsTo: 'amount' }),
      field({ key: 'town', mapsTo: 'city' }),
    ],
  },
]

describe('readPrefill', () => {
  it('reads the home page sentence', () =>
    expect(readPrefill({ loan: 'home-loan', amount: '12.5', unit: 'lakh', years: '4' })).toMatchObject({
      loan: 'home-loan', amount: 1250000, years: 4,
    }))
  it('takes a plain amount', () => expect(readPrefill({ amount: '10,00,000' }).amount).toBe(1000000))
  it('ignores nonsense', () =>
    expect(readPrefill({ amount: '<script>', unit: 'moon', years: '4.5', loan: ['', 'a'] })).toEqual({}))
  it('keeps campaign tags', () => expect(readPrefill({ utm_source: 'x' }).utm).toEqual({ source: 'x' }))
})

describe('prefillValues', () => {
  it('fills the questions by meaning, not by name', () =>
    expect(prefillValues(steps, { loan: 'home-loan', amount: 1000000, city: 'Indore' })).toEqual({
      loan: 'home-loan', sum: '10,00,000', town: 'Indore',
    }))
  it('drops a loan type that is not offered', () => expect(prefillValues(steps, { loan: 'moon-loan' })).toEqual({}))
})
