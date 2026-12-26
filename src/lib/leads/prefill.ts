import { formatINR, parseAmount } from '@/lib/format'
import { UTM_KEYS, type EnquiryStep, type Utm } from './schema'

/** What a link or the home page sentence can hand to the enquiry form. */
export type EnquiryPrefill = { loan?: string; amount?: number; years?: number; city?: string; utm?: Utm }

type Query = Record<string, string | string[] | undefined>

/** Reads /apply?loan=business-loan&amount=10&unit=lakh&years=4&city=Indore. Anything odd is ignored. */
export function readPrefill(query: Query): EnquiryPrefill {
  const get = (key: string) => {
    const value = query[key]
    return ((Array.isArray(value) ? value[0] : value) ?? '').trim().slice(0, 150)
  }
  const unit = ['thousand', 'lakh', 'crore'].includes(get('unit')) ? get('unit') : ''
  const amount = parseAmount(`${get('amount')}${unit}`) ?? parseAmount(get('amount'))
  const years = Number(get('years'))
  const utm: Utm = {}
  for (const key of UTM_KEYS) if (get(`utm_${key}`)) utm[key] = get(`utm_${key}`)
  return {
    loan: get('loan') || undefined,
    amount: amount && amount <= 1e11 ? amount : undefined,
    years: Number.isInteger(years) && years >= 1 && years <= 40 ? years : undefined,
    city: get('city') || undefined,
    utm: Object.keys(utm).length ? utm : undefined,
  }
}

/** Prefill as values for the owner's questions, by what each question is saved to. */
export function prefillValues(steps: EnquiryStep[], prefill: EnquiryPrefill): Record<string, string> {
  const values: Record<string, string> = {}
  for (const f of steps.flatMap((s) => s.fields)) {
    if (f.mapsTo === 'loanProduct' && f.options.some((o) => o.value === prefill.loan)) values[f.key] = prefill.loan!
    if (f.mapsTo === 'amount' && prefill.amount)
      values[f.key] = f.type === 'amount' ? formatINR(prefill.amount).replace('₹', '') : String(prefill.amount)
    if (f.mapsTo === 'city' && prefill.city) values[f.key] = prefill.city
  }
  return values
}
