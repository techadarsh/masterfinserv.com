import { formatLakhCrore } from '@/lib/format'

export type EnquirySummary = {
  name?: string
  loan?: string
  amount?: number
  city?: string
}

/** Text for the WhatsApp button after an enquiry. Written in the customer's voice. */
export function enquiryMessage(e: EnquirySummary): string {
  const details = [e.loan, e.amount ? formatLakhCrore(e.amount) : ''].filter(Boolean).join(', ')
  return [
    `Hello${e.name ? `, I am ${e.name}` : ''}. I just sent an enquiry on your website.`,
    details && `Loan: ${details}.`,
    e.city && `City: ${e.city}.`,
    'Please tell me the next step.',
  ]
    .filter(Boolean)
    .join(' ')
}

/** Fills {name}, {loan}, {amount} in a saved reply template. Unknown names are left out. */
export const fillTemplate = (template: string, values: Record<string, string | undefined>): string =>
  template.replace(/\{(\w+)\}/g, (_, key: string) => values[key] ?? '').replace(/[ \t]{2,}/g, ' ').trim()
