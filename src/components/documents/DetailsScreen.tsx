'use client'
import { Fragment, useEffect, useRef, useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/Button'
import { controlProps, Field, FieldError, FieldHelp, Input, Star, StarNote, Textarea } from '@/components/ui/Field'
import { Select } from '@/components/ui/Select'
import { asked, checkDetail, checkGroup, type DetailField, type DetailGroup, type Values } from '@/lib/documents/form'
import { formatLakhCrore, parseAmount } from '@/lib/format'
import { call, memory } from './api'
import { Buttons, Notice, Title } from './parts'

const NUMERIC = ['mobile', 'pin', 'year', 'number']

export function DetailsScreen({ group, step, of, done, values, onValues, onSaved, onBack, onSkip, onClosed }: {
  group: DetailGroup
  step: number
  of: number
  /** Saved before, perhaps on another day. The answers themselves never come back from the server. */
  done: boolean
  values: Values | undefined
  onValues: (values: Values) => void
  onSaved: () => void
  onBack: () => void
  onSkip: () => void
  onClosed: () => void
}) {
  const form = useRef<HTMLFormElement>(null)
  const [answers, setAnswers] = useState<Values>(values ?? {})
  const [errors, setErrors] = useState<Values>({})
  const [message, setMessage] = useState('')
  const [saving, setSaving] = useState(false)
  const [jump, setJump] = useState(0)

  useEffect(() => {
    if (jump) form.current?.querySelector<HTMLElement>('[aria-invalid], [data-invalid]')?.focus()
  }, [jump])

  const set = (key: string, value: string) => {
    const next = { ...answers, [key]: value }
    setAnswers(next)
    onValues(next)
    memory.write(`draft:${group.key}`, JSON.stringify(next))
    if (errors[key]) setErrors(({ [key]: _gone, ...rest }) => rest)
  }
  /** Says at once when a finished box is wrong, but not while it is still empty. */
  const leave = (f: DetailField) => {
    const value = answers[f.key] ?? ''
    const { error } = value.trim() ? checkDetail(f, value) : {}
    if (error) setErrors((e) => ({ ...e, [f.key]: error }))
  }

  const save = async (e: FormEvent) => {
    e.preventDefault()
    if (saving) return
    const { errors: found } = checkGroup(group, answers)
    setErrors(found)
    setMessage('')
    if (Object.keys(found).length) return setJump((n) => n + 1)
    setSaving(true)
    const answer = await call('details', { group: group.key, values: answers })
    setSaving(false)
    if (answer.ok) {
      memory.write(`draft:${group.key}`, '')
      return onSaved()
    }
    if (answer.status === 401) return onClosed()
    setErrors(answer.fields)
    setMessage(answer.offline ? 'No internet just now. Your answers are still here on your phone. Press the button again when you are online.' : answer.message)
    if (Object.keys(answer.fields).length) setJump((n) => n + 1)
  }

  const fields = asked(group, answers)
  const wrong = Object.keys(errors).length
  return (
    <form ref={form} onSubmit={save} noValidate autoComplete="on">
      <Title step={step} of={of}>{group.title}</Title>
      {done && !values && (
        <Notice className="mb-6">
          You have already saved this page. To protect you we do not show your answers again. Fill it in only if you want to change something.
        </Notice>
      )}
      <StarNote className="mb-5" />
      <div className="grid grid-cols-2 gap-x-4 gap-y-6">
        {fields.map((f, i) => (
          <Fragment key={f.key}>
            {f.question && f.question !== fields[i - 1]?.question && <p aria-hidden="true" className="col-span-2 -mb-4 font-semibold text-deep">{f.question}</p>}
            <div className={f.half ? '' : 'col-span-2'}>
              <Question field={f} value={answers[f.key] ?? ''} error={errors[f.key]} onChange={(v) => set(f.key, v)} onLeave={() => leave(f)} />
            </div>
          </Fragment>
        ))}
      </div>
      <div aria-live="polite">
        {wrong > 0 && jump > 0 && <p className="mt-6 font-semibold text-error">{wrong === 1 ? 'One answer needs a correction.' : `${wrong} answers need a correction.`}</p>}
      </div>
      {message && <Notice tone="error" className="mt-6">{message}</Notice>}
      <Buttons>
        <Button type="submit" aria-disabled={saving}>{saving ? 'Saving' : 'Save and continue'}</Button>
        {done && <Button variant="secondary" onClick={onSkip}>Continue without changes</Button>}
        <Button variant="secondary" onClick={onBack}>Back</Button>
      </Buttons>
    </form>
  )
}

function Question({ field: f, value, error, onChange, onLeave }: {
  field: DetailField
  value: string
  error?: string
  onChange: (value: string) => void
  onLeave: () => void
}) {
  const id = `f-${f.key}`
  if (f.kind === 'tick')
    return (
      <label className="flex min-h-11 cursor-pointer items-center gap-3">
        <input type="checkbox" checked={value === 'yes'} onChange={(e) => onChange(e.target.checked ? 'yes' : '')} className="size-6 shrink-0 accent-ink" />
        <span>{f.label}</span>
      </label>
    )
  if (f.kind === 'choice')
    return (
      <fieldset aria-describedby={controlProps(id, { help: f.help, error })['aria-describedby']}>
        <legend className="mb-1.5 font-semibold text-deep">{f.label}{!f.optional && <Star />}</legend>
        <div className="grid grid-cols-2 gap-2">
          {f.options!.map((o) => (
            <label
              key={o}
              className="flex min-h-13 cursor-pointer items-center gap-3 rounded-field border border-line bg-paper px-3.5 py-2 has-checked:border-ink has-checked:bg-wash has-checked:ring-1 has-checked:ring-ink"
            >
              <input type="radio" name={id} checked={value === o} required={!f.optional} onChange={() => onChange(o)} data-invalid={error ? true : undefined} className="size-5 shrink-0 accent-ink" />
              {o}
            </label>
          ))}
        </div>
        <FieldError id={id}>{error}</FieldError>
        <FieldHelp id={id}>{f.help}</FieldHelp>
      </fieldset>
    )
  const amount = f.kind === 'amount' ? parseAmount(value) : null
  const help = amount && amount >= 1000 ? <><span className="block font-semibold text-deep">{formatLakhCrore(amount)}</span>{f.help}</> : f.help
  return (
    <Field id={id} label={f.question ? <><span className="sr-only">{f.question} </span><span className="font-normal">{f.label}</span></> : f.label} help={help} error={error} required={!f.optional}>
      {(control) => {
        const common = { ...control, value, onBlur: onLeave, autoComplete: f.autoComplete ?? 'off' }
        if (f.kind === 'select')
          return (
            <Select {...control} value={value} onChange={(e) => onChange(e.target.value)} options={f.options!.map((o) => ({ label: o, value: o }))} placeholder="Choose one" />
          )
        if (f.kind === 'address') return <Textarea {...common} rows={3} maxLength={400} onChange={(e) => onChange(e.target.value)} />
        return (
          <Input
            {...common}
            type={f.kind === 'mobile' ? 'tel' : f.kind === 'email' ? 'email' : 'text'}
            inputMode={NUMERIC.includes(f.kind) ? 'numeric' : undefined}
            autoCapitalize={f.kind === 'email' ? 'none' : f.kind === 'text' ? 'words' : undefined}
            maxLength={f.kind === 'text' ? 120 : 150}
            onChange={(e) => onChange(e.target.value)}
          />
        )
      }}
    </Field>
  )
}
