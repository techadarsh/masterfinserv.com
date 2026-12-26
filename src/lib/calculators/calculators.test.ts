import { describe, expect, it } from 'vitest'
import {
  amortisation,
  amortisationByYear,
  balanceTransfer,
  eligibility,
  emi,
  loanSummary,
  outstandingAfter,
  principalFromEmi,
} from '.'

/** Independent check: pay month by month instead of using the closed formula. */
const simulate = (principal: number, rate: number, payment: number, months: number) => {
  let balance = principal
  for (let i = 0; i < months; i++) balance += (balance * rate) / 1200 - payment
  return balance
}

describe('emi', () => {
  it('matches a published figure: 5 lakh, 10%, 3 years', () => {
    expect(Math.round(emi(500000, 10, 36))).toBe(16134)
  })
  it('clears the loan exactly when paid month by month', () => {
    for (const [p, r, n] of [[500000, 13, 48], [1000000, 17, 36], [3000000, 11, 120]] as const)
      expect(simulate(p, r, emi(p, r, n), n)).toBeCloseTo(0, 3)
  })
  it('handles zero interest and impossible input', () => {
    expect(emi(120000, 0, 12)).toBe(10000)
    for (const bad of [emi(0, 10, 12), emi(1000, 10, 0), emi(NaN, 10, 12), emi(-5, 10, 12)]) expect(bad).toBe(0)
  })
  it('summarises totals', () => {
    const s = loanSummary(500000, 10, 36)
    expect(s.totalPayment - s.totalInterest).toBeCloseTo(500000, 6)
    expect(loanSummary(0, 10, 36)).toEqual({ emi: 0, totalInterest: 0, totalPayment: 0 })
  })
})

describe('amortisation', () => {
  const rows = amortisation(500000, 13, 48)
  it('repays the principal and ends at zero', () => {
    expect(rows).toHaveLength(48)
    expect(rows.reduce((s, r) => s + r.principal, 0)).toBeCloseTo(500000, 4)
    expect(rows[47]!.balance).toBe(0)
    expect(rows[47]!.payment).toBeCloseTo(rows[0]!.payment, 4)
  })
  it('groups by year', () => {
    const years = amortisationByYear(amortisation(500000, 13, 30))
    expect(years.map((y) => y.year)).toEqual([1, 2, 3])
    expect(years[2]!.balance).toBe(0)
  })
  it('agrees with outstandingAfter', () => {
    expect(outstandingAfter(500000, 13, 48, 12)).toBeCloseTo(rows[11]!.balance, 4)
    expect(outstandingAfter(500000, 13, 48, 48)).toBe(0)
    expect(outstandingAfter(500000, 13, 48, 0)).toBeCloseTo(500000, 6)
  })
})

describe('eligibility', () => {
  const base = { income: 75000, existingEmi: 10000, annualRate: 12, months: 60, foir: 50 }
  it('uses the income share left after current EMIs', () => {
    const r = eligibility(base)
    expect(r.maxEmi).toBe(27500)
    expect(Math.round(r.amount)).toBe(1236264)
    expect(r.emi).toBeCloseTo(27500, 6)
    expect(r.limitedBy).toBe('income')
  })
  it('respects product, property and age limits', () => {
    expect(eligibility({ ...base, maxAmount: 1000000 })).toMatchObject({ amount: 1000000, limitedBy: 'product' })
    expect(eligibility({ ...base, propertyValue: 1500000, ltv: 60 })).toMatchObject({ amount: 900000, limitedBy: 'property' })
    expect(eligibility({ ...base, age: 58, maxAge: 60 }).months).toBe(24)
    expect(eligibility({ ...base, age: 65, maxAge: 60 }).amount).toBe(0)
  })
  it('returns zero when EMIs already use the whole share', () => {
    expect(eligibility({ ...base, existingEmi: 40000 })).toMatchObject({ amount: 0, emi: 0, limitedBy: 'none' })
  })
  it('is the reverse of emi', () => {
    expect(principalFromEmi(emi(700000, 14, 60), 14, 60)).toBeCloseTo(700000, 4)
    expect(principalFromEmi(1000, 0, 12)).toBe(12000)
  })
})

describe('balance transfer', () => {
  const input = {
    amount: 500000, currentRate: 14, months: 60, emisPaid: 12, newRate: 11,
    foreclosurePercent: 3, processingFeePercent: 1,
  }
  it('matches a step by step calculation', () => {
    const r = balanceTransfer(input)
    const e1 = emi(500000, 14, 60)
    const owed = simulate(500000, 14, e1, 12)
    const e2 = emi(owed, 11, 48)
    const cost = owed * 0.04 * 1.18
    expect(r.outstanding).toBeCloseTo(owed, 4)
    expect(r.newEmi).toBeCloseTo(e2, 6)
    expect(r.cost).toBeCloseTo(cost, 4)
    expect(r.netSaving).toBeCloseTo((e1 - e2) * 48 - cost, 3)
    expect(r.breakEvenMonths).toBeCloseTo(cost / (e1 - e2), 6)
    expect([r.currentEmi, r.outstanding, r.newEmi, r.cost, r.netSaving].map(Math.round)).toMatchInlineSnapshot(`
      [
        11634,
        425746,
        11004,
        20095,
        10169,
      ]
    `)
  })
  it('warns when a longer period or fees remove the benefit', () => {
    const longer = balanceTransfer({ ...input, newMonths: 84 })
    expect(longer).toMatchObject({ longerTenure: true, worthIt: false })
    expect(longer.monthlySaving).toBeGreaterThan(0)
    expect(balanceTransfer({ ...input, newRate: 16 })).toMatchObject({ breakEvenMonths: null, worthIt: false })
  })
  it('is empty for a finished loan', () => {
    expect(balanceTransfer({ ...input, emisPaid: 60 })).toMatchObject({ outstanding: 0, newEmi: 0, cost: 0, netSaving: 0 })
  })
})
