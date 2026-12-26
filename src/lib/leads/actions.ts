'use server'

import config from '@payload-config'
import { headers } from 'next/headers'
import { after } from 'next/server'
import { getPayload } from 'payload'
import { getEnquiryForm, getSettings } from '@/lib/data'
import { whatsappUrl } from '@/lib/phone'
import { safeError } from '@/lib/safe-error'
import {
  cleanPagePath,
  filledTooFast,
  saveEnquiry,
  sendEnquiryEmails,
  toLeadData,
  withinRateLimit,
} from './enquiry'
import { clientIp, hashIp } from './ip'
import { enquiryMessage } from './message'
import { checkAnswers, FORM_FIELDS, UTM_KEYS, withoutControls, type Utm } from './schema'
import type { EnquiryState } from './state'

/** For `useActionState`. Never throws: every outcome is a state the form can show. */
export async function submitEnquiry(_previous: EnquiryState, formData: FormData): Promise<EnquiryState> {
  const read = (key: string): string => {
    const value = formData.get(key)
    return typeof value === 'string' ? value.slice(0, 2000) : ''
  }
  let whatsapp = ''
  let typed: Record<string, string> = {}
  const fail = (message: string, fieldErrors: Record<string, string> = {}): EnquiryState => ({
    status: 'error',
    message,
    fieldErrors,
    values: typed,
    whatsappUrl: whatsapp ? whatsappUrl(whatsapp) : null,
  })

  try {
    const [form, settings] = await Promise.all([getEnquiryForm(), getSettings()])
    whatsapp = settings.contact?.whatsapp || settings.contact?.phone || ''
    const fields = form.steps.flatMap((s) => s.fields)
    typed = Object.fromEntries(fields.map((f) => [f.key, read(f.key)]))

    const done = (message: string): EnquiryState => ({
      status: 'success',
      title: form.successTitle,
      message: form.successMessage,
      whatsappUrl: whatsapp ? whatsappUrl(whatsapp, message) : null,
    })

    // Robots fill the hidden box. Tell them it worked so they do not try something else.
    if (read(FORM_FIELDS.honeypot)) return done(enquiryMessage({}))
    if (filledTooFast(read(FORM_FIELDS.startedAt), Date.now()))
      return fail('That was very quick. Please check your details and send again.')

    const { values, errors } = checkAnswers(form.steps, read)
    if (read(FORM_FIELDS.consent) !== 'on') errors[FORM_FIELDS.consent] = 'Please tick this box so we may contact you.'
    if (Object.keys(errors).length) return fail('Please check the marked answers.', errors)

    const payload = await getPayload({ config })
    const requestHeaders = await headers()
    const ip = clientIp(requestHeaders)
    const ipHash = ip ? hashIp(ip, payload.secret) : null
    if (!(await withinRateLimit(payload, ipHash)))
      return fail('We have several enquiries from this connection. Please wait ten minutes, or message us on WhatsApp.')

    const loanField = fields.find((f) => f.mapsTo === 'loanProduct')
    const loanSlug = loanField && values[loanField.key]
    const loan = loanSlug
      ? (
          await payload.find({
            collection: 'loan-products',
            where: { and: [{ slug: { equals: loanSlug } }, { _status: { equals: 'published' } }] },
            limit: 1,
            depth: 0,
            select: { name: true },
            overrideAccess: true,
          })
        ).docs[0]
      : undefined
    const data = toLeadData(form.steps, values, loan ? { [String(loanSlug)]: loan.id } : {})
    const years = Number(read(FORM_FIELDS.years))
    if (Number.isInteger(years) && years >= 1 && years <= 40)
      data.answers = { ...data.answers, 'Wants to repay in': `${years} ${years === 1 ? 'year' : 'years'}` }

    const utm: Utm = {}
    for (const key of UTM_KEYS) {
      const value = withoutControls(read(`utm_${key}`)).trim().slice(0, 150)
      if (value) utm[key] = value
    }
    const loanName = loan?.name ?? null
    const { lead, repeat } = await saveEnquiry(
      payload,
      data,
      {
        pageUrl: cleanPagePath(read(FORM_FIELDS.pageUrl)),
        utm,
        ip,
        ipHash,
        consentText: form.consentText,
        marketing: !!form.marketingConsentText && read(FORM_FIELDS.marketingConsent) === 'on',
        marketingText: form.marketingConsentText,
      },
      loanName,
    )
    after(() => sendEnquiryEmails(payload, data, { leadId: lead.id, repeat, loanName }))

    return done(enquiryMessage({ name: data.name, loan: loanName ?? undefined, amount: data.amount, city: data.city }))
  } catch (error) {
    console.error('Enquiry could not be saved', safeError(error))
    return fail('We could not save your enquiry just now. Please try again, or call or message us.')
  }
}
