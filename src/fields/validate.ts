import type { DateFieldValidation, NumberFieldSingleValidation, TextFieldSingleValidation } from 'payload'
import { date, number, text } from 'payload/shared'

type Row = Record<string, unknown>

/** Number that must not be lower than another field in the same group. */
export const notBelow =
  (minField: string, message: string): NumberFieldSingleValidation =>
  (value, options) => {
    const min = (options.siblingData as Row)[minField]
    if (typeof value === 'number' && typeof min === 'number' && value < min) return message
    return number(value, options as never) as string | true
  }

/** Date that must be later than another field in the same group. */
export const after =
  (startField: string, message: string): DateFieldValidation =>
  (value, options) => {
    const start = (options.siblingData as Row)[startField]
    if (value && start && new Date(value).getTime() <= new Date(start as string).getTime()) return message
    return date(value, options)
  }

/** Links typed by the owner: a page on this site, a web address, a phone or an email. Blocks javascript: links. */
export const isSafeLink = (value: string): boolean =>
  /^(\/(?![\/\\])|#|https?:\/\/|tel:|mailto:)\S*$/i.test(value)

export const link: TextFieldSingleValidation = (value, options) => {
  if (value && !isSafeLink(value))
    return 'Start with / for a page on this site (for example /loans) or https:// for another site.'
  return text(value as string, options)
}

export const webAddress: TextFieldSingleValidation = (value, options) => {
  if (value && !/^https?:\/\/\S+$/i.test(value)) return 'Paste the full link, starting with https://'
  return text(value as string, options)
}

export const phoneNumber: TextFieldSingleValidation = (value, options) => {
  if (value && value.replace(/\D/g, '').length < 8) return 'Enter the full number, for example +91 98765 43210.'
  return text(value as string, options)
}
