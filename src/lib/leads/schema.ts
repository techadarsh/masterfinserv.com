import { parseAmount, SMALLEST_LOAN, TOO_SMALL } from '@/lib/format'
import { normaliseMobile } from '@/lib/phone'

/** The enquiry form is owned by the admin panel. These rules are shared by the panel, the page and the server. */

export const FIELD_TYPES = ['text', 'phone', 'email', 'number', 'amount', 'select', 'radio', 'textarea'] as const
export type FieldType = (typeof FIELD_TYPES)[number]

export const LEAD_TARGETS = [
  'none', 'name', 'phone', 'email', 'city', 'loanProduct', 'amount', 'employmentType', 'monthlyIncome', 'message',
] as const
export type LeadTarget = (typeof LEAD_TARGETS)[number]

export type EnquiryField = {
  key: string
  label: string
  type: FieldType
  options: { label: string; value: string }[]
  placeholder?: string
  help?: string
  required: boolean
  width: 'full' | 'half'
  mapsTo: LeadTarget
}
export type EnquiryStep = { title?: string; description?: string; fields: EnquiryField[] }

/** Names the form sends besides the owner's fields. */
export const FORM_FIELDS = {
  consent: 'consent',
  marketingConsent: 'marketingConsent',
  honeypot: 'hp_reference',
  startedAt: 'startedAt',
  pageUrl: 'pageUrl',
  /** Years chosen in the home page sentence; the owner's form has no question for it. */
  years: 'wantedYears',
} as const
export const UTM_KEYS = ['source', 'medium', 'campaign', 'term', 'content'] as const
export type Utm = Partial<Record<(typeof UTM_KEYS)[number], string>>

const RESERVED: string[] = [...Object.values(FORM_FIELDS), ...UTM_KEYS.map((k) => `utm_${k}`)]

/** Details a loan facilitator's public form must never collect. */
const SENSITIVE =
  /\b(pan|aa?dh?aa?r|uidai|otp|pin|mpin|upi pin|cvv|cvc|password|passcode|card (?:no|num|number|details)|(?:debit|credit) card (?:no|num|number|details)|(?:bank )?account (?:no|num|number|details)|bank details|ifsc|net ?banking)\b/i
/** "PIN code" is an address, not a secret. */
const POSTAL = /\bpin ?codes?\b/gi

type Loose<T> = { [K in keyof T]?: T[K] | null }
export type LooseStep = {
  title?: string | null
  description?: string | null
  fields?: (Loose<Omit<EnquiryField, 'options'>> & { options?: Loose<{ label: string; value: string }>[] | null })[] | null
}

/** Returns a plain-English problem, or true. */
export function checkEnquirySteps(steps: LooseStep[] | null | undefined): string | true {
  const fields = (steps ?? []).flatMap((s) => s.fields ?? [])
  const keys = new Set<string>()
  const targets = new Set<string>()
  for (const f of fields) {
    const label = f.label || f.key || 'A question'
    if (!f.key || !/^[a-z][a-zA-Z0-9_]{0,39}$/.test(f.key))
      return `"${label}": the internal name must start with a small letter and use only letters, numbers and _.`
    if (RESERVED.includes(f.key)) return `"${label}": the internal name "${f.key}" is used by the website. Pick another.`
    if (keys.has(f.key)) return `Two questions use the internal name "${f.key}". Each needs its own.`
    keys.add(f.key)
    const words = [f.key.replace(/_/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2'), f.label, f.placeholder].join(' | ')
    if (SENSITIVE.test(words.replace(POSTAL, '')))
      return `"${label}": this form must not ask for PAN, Aadhaar, OTP, PIN, card or bank details.`
    if (f.mapsTo && f.mapsTo !== 'none') {
      if (targets.has(f.mapsTo)) return `Two questions are saved to the same lead field ("${f.mapsTo}").`
      targets.add(f.mapsTo)
    }
    if ((f.type === 'select' || f.type === 'radio') && f.mapsTo !== 'loanProduct') {
      const options = f.options ?? []
      if (options.length < 1) return `"${label}": add at least one choice.`
      if (options.some((o) => !o.label)) return `"${label}": every choice needs a label.`
    }
    if (f.mapsTo === 'phone' && f.type !== 'phone') return `"${label}": the phone question must have the type "Phone".`
    if (f.mapsTo === 'loanProduct' && f.type !== 'select' && f.type !== 'radio')
      return `"${label}": the loan type question must be a list or buttons.`
    if ((f.mapsTo === 'amount' || f.mapsTo === 'monthlyIncome') && f.type !== 'amount' && f.type !== 'number')
      return `"${label}": use the type "Rupee amount" or "Number" for this lead field.`
  }
  const has = (target: LeadTarget) => fields.find((f) => f.mapsTo === target)
  if (!has('name')?.required) return 'Keep a required question that is saved to the lead\'s Name.'
  if (!has('phone')?.required) return 'Keep a required Phone question that is saved to the lead\'s Phone.'
  return true
}

const LIMITS: Record<FieldType, number> = {
  text: 150, phone: 25, email: 150, number: 20, amount: 25, select: 100, radio: 100, textarea: 1500,
}
// Same shape as the panel's own email rule, so an address accepted here can always be saved.
const EMAIL =
  /^(?!.*\.\.)[\w!#$%&'*+/=?^`{|}~-](?:[\w!#$%&'*+/=?^`{|}~.-]*[\w!#$%&'*+/=?^`{|}~-])?@[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)*\.[a-z]{2,}$/i
// Control characters have no place in a name or a note, except new lines.
const CONTROL = /[\u0000-\u0009\u000b-\u001f\u007f\u200b-\u200f\u202a-\u202e]/g

export const withoutControls = (text: string): string => text.replace(CONTROL, ' ')

export type Answers = Record<string, string | number>
export type FieldErrors = Record<string, string>

/** One field, one message. Used by the server for the verdict and by the page for early feedback. */
export function checkField(field: EnquiryField, raw: string): { value?: string | number; error?: string } {
  const value = withoutControls(raw.replace(/\r\n?/g, '\n')).trim()
  if (!value) return field.required ? { error: `Please fill in: ${field.label}` } : {}
  if (value.length > LIMITS[field.type]) return { error: 'This is too long.' }
  switch (field.type) {
    case 'phone': {
      const mobile = normaliseMobile(value)
      return mobile ? { value: mobile } : { error: 'Enter a 10-digit Indian mobile number.' }
    }
    case 'email':
      return EMAIL.test(value) ? { value: value.toLowerCase() } : { error: 'Enter a valid email address.' }
    case 'amount': {
      const amount = parseAmount(value)
      return amount !== null && amount <= 1e11 ? { value: amount } : { error: 'Enter an amount in rupees, for example 5,00,000.' }
    }
    case 'number': {
      const n = Number(value.replace(/,/g, ''))
      return Number.isFinite(n) && n >= 0 && n <= 1e11 ? { value: n } : { error: 'Enter a number.' }
    }
    case 'select':
    case 'radio':
      return field.options.some((o) => o.value === value) ? { value } : { error: 'Pick one of the choices.' }
    default:
      if (field.mapsTo === 'name' && !/\p{L}{2}/u.test(value)) return { error: 'Enter your full name.' }
      return { value: field.type === 'text' ? value.replace(/\s+/g, ' ') : value }
  }
}

/** The one product that is not a sum of money lent, so its limit may be below the smallest loan. */
const CREDIT_CARD = 'credit-card'

/** Only keys that exist in the live form survive; anything else in the request is dropped. `only` checks one step. */
export function checkAnswers(
  steps: EnquiryStep[],
  read: (key: string) => string,
  only: EnquiryStep[] = steps,
): { values: Answers; errors: FieldErrors } {
  const values: Answers = {}
  const errors: FieldErrors = {}
  const loan = steps.flatMap((s) => s.fields).find((f) => f.mapsTo === 'loanProduct')
  const isCard = !!loan && read(loan.key) === CREDIT_CARD
  for (const field of only.flatMap((s) => s.fields)) {
    const { value, error } = checkField(field, read(field.key))
    if (error) errors[field.key] = error
    else if (field.mapsTo === 'amount' && value !== undefined && Number(value) < SMALLEST_LOAN && !isCard) errors[field.key] = TOO_SMALL
    else if (value !== undefined) values[field.key] = value
  }
  return { values, errors }
}
