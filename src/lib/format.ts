const LAKH = 1e5
const CRORE = 1e7

const trim = (n: number, digits = 2): string =>
  n.toLocaleString('en-IN', { maximumFractionDigits: digits })

/** No loan here starts below this. A credit card limit may. */
export const SMALLEST_LOAN = LAKH
export const TOO_SMALL = 'Loans start at ₹1 lakh.'

/** ₹12,34,567 */
export const formatINR = (amount: number, digits = 0): string =>
  Number.isFinite(amount)
    ? new Intl.NumberFormat('en-IN', {
        style: 'currency',
        currency: 'INR',
        minimumFractionDigits: digits,
        maximumFractionDigits: digits,
      }).format(amount)
    : ''

/** ₹10 lakh, ₹1.5 crore, ₹50,000 */
export const formatLakhCrore = (amount: number): string => {
  if (!Number.isFinite(amount)) return ''
  const abs = Math.abs(amount)
  const sign = amount < 0 ? '-' : ''
  // Compare after rounding so 99,99,999 reads "₹1 crore", not "₹100 lakh".
  if (Math.round(abs / LAKH * 100) / 100 >= 100) return `${sign}₹${trim(abs / CRORE)} crore`
  if (abs >= LAKH) return `${sign}₹${trim(abs / LAKH)} lakh`
  return formatINR(amount)
}

/** 10.5% */
export const formatPercent = (value: number, digits = 2): string =>
  Number.isFinite(value) ? `${trim(value, digits)}%` : ''

/** 10.5% to 24%, or one figure when both ends match or one is missing. */
export const formatRateRange = (min?: number | null, max?: number | null): string => {
  if (min == null && max == null) return ''
  if (min == null) return `up to ${formatPercent(max!)}`
  if (max == null) return `from ${formatPercent(min)}`
  return min === max ? formatPercent(min) : `${formatPercent(min)} to ${formatPercent(max)}`
}

/** Said beside an estimate worked out at the lowest rate of a loan type. Empty at any other rate. */
export const startingRateNote = (rate: number, loan?: { name: string; rateMin?: number | null; rateMax?: number | null } | null): string =>
  loan?.rateMin != null && loan.rateMax != null && rate === loan.rateMin && loan.rateMax > loan.rateMin
    ? `${formatPercent(rate)} is the starting rate. The lender may set a higher one (${inSentence(loan.name)}: ${formatRateRange(loan.rateMin, loan.rateMax)}).`
    : ''

/** "Loan Against Property" reads better in small letters inside a sentence. Short forms like "GST" stay. */
export const inSentence = (name: string): string =>
  name.replace(/\S+/g, (w) => (w.length > 1 && w === w.toUpperCase() ? w : w.toLowerCase()))

/** 4 years, 1 year 6 months, 9 months */
export const formatMonths = (months: number): string => {
  if (!Number.isFinite(months) || months <= 0) return ''
  const whole = Math.round(months)
  const y = Math.floor(whole / 12)
  const m = whole % 12
  return [y && `${y} ${y === 1 ? 'year' : 'years'}`, m && `${m} ${m === 1 ? 'month' : 'months'}`]
    .filter(Boolean)
    .join(' ')
}

/** 26 Dec 2026, always in Indian time so server and browser agree. */
export const formatDate = (value?: string | Date | null): string => {
  if (!value) return ''
  const d = new Date(value)
  return Number.isNaN(d.getTime())
    ? ''
    : new Intl.DateTimeFormat('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        timeZone: 'Asia/Kolkata',
      }).format(d)
}

/** Reads "10,00,000", "₹ 10 lakh", "1.5 cr", "50k". Returns null when it is not an amount. */
export const parseAmount = (input: string | number): number | null => {
  if (typeof input === 'number') return Number.isFinite(input) && input >= 0 ? input : null
  const m = input
    .toLowerCase()
    .replace(/₹|rs\.?|inr|,|\s/g, '')
    .match(/^(\d+(?:\.\d+)?)(k|thousand|l|lac|lacs|lakh|lakhs|cr|crore|crores)?(?:\/-)?$/)
  if (!m) return null
  const unit = m[2] ?? ''
  const by = unit.startsWith('l') ? LAKH : unit.startsWith('c') ? CRORE : unit ? 1000 : 1
  return Math.round(Number(m[1]) * by)
}
