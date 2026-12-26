import { describe, expect, it } from 'vitest'
import { balanceTransfer, eligibility } from '.'
import { enabledCalculators, isLinkable } from './enabled'
import {
  applyHref, ELIGIBILITY_EXAMPLE, EMI_EXAMPLE, eligibilityResult, eligibilityValues, emiExample, emiValues,
  loanPresets, TRANSFER_EXAMPLE, transferResult, transferValues,
  type EligibilityRanges, type EmiRanges, type TransferRanges,
} from './inputs'
import seed from '@/seed/content/globals.json'

const calc = seed.calculators
const emiR = calc.emi as unknown as EmiRanges
const elR = calc.eligibility as unknown as EligibilityRanges
const btR = calc.balanceTransfer as unknown as TransferRanges
const loans = loanPresets([
  { slug: 'loan-against-property', name: 'LAP', amountMin: 1_000_000, amountMax: 155_000_000, tenureMaxMonths: 180, calculatorDefaults: { amount: 3_000_000, rate: 11, months: 120 } },
  { slug: 'credit-card', name: 'Card', calculatorDefaults: {} },
])

describe('the worked examples on the pages', () => {
  it('EMI', () => {
    const s = emiExample()
    expect([s.emi, s.totalPayment, s.totalInterest].map(Math.round)).toEqual([12679, 608587, 108587])
    // First month, as the page explains it.
    expect(Math.round((EMI_EXAMPLE.amount * EMI_EXAMPLE.rate) / 1200)).toBe(4163)
    expect(Math.round(s.emi - (EMI_EXAMPLE.amount * EMI_EXAMPLE.rate) / 1200)).toBe(8516)
  })
  it('eligibility', () => {
    const r = eligibility(ELIGIBILITY_EXAMPLE)
    expect([r.maxEmi, Math.round(r.amount)]).toEqual([27500, 1294597])
  })
  it('balance transfer', () => {
    const r = balanceTransfer(TRANSFER_EXAMPLE)
    expect([r.currentEmi, r.outstanding, r.newEmi, r.cost, r.netSaving].map(Math.round)).toEqual([11634, 425746, 11004, 20095, 10169])
    expect(Math.ceil(r.breakEvenMonths!)).toBe(32)
  })
})

describe('reading the address', () => {
  it('uses defaults when empty or nonsense', () => {
    const plain = { loan: '', amount: 500000, rate: 9.99, months: 48 }
    expect(emiValues(emiR, loans, {})).toEqual(plain)
    expect(emiValues(emiR, loans, { amount: '', rate: 'abc', months: '-4', loan: 'nope' })).toEqual(plain)
  })
  it('takes the loan type’s figures, then the address over them, inside the ranges', () => {
    expect(emiValues(emiR, loans, { loan: 'loan-against-property' })).toMatchObject({ amount: 3000000, rate: 11, months: 120 })
    expect(emiValues(emiR, loans, { amount: '999999999999', rate: '0', months: '9999' })).toMatchObject({ amount: 150000000, rate: 7, months: 360 })
    expect(emiValues(emiR, loans, { amount: '10 lakh', rate: '10.5' })).toMatchObject({ amount: 1000000, rate: 10.5 })
  })
  it('allows a 0% rate when the panel does', () => {
    expect(emiValues({ ...emiR, rate: { ...emiR.rate, min: 0 } }, loans, { rate: '0' }).rate).toBe(0)
  })
  it('leaves out loan types without starting figures', () => {
    expect(loans.map((l) => l.slug)).toEqual(['loan-against-property'])
  })
})

describe('eligibility page', () => {
  it('says nothing is left when EMIs are above the income share', () => {
    const v = eligibilityValues(elR, loans, { income: '20000', emis: '30000' })
    expect(eligibilityResult(v, elR)).toMatchObject({ amount: 0, maxEmi: 0, emi: 0 })
  })
  it('caps by age, product period and property', () => {
    const old = eligibilityValues(elR, loans, { age: '58' })
    expect(eligibilityResult(old, elR)).toMatchObject({ months: 24, shortenedByAge: true })
    expect(eligibilityResult({ ...old, age: 62 }, elR).amount).toBe(0)
    expect(eligibilityResult({ ...old, age: 62, type: 'self' }, elR).months).toBe(36)
    const lap = eligibilityValues(elR, loans, { loan: 'loan-against-property', income: '900000', months: '360', age: '25', property: '20 lakh' })
    expect(eligibilityResult(lap, elR, loans[0])).toMatchObject({ amount: 1200000, limitedBy: 'property', months: 180, shortenedByProduct: true })
    expect(eligibilityResult({ ...lap, property: 1000000 }, elR, loans[0]).belowMinimum).toBe(true)
  })
})

describe('transfer page', () => {
  it('starts from the panel and then follows the months left', () => {
    expect(transferValues(btR, {})).toMatchObject({ months: 60, paid: 12, newMonths: 48 })
    expect(transferValues(btR, { months: '120' })).toMatchObject({ newMonths: 108, ownMonths: false })
    expect(transferValues(btR, { months: '12', paid: '50' })).toMatchObject({ paid: 11, newMonths: 1 })
  })
  it('is not worth it at the same rate', () => {
    const v = transferValues(btR, { newRate: '16' })
    expect(transferResult(v, 18)).toMatchObject({ worthIt: false, breakEvenMonths: null })
  })
})

describe('links', () => {
  it('carry the values to the form', () => {
    expect(applyHref('home-loan', 2000000, 240)).toBe('/apply?loan=home-loan&amount=2000000&years=20')
    expect(applyHref('', 0, 48)).toBe('/apply')
  })
  it('drop switched off calculators', () => {
    const off = { emi: { enabled: false }, eligibility: { enabled: true }, balanceTransfer: { enabled: true } }
    expect(isLinkable('/calculators/emi', off)).toBe(false)
    expect(isLinkable('/calculators/emi?loan=x', off)).toBe(false)
    expect(isLinkable('/calculators', off)).toBe(true)
    expect(isLinkable('/loans', off)).toBe(true)
    expect(enabledCalculators(off).map((c) => c.key)).toEqual(['eligibility', 'balanceTransfer'])
    const none = { emi: { enabled: false }, eligibility: { enabled: false }, balanceTransfer: { enabled: false } }
    expect(isLinkable('/calculators', none)).toBe(false)
  })
})
