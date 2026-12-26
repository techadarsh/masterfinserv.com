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
 * Amounts run from thousands to crores, where an even slider would squeeze the common sizes into its first
 * few pixels. So the slider walks through round figures that grow with the amount.
 */
export function amountStops(min: number, max: number, step: number): number[] {
  const stops = [min]
  for (let v = min; v < max; ) {
    const band = v < 5e4 ? 1e3 : v < 2e5 ? 5e3 : v < 1e6 ? 1e4 : v < 5e6 ? 5e4 : v < 1e7 ? 1e5 : v < 5e7 ? 5e5 : 1e6
    const by = Math.max(step, band)
    v = Math.min(max, (Math.floor(v / by) + 1) * by)
    stops.push(v)
  }
  return stops
}

const nearest = (stops: number[], value: number) =>
  stops.reduce((best, stop, i) => (Math.abs(stop - value) < Math.abs(stops[best]! - value) ? i : best), 0)

const tidy = (n: number) => Math.round(n * 1e6) / 1e6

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

  const stops = format === 'amount' && max / Math.max(min, 1) >= 40 ? amountStops(min, max, step) : null
  // A lowest value such as 9.99 would pull every slider step off round figures, so the track starts just below it.
  const floor = tidy(Math.floor(tidy(min / step)) * step)
  const track = stops
    ? { min: 0, max: stops.length - 1, step: 1, value: nearest(stops, value) }
    : { min: floor, max, step, value }
  const fill = track.max > track.min ? ((track.value - track.min) / (track.max - track.min)) * 100 : 0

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
        <span className="ml-auto flex items-center gap-2">
          {before}
          <input
            id={id}
            name={name}
            className="control figures w-34! text-right sm:w-36!"
            inputMode={format === 'amount' ? 'text' : 'decimal'}
            autoComplete="off"
            value={draft ?? plain(value)}
            aria-describedby={help ? `${id}-said ${id}-help` : `${id}-said`}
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
      <p id={`${id}-said`} className="text-right text-small text-muted">
        {format === 'amount' || format === 'months' ? say(value) : null}
      </p>
      <input
        type="range"
        className="range needs-js mt-1"
        aria-label={label}
        aria-valuetext={say(value)}
        {...track}
        style={{ '--fill': `${fill}%` } as CSSProperties}
        onChange={(e) => {
          setDraft(null)
          const next = Number(e.target.value)
          onChange(Math.min(max, Math.max(min, stops ? stops[next]! : next)))
        }}
      />
      <p className="needs-js figures flex justify-between text-small text-muted" aria-hidden="true">
        <span>{say(min)}</span>
        <span>{say(max)}</span>
      </p>
      {help && (
        <p id={`${id}-help`} className="text-small text-muted">
          {help}
        </p>
      )}
    </div>
  )
}
