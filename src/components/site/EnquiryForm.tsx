'use client'

import { useActionState, useEffect, useId, useRef, useState, useTransition, type FormEvent } from 'react'
import { Button, LinkButton } from '@/components/ui/Button'
import { controlProps, Field, FieldError, FieldHelp, Input, Star, StarNote, Textarea } from '@/components/ui/Field'
import { ChatIcon } from '@/components/ui/icons'
import { Select } from '@/components/ui/Select'
import type { PublicEnquiryForm } from '@/lib/data'
import { cn } from '@/lib/cn'
import { formatLakhCrore, parseAmount } from '@/lib/format'
import { submitEnquiry } from '@/lib/leads/actions'
import { readCampaign } from '@/lib/leads/campaign'
import { prefillValues, type EnquiryPrefill } from '@/lib/leads/prefill'
import { checkField, FORM_FIELDS, type EnquiryField, type FieldErrors } from '@/lib/leads/schema'
import { INITIAL_ENQUIRY_STATE, type EnquiryState } from '@/lib/leads/state'
import { trackEnquiry } from '@/lib/track'

const AUTOCOMPLETE: Partial<Record<EnquiryField['mapsTo'], string>> = {
  name: 'name', phone: 'tel-national', email: 'email', city: 'address-level2',
}
const { consent, marketingConsent, honeypot, startedAt, pageUrl, years } = FORM_FIELDS

/**
 * The enquiry form as the owner set it up in the panel. One step at a time; without JavaScript it is one plain form.
 * The thank-you message lives in this component's state, so new content on the page does not remove it.
 */
export function EnquiryForm({
  form,
  prefill = {},
  submitLabel,
}: {
  form: PublicEnquiryForm
  prefill?: EnquiryPrefill
  submitLabel?: string
}) {
  const uid = useId()
  const idOf = (key: string) => `${uid}-${key}`
  /** The browser's own post, used without JavaScript. Its answer is there on the first render. */
  const [posted, action] = useActionState(submitEnquiry, INITIAL_ENQUIRY_STATE)
  const [state, setState] = useState<EnquiryState>(posted)
  const [pending, startTransition] = useTransition()
  const steps = form.steps.filter((s) => s.fields.length)
  const last = steps.length - 1

  const [step, setStep] = useState(0)
  const [errors, setErrors] = useState<FieldErrors>(state.status === 'error' ? state.fieldErrors : {})
  const [seen, setSeen] = useState(state)
  const formRef = useRef<HTMLFormElement>(null)
  const doneRef = useRef<HTMLDivElement>(null)
  const openedAt = useRef(0)
  /** Where the keyboard should go after the next render. */
  const focusOn = useRef<string | null>(null)

  if (state !== seen) {
    setSeen(state)
    if (state.status === 'error') {
      setErrors(state.fieldErrors)
      const wrong = steps.findIndex((s) => s.fields.some((f) => state.fieldErrors[f.key]))
      if (wrong >= 0) setStep(wrong)
    }
  }

  useEffect(() => {
    openedAt.current = Date.now()
  }, [])
  useEffect(() => {
    if (state.status === 'success') {
      doneRef.current?.focus()
      doneRef.current?.scrollIntoView({ block: 'nearest' })
      trackEnquiry()
    }
    if (state.status === 'error')
      focusOn.current = Object.keys(state.fieldErrors).length ? 'first-error' : idOf('message')
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only when an answer arrives
  }, [state])
  useEffect(() => {
    const target = focusOn.current
    if (!target) return
    focusOn.current = null
    const el =
      target === 'first-error'
        ? formRef.current?.querySelector<HTMLElement>('.enquiry-part:not([hidden]) :is([aria-invalid], [data-invalid])')
        : document.getElementById(target)
    el?.focus()
  })

  if (state.status === 'success')
    return (
      <div ref={doneRef} tabIndex={-1} role="status" className="py-2 outline-none">
        <h3 className="display text-[1.75rem] leading-tight">{state.title}</h3>
        {state.message && <p className="mt-3 max-w-[56ch] whitespace-pre-line">{state.message}</p>}
        {state.whatsappUrl && (
          <LinkButton href={state.whatsappUrl} variant="whatsapp" className="mt-6 max-sm:w-full">
            <ChatIcon /> Continue on WhatsApp
          </LinkButton>
        )}
      </div>
    )

  const typed = state.status === 'error' ? state.values : prefillValues(steps, prefill)

  const checkStep = (index: number, data: FormData): boolean => {
    const found: FieldErrors = {}
    for (const f of steps[index].fields) {
      const { error } = checkField(f, String(data.get(f.key) ?? ''))
      if (error) found[f.key] = error
    }
    if (index === last && data.get(consent) !== 'on') found[consent] = 'Please tick this box so we may contact you.'
    setErrors(found)
    const ok = !Object.keys(found).length
    if (!ok) focusOn.current = 'first-error'
    return ok
  }

  const goTo = (index: number) => {
    setErrors({})
    setStep(index)
    focusOn.current = idOf(`step${index}`)
  }

  /** Enter and the buttons both come here. With JavaScript off, the browser posts the form to the same action. */
  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (pending) return
    const data = new FormData(e.currentTarget)
    if (!checkStep(step, data)) return
    if (step < last) return goTo(step + 1)
    data.set(startedAt, String(openedAt.current))
    data.set(pageUrl, window.location.pathname)
    for (const [key, value] of Object.entries(readCampaign())) data.set(`utm_${key}`, value)
    startTransition(async () => {
      const answer = await submitEnquiry(state, data).catch(
        // The connection dropped. Without this the whole page would be replaced and every answer lost.
        (): EnquiryState => ({
          status: 'error',
          message: 'Your enquiry could not be sent. Check your internet connection and press the button again.',
          fieldErrors: {},
          values: Object.fromEntries([...data].map(([key, value]) => [key, String(value)])),
          whatsappUrl: null,
        }),
      )
      startTransition(() => setState(answer))
    })
  }

  /** An error goes away as soon as the answer is changed. */
  const onChange = (e: FormEvent<HTMLFormElement>) => {
    const { name } = e.target as HTMLInputElement
    if (name && errors[name]) setErrors(({ [name]: _gone, ...rest }) => rest)
  }

  const tick = (name: string, text: string, required: boolean) => (
    <div>
      <label className="flex cursor-pointer gap-3 text-small">
        <input
          type="checkbox"
          name={name}
          {...controlProps(idOf(name), { error: errors[name], required })}
          className="mt-0.5 size-6 shrink-0 accent-ink"
        />
        <span>{text}{required && <Star />}</span>
      </label>
      <FieldError id={idOf(name)}>{errors[name]}</FieldError>
    </div>
  )

  return (
    <form
      ref={(el) => {
        formRef.current = el
        // Our own messages replace the browser's bubbles, but only once this script runs.
        if (el) el.noValidate = true
      }}
      action={action}
      onSubmit={onSubmit}
      onChange={onChange}
      aria-label="Loan enquiry"
    >
      {state.status === 'error' && (
        <div
          id={idOf('message')}
          tabIndex={-1}
          role="alert"
          className="mb-6 border-l-4 border-error bg-paper px-4 py-3 ring-1 ring-inset ring-rule"
        >
          <p className="font-semibold text-error">{state.message}</p>
          {state.whatsappUrl && !Object.keys(state.fieldErrors).length && (
            <a href={state.whatsappUrl} target="_blank" rel="noopener noreferrer" className="link tap">
              Message us on WhatsApp
            </a>
          )}
        </div>
      )}

      {steps.map((s, i) => (
        <fieldset key={i} hidden={i !== step} className="enquiry-part">
          <legend className="mb-5 w-full">
            {last > 0 && (
              <span className="needs-js mb-3 flex gap-1.5" aria-hidden="true">
                {steps.map((_, n) => (
                  <span key={n} className={`h-1 flex-1 ${n <= i ? 'bg-ink' : 'bg-rule'}`} />
                ))}
              </span>
            )}
            <span id={idOf(`step${i}`)} tabIndex={-1} className="block outline-none">
              {last > 0 && (
                <span className="block text-small text-muted">
                  Step {i + 1} of {steps.length}
                </span>
              )}
              {s.title && <span className="display block text-title text-deep">{s.title}</span>}
            </span>
          </legend>
          {s.description && <p className="-mt-2 mb-5 text-muted">{s.description}</p>}
          <StarNote className="mb-4" />
          <div className="grid gap-5 sm:grid-cols-2">
            {s.fields.map((f) => (
              <Question
                key={f.key}
                field={f}
                id={idOf(f.key)}
                initial={typed[f.key] ?? ''}
                error={errors[f.key]}
                className={f.width === 'half' ? '' : 'sm:col-span-2'}
              />
            ))}
          </div>
        </fieldset>
      ))}

      <div hidden={step !== last} className="enquiry-part mt-6 space-y-4">
        {tick(consent, form.consentText, true)}
        {form.marketingConsentText && tick(marketingConsent, form.marketingConsentText, false)}
        <p className="flex flex-wrap items-center gap-x-5 text-small">
          Read first:
          <a href="/privacy-policy" target="_blank" className="link tap">
            Privacy policy
          </a>
          <a href="/terms-of-use" target="_blank" className="link tap">
            Terms of use
          </a>
        </p>
      </div>

      {/* Filled in only by robots. */}
      <div aria-hidden="true" className="absolute left-[-9999px] h-px w-px overflow-hidden">
        <label>
          Leave this empty
          <input name={honeypot} tabIndex={-1} autoComplete="off" />
        </label>
      </div>
      {prefill.years && <input type="hidden" name={years} value={prefill.years} />}
      {Object.entries(prefill.utm ?? {}).map(([key, value]) => (
        <input key={key} type="hidden" name={`utm_${key}`} value={value} />
      ))}

      <div className="mt-7 flex flex-wrap gap-3">
        {/* Always in the page, so that Enter in a box submits on every step. */}
        <span className="enquiry-part order-2 max-sm:w-full" hidden={step !== last}>
          <Button type="submit" aria-disabled={pending} className="w-full">
            {pending ? 'Sending your enquiry' : submitLabel || form.submitLabel}
          </Button>
        </span>
        {step < last && (
          <Button className="needs-js order-2 max-sm:w-full" onClick={() => formRef.current?.requestSubmit()}>
            Continue
          </Button>
        )}
        {step > 0 && (
          <Button variant="secondary" className="needs-js order-1 max-sm:order-3 max-sm:w-full" onClick={() => goTo(step - 1)}>
            Back
          </Button>
        )}
      </div>
    </form>
  )
}

function Question({
  field: f, id, initial, error, className,
}: {
  field: EnquiryField
  id: string
  initial: string
  error?: string
  className?: string
}) {
  const [typed, setTyped] = useState(initial)

  if (f.type === 'radio') {
    // Side by side only when every choice fits on one line.
    const short = f.options.every((o) => o.label.length <= 16)
    const { 'aria-describedby': describedBy } = controlProps(id, { help: f.help, error })
    return (
      <fieldset className={className} aria-describedby={describedBy}>
        <legend className="mb-1.5 font-semibold text-deep">{f.label}{f.required && <Star />}</legend>
        <div className={cn('grid gap-2', short && 'sm:grid-cols-[repeat(auto-fit,minmax(9rem,1fr))]')}>
          {f.options.map((o) => (
            <label
              key={o.value}
              className="flex min-h-13 cursor-pointer items-center gap-3 rounded-field border border-line bg-paper px-3.5 py-2 leading-snug has-checked:border-ink has-checked:bg-wash has-checked:ring-1 has-checked:ring-ink"
            >
              <input
                type="radio"
                name={f.key}
                value={o.value}
                defaultChecked={initial === o.value}
                required={f.required}
                data-invalid={error ? true : undefined}
                className="size-5 shrink-0 accent-ink"
              />
              <span className="text-balance">{o.label}</span>
            </label>
          ))}
        </div>
        <FieldError id={id}>{error}</FieldError>
        <FieldHelp id={id}>{f.help}</FieldHelp>
      </fieldset>
    )
  }

  const amount = f.type === 'amount' && /\d{4}|[a-z]/i.test(typed) ? parseAmount(typed) : null
  const readBack = amount && amount >= 1000 ? formatLakhCrore(amount) : ''
  const help = readBack || f.help ? (
    <>
      {readBack && <span className="block font-semibold text-deep">{readBack}</span>}
      {f.help}
    </>
  ) : undefined

  return (
    <Field id={id} label={f.label} help={help} error={error} required={f.required} className={className}>
      {(control) => {
        const common = { ...control, name: f.key, defaultValue: initial, placeholder: f.placeholder }
        if (f.type === 'select')
          return (
            <Select {...control} name={f.key} defaultValue={initial} options={f.options} placeholder={f.placeholder || 'Choose one'} />
          )
        if (f.type === 'textarea') return <Textarea {...common} />
        return (
          <Input
            {...common}
            type={f.type === 'phone' ? 'tel' : f.type === 'email' ? 'email' : 'text'}
            inputMode={f.type === 'phone' || f.type === 'amount' ? 'numeric' : f.type === 'number' ? 'decimal' : undefined}
            autoComplete={AUTOCOMPLETE[f.mapsTo] ?? (f.type === 'amount' ? 'off' : undefined)}
            onChange={f.type === 'amount' ? (e) => setTyped(e.target.value) : undefined}
          />
        )
      }}
    </Field>
  )
}
