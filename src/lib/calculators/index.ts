/** Loan arithmetic. Pure functions: safe on the server and in the browser. All results are indicative. */

const positive = (n: number): number => (Number.isFinite(n) && n > 0 ? n : 0)
const monthlyRate = (annualPercent: number): number => positive(annualPercent) / 1200

/** Equal monthly instalment. `annualRate` is in percent, for example 13. */
export function emi(principal: number, annualRate: number, months: number): number {
  const p = positive(principal)
  const n = Math.floor(positive(months))
  if (!p || !n) return 0
  const r = monthlyRate(annualRate)
  if (!r) return p / n
  return (p * r) / (1 - (1 + r) ** -n)
}

/** Largest loan a monthly instalment can repay: the reverse of `emi`. */
export function principalFromEmi(instalment: number, annualRate: number, months: number): number {
  const e = positive(instalment)
  const n = Math.floor(positive(months))
  if (!e || !n) return 0
  const r = monthlyRate(annualRate)
  if (!r) return e * n
  return (e * (1 - (1 + r) ** -n)) / r
}

export type LoanSummary = { emi: number; totalInterest: number; totalPayment: number }

export function loanSummary(principal: number, annualRate: number, months: number): LoanSummary {
  const instalment = emi(principal, annualRate, months)
  const totalPayment = instalment * Math.floor(positive(months))
  return {
    emi: instalment,
    totalPayment,
    totalInterest: instalment ? Math.max(0, totalPayment - principal) : 0,
  }
}

export type AmortisationRow = {
  month: number
  payment: number
  principal: number
  interest: number
  balance: number
}

export function amortisation(principal: number, annualRate: number, months: number): AmortisationRow[] {
  const payment = emi(principal, annualRate, months)
  const n = Math.floor(positive(months))
  if (!payment) return []
  const r = monthlyRate(annualRate)
  const rows: AmortisationRow[] = []
  let balance = principal
  for (let month = 1; month <= n; month++) {
    const interest = balance * r
    // The last row clears whatever floating point left behind.
    const paid = month === n ? balance : payment - interest
    balance = month === n ? 0 : balance - paid
    rows.push({ month, payment: paid + interest, principal: paid, interest, balance })
  }
  return rows
}

/** Twelve-month totals for a compact table. */
export function amortisationByYear(rows: AmortisationRow[]): (Omit<AmortisationRow, 'month'> & { year: number })[] {
  const years: (Omit<AmortisationRow, 'month'> & { year: number })[] = []
  for (const row of rows) {
    const year = Math.ceil(row.month / 12)
    const current = (years[year - 1] ??= { year, payment: 0, principal: 0, interest: 0, balance: 0 })
    current.payment += row.payment
    current.principal += row.principal
    current.interest += row.interest
    current.balance = row.balance
  }
  return years
}

/** Balance still owed after `paid` instalments. */
export function outstandingAfter(principal: number, annualRate: number, months: number, paid: number): number {
  const n = Math.floor(positive(months))
  const k = Math.min(Math.floor(positive(paid)), n)
  if (k === n) return 0
  return principalFromEmi(emi(principal, annualRate, n), annualRate, n - k)
}

export type EligibilityInput = {
  /** Net monthly income */
  income: number
  existingEmi?: number
  annualRate: number
  months: number
  /** Share of income that may go to all EMIs, in percent */
  foir: number
  /** Product limit */
  maxAmount?: number
  /** For a loan against property */
  propertyValue?: number
  ltv?: number
  /** Shortens the period so the loan ends by `maxAge` */
  age?: number
  maxAge?: number
}

export type EligibilityResult = {
  amount: number
  emi: number
  maxEmi: number
  months: number
  limitedBy: 'income' | 'product' | 'property' | 'none'
}

export function eligibility(input: EligibilityInput): EligibilityResult {
  let months = Math.floor(positive(input.months))
  if (input.age && input.maxAge) months = Math.min(months, Math.max(0, Math.floor((input.maxAge - input.age) * 12)))
  const maxEmi = Math.max(
    0,
    positive(input.income) * (Math.min(positive(input.foir), 100) / 100) - positive(input.existingEmi ?? 0),
  )
  const byIncome = principalFromEmi(maxEmi, input.annualRate, months)
  let amount = byIncome
  let limitedBy: EligibilityResult['limitedBy'] = byIncome > 0 ? 'income' : 'none'
  if (input.maxAmount != null && input.maxAmount < amount) {
    amount = positive(input.maxAmount)
    limitedBy = 'product'
  }
  if (input.propertyValue != null && input.ltv != null) {
    const byProperty = positive(input.propertyValue) * (positive(input.ltv) / 100)
    if (byProperty < amount) {
      amount = byProperty
      limitedBy = 'property'
    }
  }
  return { amount, emi: emi(amount, input.annualRate, months), maxEmi, months, limitedBy }
}

export type BalanceTransferInput = {
  /** Original loan */
  amount: number
  currentRate: number
  months: number
  emisPaid: number
  newRate: number
  /** Defaults to the months left */
  newMonths?: number
  processingFeePercent?: number
  foreclosurePercent?: number
  otherCosts?: number
  /** GST on fees */
  gstPercent?: number
}

export type BalanceTransferResult = {
  outstanding: number
  monthsLeft: number
  newMonths: number
  currentEmi: number
  newEmi: number
  monthlySaving: number
  cost: number
  /** After all costs; negative means the move costs more */
  netSaving: number
  /** Null when the EMI does not fall */
  breakEvenMonths: number | null
  longerTenure: boolean
  worthIt: boolean
}

export function balanceTransfer(input: BalanceTransferInput): BalanceTransferResult {
  const months = Math.floor(positive(input.months))
  const paid = Math.min(Math.floor(positive(input.emisPaid)), months)
  const monthsLeft = months - paid
  const outstanding = outstandingAfter(input.amount, input.currentRate, months, paid)
  const newMonths = input.newMonths == null ? monthsLeft : Math.floor(positive(input.newMonths))
  const currentEmi = monthsLeft ? emi(input.amount, input.currentRate, months) : 0
  const newEmi = emi(outstanding, input.newRate, newMonths)
  const fees =
    outstanding * ((positive(input.foreclosurePercent ?? 0) + positive(input.processingFeePercent ?? 0)) / 100)
  const cost = outstanding ? fees * (1 + positive(input.gstPercent ?? 18) / 100) + positive(input.otherCosts ?? 0) : 0
  const monthlySaving = currentEmi - newEmi
  const netSaving = currentEmi * monthsLeft - newEmi * newMonths - cost
  return {
    outstanding,
    monthsLeft,
    newMonths,
    currentEmi,
    newEmi,
    monthlySaving,
    cost,
    netSaving,
    breakEvenMonths: monthlySaving > 0 ? cost / monthlySaving : null,
    longerTenure: newMonths > monthsLeft,
    worthIt: netSaving > 0,
  }
}
