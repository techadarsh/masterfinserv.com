'use client'

import { useId, useState, type CSSProperties } from 'react'
import { formatLakhCrore, formatMonths, parseAmount } from '@/lib/format'

export type RangeFormat = 'amount' | 'percent' | 'months' | 'number'

const plain = (n: number) => n.toLocaleString('en-IN', { maximumFractionDigits: 2 })

const formats: Record<RangeFormat, { before?: string; after?: string; say: (n: number) => string }> = {
  amount: { before: '₹', say: formatLakhCrore },
  percent: { after: '%', say: (n) => `${plain(n)}%` },
  months: { after: 'months', say: formatMonths },
  number: { say: plain },
}

/**
 * A slider and a box for the same number. The box accepts "10 lakh" and "1.5 cr" for amounts.
 * Keep the value in the parent; it always arrives within `min` and `max`.
 */
export function RangeField({
  label,
  value,
  onChange,
  min,
  max,
  step = 1,
  format = 'number',
  help,
  name,
}: {
  label: string
  value: number
  onChange: (value: number) => void
  min: number
  max: number
  step?: number
  format?: RangeFormat
  help?: string
  name?: string
}) {
  const id = useId()
  const [draft, setDraft] = useState<string | null>(null)
  const { before, after, say } = formats[format]

  const commit = () => {
    if (draft === null) return
    const typed = format === 'amount' ? parseAmount(draft) : Number(draft.replace(/[^\d.]/g, '') || NaN)
    if (typed !== null && Number.isFinite(typed)) onChange(Math.min(max, Math.max(min, typed)))
    setDraft(null)
  }

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <label htmlFor={id} className="font-semibold text-deep">
          {label}
        </label>
        <span className="flex items-center gap-2">
          {before}
          <input
            id={id}
            name={name}
            className="control figures w-36! text-right"
            inputMode={format === 'amount' ? 'text' : 'decimal'}
            autoComplete="off"
            value={draft ?? plain(value)}
            aria-describedby={`${id}-said`}
            onFocus={(e) => e.target.select()}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={commit}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                commit()
              }
            }}
          />
          {after}
        </span>
      </div>
      <input
        type="range"
        className="range mt-1"
        aria-label={label}
        aria-valuetext={say(value)}
        min={min}
        max={max}
        step={step}
        value={value}
        style={{ '--fill': `${max > min ? ((value - min) / (max - min)) * 100 : 0}%` } as CSSProperties}
        onChange={(e) => {
          setDraft(null)
          onChange(Number(e.target.value))
        }}
      />
      <p className="figures flex justify-between text-small text-muted" aria-hidden="true">
        <span>{say(min)}</span>
        <span>{say(max)}</span>
      </p>
      <p id={`${id}-said`} className="text-small text-muted">
        {format === 'amount' || format === 'months' ? say(value) : null}
        {help && <span className="block">{help}</span>}
      </p>
    </div>
  )
}
