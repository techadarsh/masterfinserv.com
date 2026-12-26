/** Plain HTML for the lender page. Every value goes through `html`, which escapes it. */
class Safe {
  constructor(readonly text: string) {}
}
type Value = string | number | null | undefined | false | Safe | Value[]

const ESCAPE: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }
const show = (v: Value): string => {
  if (v === null || v === undefined || v === false) return ''
  if (v instanceof Safe) return v.text
  if (Array.isArray(v)) return v.map(show).join('')
  return String(v).replace(/[&<>"']/g, (c) => ESCAPE[c]!)
}
export const html = (parts: TemplateStringsArray, ...values: Value[]): Safe =>
  new Safe(parts.reduce((out, part, i) => out + part + (i < values.length ? show(values[i]) : ''), ''))
/** Only for text written in this repository. */
export const trusted = (text: string): Safe => new Safe(text)
export type Html = Safe
