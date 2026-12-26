import { parseAmount, SMALLEST_LOAN, TOO_SMALL } from '@/lib/format'
import { normaliseMobile } from '@/lib/phone'

/**
 * The details a customer fills in, one group per screen. Used by the page, the server, the PDF and the panel.
 * Runs in the browser too: nothing from Node here.
 */
export type DetailKind = 'text' | 'mobile' | 'email' | 'choice' | 'select' | 'address' | 'pin' | 'year' | 'number' | 'amount' | 'tick'
export type DetailField = {
  key: string
  label: string
  /** One question over two boxes. */
  question?: string
  kind: DetailKind
  help?: string
  optional?: boolean
  options?: string[]
  /** Not asked while this box is ticked. */
  unless?: string
  /** Shares a row with the next one. */
  half?: boolean
  min?: number
  max?: number
  autoComplete?: string
}
export type DetailGroup = { key: string; title: string; intro?: string; fields: DetailField[] }
export type Values = Record<string, string>
export type Details = Record<string, Values>

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

const work = (key: string, question: string): DetailField[] => [
  { key: `${key}Years`, question, label: 'Years', kind: 'number', min: 0, max: 60, half: true },
  { key: `${key}Months`, question, label: 'Months', kind: 'number', min: 0, max: 11, half: true, optional: true, help: 'Optional' },
]

export const DETAIL_GROUPS: DetailGroup[] = [
  {
    key: 'about',
    title: 'About you',
    fields: [
      { key: 'fullName', label: 'Your full name', kind: 'text', help: 'Write it as it is on your PAN card.', autoComplete: 'name' },
      { key: 'fatherName', label: "Father's name", kind: 'text' },
      { key: 'motherName', label: "Mother's name", kind: 'text' },
      { key: 'maritalStatus', label: 'Are you married?', kind: 'choice', options: ['Single', 'Married', 'Divorced', 'Widowed'] },
      {
        key: 'qualification', label: 'Your highest education', kind: 'select',
        options: ['Below 10th', '10th pass', '12th pass', 'Diploma or ITI', 'Graduate', 'Post graduate', 'Doctor, CA, engineer or other professional', 'Other'],
      },
    ],
  },
  {
    key: 'contact',
    title: 'Mobile and email',
    fields: [
      { key: 'mobile', label: 'Your mobile number', kind: 'mobile', autoComplete: 'tel-national' },
      { key: 'aadhaarSame', label: 'This number is also linked to my Aadhaar', kind: 'tick' },
      { key: 'aadhaarMobile', label: 'Mobile number linked to your Aadhaar', kind: 'mobile', unless: 'aadhaarSame', help: 'Write the mobile number only. Never write your Aadhaar number here.' },
      { key: 'personalEmail', label: 'Your personal email', kind: 'email', help: 'For example ravi.kumar@gmail.com', autoComplete: 'email' },
      { key: 'officialEmail', label: 'Your office email (optional)', kind: 'email', optional: true, help: 'Leave this empty if you do not have one.' },
    ],
  },
  {
    key: 'home',
    title: 'Where you live',
    fields: [
      { key: 'residence', label: 'Your present home is', kind: 'choice', options: ['Rented', 'Owned'], help: 'Choose Owned if it belongs to you or your family.' },
      { key: 'currentAddress', label: 'Your present address', kind: 'address', help: 'House number, street, area, city and state.', autoComplete: 'street-address' },
      { key: 'currentPin', label: 'PIN code', kind: 'pin', autoComplete: 'postal-code' },
      { key: 'sinceMonth', question: 'Since when have you lived here?', label: 'Month', kind: 'select', options: MONTHS, half: true },
      { key: 'sinceYear', question: 'Since when have you lived here?', label: 'Year', kind: 'year', half: true },
      { key: 'cityYears', label: 'How many years have you lived in this city?', kind: 'number', min: 0, max: 100, help: 'Write 0 if it is less than one year.' },
      { key: 'permanentSame', label: 'My permanent address is the same', kind: 'tick' },
      { key: 'permanentAddress', label: 'Your permanent address', kind: 'address', unless: 'permanentSame', help: 'House number, street, area, city, state and PIN code.' },
    ],
  },
  {
    key: 'work',
    title: 'Your work',
    fields: [
      ...work('currentWork', 'How long have you been in your present job or business?'),
      ...work('totalWork', 'How long have you worked in your life until now, all jobs together?'),
      { key: 'officeAddress', label: 'Address of your office, shop or business', kind: 'address', help: 'Name of the company or shop, street, area, city and state.' },
      { key: 'officePin', label: 'PIN code of that place', kind: 'pin' },
    ],
  },
  {
    key: 'loan',
    title: 'The loan you need',
    fields: [
      { key: 'amount', label: 'How much money do you need?', kind: 'amount', help: 'At least ₹1 lakh. You can write 5 lakh, 1.2 crore or 500000.' },
      { key: 'tenureYears', label: 'In how many years do you want to repay it?', kind: 'number', min: 1, max: 30 },
    ],
  },
]

export const groupOf = (key: string): DetailGroup | undefined => DETAIL_GROUPS.find((g) => g.key === key)

/**
 * Letters that the PDF for the bank can print: Latin, Hindi (Devanagari) and common signs. Better to say so at the
 * box than to hand the bank a name with empty squares.
 */
const PRINTABLE = /^[\n\u0020-\u007e\u00a0-\u017f\u0900-\u097f\u200c\u200d\u2013\u2014\u2018\u2019\u201c\u201d\u20b9]*$/

/** Verhoeff check digit: tells a real Aadhaar number from any other twelve digits. */
const D = ['0123456789', '1234067895', '2340178956', '3401289567', '4012395678', '5987604321', '6598710432', '7659821043', '8765932104', '9876543210']
const P = ['0123456789', '1576283094', '5803796142', '8916043527', '9453126870', '4286573901', '2793806415', '7046913258']
export const isAadhaarNumber = (digits: string): boolean =>
  /^[2-9]\d{11}$/.test(digits) &&
  [...digits].reverse().reduce((c, n, i) => Number(D[c]![Number(P[i % 8]![Number(n)])]), 0) === 0

const holdsAadhaar = (text: string): boolean =>
  (text.match(/(?<!\d)\d{4}[\s-]?\d{4}[\s-]?\d{4}(?!\d)/g) ?? []).some((m) => isAadhaarNumber(m.replace(/\D/g, '')))

export const checkDetail = (f: DetailField, raw: string, now = new Date()): { value: string; error?: string } => {
  const value = raw.replace(/\r\n?/g, '\n').replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, ' ').replace(/ {2,}/g, ' ').trim()
  const bad = (error: string) => ({ value, error })
  if (f.kind === 'tick') return { value: raw === 'yes' ? 'yes' : '' }
  if (!value) return f.optional ? { value } : bad(f.kind === 'choice' || f.kind === 'select' ? 'Please choose one.' : 'Please fill this in.')
  switch (f.kind) {
    case 'mobile': {
      const mobile = normaliseMobile(value)
      return mobile ? { value: mobile } : bad('Write a 10-digit mobile number, for example 98765 43210.')
    }
    case 'email':
      return value.length <= 150 && /^[^\s@<>"]+@[^\s@<>"]+\.[A-Za-z]{2,}$/.test(value) ? { value } : bad('This email does not look right. Example: ravi.kumar@gmail.com')
    case 'choice':
    case 'select':
      return f.options!.includes(value) ? { value } : bad('Please choose one.')
    case 'pin':
      return /^[1-9]\d{5}$/.test(value.replace(/\s/g, '')) ? { value: value.replace(/\s/g, '') } : bad('A PIN code has 6 digits, for example 452001.')
    case 'year': {
      const year = Number(value)
      return /^\d{4}$/.test(value) && year >= 1920 && year <= now.getFullYear() ? { value } : bad(year > now.getFullYear() ? 'This year is still to come. Example: 2019.' : 'Write the year with 4 digits, for example 2019.')
    }
    case 'number': {
      const n = Number(value)
      return /^\d{1,3}$/.test(value) && n >= f.min! && n <= f.max! ? { value: String(n) } : bad(`Write a whole number from ${f.min} to ${f.max}.`)
    }
    case 'amount': {
      const amount = parseAmount(value)
      return amount && amount >= SMALLEST_LOAN && amount <= 1e10 ? { value: String(amount) } : bad(amount && amount < SMALLEST_LOAN ? TOO_SMALL : 'Write the amount, for example 5 lakh or 500000.')
    }
    default: {
      const max = f.kind === 'address' ? 400 : 120
      if (value.length > max) return bad(`Please make this shorter (at most ${max} letters).`)
      if (!PRINTABLE.test(value)) return bad('Please write this in English or Hindi letters.')
      if (holdsAadhaar(value)) return bad('This looks like an Aadhaar number. Please take it out. We never ask you to type it.')
      if (f.kind === 'address' && value.length < 10) return bad('Please write the full address.')
      if (f.kind === 'text' && !/\p{L}/u.test(value)) return bad('Please write the name in letters.')
      return { value: f.kind === 'text' ? value.replace(/\n/g, ' ') : value }
    }
  }
}

/** Fields to show for these answers. */
export const asked = (group: DetailGroup, values: Values): DetailField[] =>
  group.fields.filter((f) => !f.unless || values[f.unless] !== 'yes')

export function checkGroup(group: DetailGroup, raw: Record<string, unknown>, now = new Date()): { values: Values; errors: Values } {
  const values: Values = {}
  const errors: Values = {}
  const text = (key: string) => (typeof raw[key] === 'string' ? (raw[key] as string).slice(0, 2000) : '')
  const ticks = Object.fromEntries(group.fields.filter((f) => f.kind === 'tick').map((f) => [f.key, text(f.key)]))
  for (const f of asked(group, ticks)) {
    const { value, error } = checkDetail(f, text(f.key), now)
    if (error) errors[f.key] = error
    else if (value) values[f.key] = value
  }
  const months = (k: string) => Number(values[`${k}Years`] ?? 0) * 12 + Number(values[`${k}Months`] ?? 0)
  if (group.key === 'work' && !Object.keys(errors).length && months('totalWork') < months('currentWork'))
    errors.totalWorkYears = 'This cannot be less than the time in your present job or business.'
  return { values, errors }
}
