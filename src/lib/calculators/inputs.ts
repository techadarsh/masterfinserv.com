/**
 * What the calculator pages start with: the address first, then the loan type's figures, then the panel's defaults.
 * Shared by the server (first render, works without JavaScript) and the browser.
 */
import { parseAmount } from '@/lib/format'
import { balanceTransfer, eligibility, emi, loanSummary } from '.'

export type Range = { min: number; max: number; step: number; default: number }
export type Query = Record<string, string | string[] | undefined>

export type LoanPreset = {
  slug: string
  name: string
  amount: number
  rate: number
  rateMin: number | null
  rateMax: number | null
  months: number
  amountMin: number | null
  amountMax: number | null
  maxMonths: number | null
  asOf: string | null
}

type Product = {
  slug: string
  name: string
  rateMin?: number | null
  rateMax?: number | null
  amountMin?: number | null
  amountMax?: number | null
  tenureMaxMonths?: number | null
  ratesAsOf?: string | null
  calculatorDefaults?: { amount?: number | null; rate?: number | null; months?: number | null } | null
}

/** Loan types with all three starting figures. */
export const loanPresets = (products: Product[]): LoanPreset[] =>
  products.flatMap((p) => {
    const d = p.calculatorDefaults
    if (!d?.amount || !d.rate || !d.months) return []
    return [{
      slug: p.slug, name: p.name, amount: d.amount, rate: d.rate, months: d.months,
      rateMin: p.rateMin ?? null, rateMax: p.rateMax ?? null,
      amountMin: p.amountMin ?? null, amountMax: p.amountMax ?? null,
      maxMonths: p.tenureMaxMonths ?? null, asOf: p.ratesAsOf ?? null,
    }]
  })

export const clamp = (n: number, { min, max }: { min: number; max: number }) => Math.min(max, Math.max(min, n))

export const first = (query: Query, key: string): string => {
  const value = query[key]
  return ((Array.isArray(value) ? value[0] : value) ?? '').trim().slice(0, 60)
}

/** A figure from the address, kept inside the range. Null when it is missing or not a number. */
export function readNumber(query: Query, key: string, range: { min: number; max: number }): number | null {
  const text = first(query, key)
  const n = parseAmount(text) === null ? NaN : /^[\d.]+$/.test(text) ? Number(text) : parseAmount(text)!
  return Number.isFinite(n) ? clamp(n, range) : null
}

const loanOf = (query: Query, loans: LoanPreset[]) => loans.find((l) => l.slug === first(query, 'loan'))

/* EMI ------------------------------------------------------------------------------------- */

export type EmiRanges = { amount: Range; rate: Range; months: Range }
export type EmiValues = { loan: string; amount: number; rate: number; months: number }

export function emiValues(ranges: EmiRanges, loans: LoanPreset[], query: Query): EmiValues {
  const loan = loanOf(query, loans)
  const pick = (key: 'amount' | 'rate' | 'months') =>
    readNumber(query, key, ranges[key]) ?? clamp(loan?.[key] ?? ranges[key].default, ranges[key])
  return { loan: loan?.slug ?? '', amount: pick('amount'), rate: pick('rate'), months: Math.round(pick('months')) }
}

/* Eligibility ----------------------------------------------------------------------------- */

export const PROPERTY_LOAN = 'loan-against-property'

export type EligibilityRanges = {
  income: Range; existingEmi: Range; rate: Range; months: Range
  foirPercent: Range; ltvPercent: Range; propertyValue: Range; age: Range
  retirementAgeSalaried: number; maxAgeSelfEmployed: number
}
export type EligibilityValues = {
  loan: string; type: 'salaried' | 'self'
  income: number; existingEmi: number; rate: number; months: number
  foir: number; ltv: number; property: number; age: number
}

export function eligibilityValues(r: EligibilityRanges, loans: LoanPreset[], query: Query): EligibilityValues {
  const loan = loanOf(query, loans)
  const pick = (key: string, range: Range, preset?: number) => readNumber(query, key, range) ?? clamp(preset ?? range.default, range)
  return {
    loan: loan?.slug ?? '',
    type: first(query, 'type') === 'self' ? 'self' : 'salaried',
    income: pick('income', r.income),
    existingEmi: pick('emis', r.existingEmi),
    rate: pick('rate', r.rate, loan?.rate),
    months: Math.round(pick('months', r.months, loan?.months)),
    foir: pick('foir', r.foirPercent),
    ltv: pick('ltv', r.ltvPercent),
    property: pick('property', r.propertyValue),
    age: Math.round(pick('age', r.age)),
  }
}

export function eligibilityResult(v: EligibilityValues, r: EligibilityRanges, loan?: LoanPreset) {
  const maxAge = v.type === 'self' ? r.maxAgeSelfEmployed : r.retirementAgeSalaried
  const asked = loan?.maxMonths ? Math.min(v.months, loan.maxMonths) : v.months
  const secured = v.loan === PROPERTY_LOAN
  const result = eligibility({
    income: v.income, existingEmi: v.existingEmi, annualRate: v.rate, months: asked, foir: v.foir,
    age: v.age, maxAge,
    maxAmount: loan?.amountMax ?? undefined,
    propertyValue: secured ? v.property : undefined,
    ltv: secured ? v.ltv : undefined,
  })
  /** Down to the last thousand: a rough figure should not look exact. */
  const amount = Math.floor(result.amount / 1000) * 1000
  return {
    ...result,
    amount,
    emi: emi(amount, v.rate, result.months),
    maxAge,
    secured,
    allEmis: (v.income * v.foir) / 100,
    byIncome: eligibility({ income: v.income, existingEmi: v.existingEmi, annualRate: v.rate, months: result.months, foir: v.foir }).amount,
    byProperty: (v.property * v.ltv) / 100,
    shortenedByProduct: asked < v.months,
    shortenedByAge: result.months < asked,
    belowMinimum: !!loan?.amountMin && amount > 0 && amount < loan.amountMin,
  }
}

/* Balance transfer ------------------------------------------------------------------------ */

export type TransferRanges = {
  amount: Range; currentRate: Range; months: Range; emisPaid: Range; newRate: Range; newMonths: Range
  processingFeePercent: Range; foreclosurePercent: Range; otherCosts: Range; gstPercent: number
}
export type TransferValues = {
  amount: number; rate: number; months: number; paid: number
  newRate: number; newMonths: number; fee: number; closure: number; other: number
  /** False until someone chooses a new period: until then it follows the months left. */
  ownMonths: boolean
}

/** At least one instalment must be left. */
export const paidMax = (r: TransferRanges, months: number) => Math.max(r.emisPaid.min, Math.min(r.emisPaid.max, months - 1))

export function transferValues(r: TransferRanges, query: Query): TransferValues {
  const pick = (key: string, range: Range) => readNumber(query, key, range) ?? range.default
  const months = Math.round(pick('months', r.months))
  const paid = Math.round(clamp(pick('paid', r.emisPaid), { min: r.emisPaid.min, max: paidMax(r, months) }))
  const chosen = readNumber(query, 'newMonths', { min: 1, max: r.newMonths.max })
  const changed = first(query, 'months') !== '' || first(query, 'paid') !== ''
  return {
    amount: pick('amount', r.amount),
    rate: pick('rate', r.currentRate),
    months,
    paid,
    newRate: pick('newRate', r.newRate),
    newMonths: Math.round(chosen ?? (changed ? months - paid : r.newMonths.default)),
    fee: pick('fee', r.processingFeePercent),
    closure: pick('closure', r.foreclosurePercent),
    other: pick('other', r.otherCosts),
    ownMonths: chosen !== null,
  }
}

export const transferResult = (v: TransferValues, gstPercent: number) =>
  balanceTransfer({
    amount: v.amount, currentRate: v.rate, months: v.months, emisPaid: v.paid,
    newRate: v.newRate, newMonths: v.newMonths,
    processingFeePercent: v.fee, foreclosurePercent: v.closure, otherCosts: v.other, gstPercent,
  })

/* Shared ---------------------------------------------------------------------------------- */

/** The enquiry form with what was worked out already filled in. */
export function applyHref(loan: string, amount: number, months: number): string {
  const q = new URLSearchParams()
  if (loan) q.set('loan', loan)
  if (amount >= 1) q.set('amount', String(Math.round(amount)))
  const years = Math.round(months / 12)
  if (amount >= 1 && years >= 1 && years <= 40) q.set('years', String(years))
  return q.size ? `/apply?${q}` : '/apply'
}

/* The worked examples printed under each calculator. Tests pin the figures. */
export const EMI_EXAMPLE = { amount: 500_000, rate: 9.99, months: 48 }
export const emiExample = () => loanSummary(EMI_EXAMPLE.amount, EMI_EXAMPLE.rate, EMI_EXAMPLE.months)
export const ELIGIBILITY_EXAMPLE = { income: 75_000, existingEmi: 10_000, annualRate: 9.99, months: 60, foir: 50 }
export const TRANSFER_EXAMPLE = {
  amount: 500_000, currentRate: 14, months: 60, emisPaid: 12, newRate: 11,
  foreclosurePercent: 3, processingFeePercent: 1, gstPercent: 18,
}
