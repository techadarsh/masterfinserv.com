'use client'
import { useRef, useState, type FormEvent } from 'react'
import { fromIst, istDateKey } from '@/lib/crm/dates'
import { formatLakhCrore, parseAmount } from '@/lib/format'
import { STAGES, type Stage } from '@/lib/leads/stages'
import { Dialog, Star, StarNote } from '../Dialog'
import { CheckIcon } from '../icons'

export type MoveExtra = { closedReason?: string; disbursedAmount?: number; disbursedOn?: string }

const REASONS = ['Not interested', 'Could not reach', 'Rejected by lender', 'Not eligible', 'Took a loan elsewhere', 'Wrong or repeated enquiry']
const OTHER = 'Other'

/** Stage list for keyboard and touch, followed by the one question that closing or paying out needs. */
export function MoveDialog({ name, current, to, amount, onClose, onMove }: {
  name: string
  current: Stage
  to?: Stage
  amount?: number | null
  onClose: () => void
  onMove: (to: Stage, extra?: MoveExtra) => void
}) {
  const [stage, setStage] = useState(to)
  if (stage === 'closed')
    return (
      <Dialog key="closed" title={`Why close ${name}?`} onClose={onClose}>
        <CloseForm onDone={(closedReason) => onMove('closed', { closedReason })} />
      </Dialog>
    )
  if (stage === 'disbursed')
    return (
      <Dialog key="disbursed" title={`Loan paid out to ${name}`} onClose={onClose}>
        <DisbursedForm amount={amount} onDone={(extra) => onMove('disbursed', extra)} />
      </Dialog>
    )
  return (
    <Dialog key="stages" title={`Move ${name} to`} onClose={onClose}>
      <ul className="mf-choices">
        {STAGES.map(({ value, label }) => (
          <li key={value}>
            <button
              type="button"
              aria-current={value === current || undefined}
              disabled={value === current}
              onClick={() => (value === 'closed' || value === 'disbursed' ? setStage(value) : onMove(value))}
            >
              {label}
              {value === current && <CheckIcon />}
            </button>
          </li>
        ))}
      </ul>
    </Dialog>
  )
}

/** React still passes the event on to Payload's own form around a lead's page, which must not send itself too. */
const quietly = (e: FormEvent) => {
  e.preventDefault()
  e.stopPropagation()
}

function CloseForm({ onDone }: { onDone: (reason: string) => void }) {
  const [reason, setReason] = useState('')
  const [text, setText] = useState('')
  const answer = reason === OTHER ? text.trim() : reason
  return (
    <form
      onSubmit={(e) => {
        quietly(e)
        if (answer) onDone(answer)
      }}
    >
      <StarNote />
      <fieldset className="mf-radios">
        <legend className="mf-lead__label">Reason<Star /></legend>
        {[...REASONS, OTHER].map((r) => (
          <label key={r}>
            <input type="radio" name="reason" value={r} checked={reason === r} onChange={() => setReason(r)} required />
            {r}
          </label>
        ))}
      </fieldset>
      {reason === OTHER && (
        <label className="mf-field">
          <span>Write the reason<Star /></span>
          <input value={text} onChange={(e) => setText(e.target.value)} maxLength={300} required autoFocus />
        </label>
      )}
      <button type="submit" className="mf-btn mf-btn--primary" disabled={!answer}>Close lead</button>
    </form>
  )
}

function DisbursedForm({ amount, onDone }: { amount?: number | null; onDone: (extra: MoveExtra) => void }) {
  const today = istDateKey(new Date())
  const [text, setText] = useState(amount ? String(amount) : '')
  const [day, setDay] = useState(today)
  const [error, setError] = useState<{ at: 'amount' | 'day'; text: string } | null>(null)
  const form = useRef<HTMLFormElement>(null)
  const value = parseAmount(text)
  const fail = (at: 'amount' | 'day', message: string) => {
    setError({ at, text: message })
    form.current?.querySelector<HTMLInputElement>(`[name=${at}]`)?.focus()
  }
  const submit = (e: FormEvent) => {
    quietly(e)
    const disbursedOn = fromIst(day, '12:00')
    if (!value) return fail('amount', 'Write the amount, for example 5 lakh or 500000.')
    if (!disbursedOn || day > today) return fail('day', 'Choose today or an earlier day.')
    onDone({ disbursedAmount: value, disbursedOn })
  }
  return (
    <form ref={form} onSubmit={submit} noValidate>
      <StarNote />
      <label className="mf-field">
        <span>Amount paid out (₹)<Star /></span>
        <input name="amount" required aria-invalid={error?.at === 'amount' || undefined} value={text} onChange={(e) => { setText(e.target.value); setError(null) }} inputMode="text" placeholder="5 lakh" autoFocus aria-describedby="mf-paid-hint" />
        <small id="mf-paid-hint">{error?.at === 'amount' ? <span role="alert" className="mf-error">{error.text}</span> : value ? formatLakhCrore(value) : 'You can write 5 lakh, 1.2 crore or 500000.'}</small>
      </label>
      <label className="mf-field">
        <span>Date<Star /></span>
        <input name="day" type="date" required aria-invalid={error?.at === 'day' || undefined} aria-describedby="mf-paid-day" value={day} max={today} onChange={(e) => { setDay(e.target.value); setError(null) }} />
        <small id="mf-paid-day">{error?.at === 'day' ? <span role="alert" className="mf-error">{error.text}</span> : null}</small>
      </label>
      <button type="submit" className="mf-btn mf-btn--primary">Mark as disbursed</button>
    </form>
  )
}
