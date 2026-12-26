'use client'
import { useState } from 'react'
import type { DayCount, NamedCount } from '@/lib/crm/dashboard'

const share = (count: number, total: number) => (total ? `${Math.round((count / total) * 100)}%` : '0%')

/** Horizontal bars with the number at the tip. One series, so one colour and no legend. */
export function Bars({ rows, unit }: { rows: NamedCount[]; unit: string }) {
  const max = Math.max(1, ...rows.map((r) => r.count))
  const total = rows.reduce((sum, r) => sum + r.count, 0)
  return (
    <dl className="mf-bars">
      {rows.map((r) => (
        <div key={r.key} title={`${r.label}: ${r.count} ${unit}, ${share(r.count, total)}`}>
          <dt>{r.label}</dt>
          <dd>
            <span className="mf-bars__bar" style={{ width: `${(r.count / max) * 100}%` }} data-empty={r.count === 0 || undefined} />
            <span>{r.count.toLocaleString('en-IN')}</span>
          </dd>
        </div>
      ))}
    </dl>
  )
}

const dayLabel = (day: string, options: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short' }) =>
  new Intl.DateTimeFormat('en-IN', { ...options, timeZone: 'UTC' }).format(new Date(`${day}T00:00:00Z`))

/** A round number at or above the highest day, so the axis reads 0, half, top. */
export const niceTop = (max: number): number => {
  for (let unit = 1; ; unit *= 10) for (const step of [2, 4, 6, 10]) if (step * unit >= max) return step * unit
}

export function Days({ days }: { days: DayCount[] }) {
  const [active, setActive] = useState<number | null>(null)
  const top = niceTop(Math.max(...days.map((d) => d.count)))
  const total = days.reduce((sum, d) => sum + d.count, 0)
  const shown = active === null ? null : days[active]!
  return (
    <figure className="mf-days">
      <figcaption aria-live="polite">
        {shown ? (
          <><strong>{shown.count}</strong> on {dayLabel(shown.day, { weekday: 'short', day: 'numeric', month: 'short' })}</>
        ) : (
          <><strong>{total.toLocaleString('en-IN')}</strong> in 30 days</>
        )}
      </figcaption>
      <div className="mf-days__plot" onPointerLeave={() => setActive(null)}>
        <div className="mf-days__axis" aria-hidden="true"><span>{top}</span><span>{top / 2}</span><span>0</span></div>
        <div className="mf-days__bars" aria-hidden="true">
          {days.map((d, i) => (
            <span key={d.day} data-active={active === i || undefined} onPointerEnter={() => setActive(i)} onPointerDown={() => setActive(i)}>
              <i style={{ height: `${(d.count / top) * 100}%` }} />
            </span>
          ))}
        </div>
        <div className="mf-days__labels" aria-hidden="true">
          {days.map((d, i) => <span key={d.day}>{(days.length - 1 - i) % 7 === 0 ? dayLabel(d.day) : ''}</span>)}
        </div>
      </div>
      <details>
        <summary>Show as a table</summary>
        <table>
          <thead><tr><th scope="col">Day</th><th scope="col">New leads</th></tr></thead>
          <tbody>{[...days].reverse().map((d) => <tr key={d.day}><td>{dayLabel(d.day)}</td><td>{d.count}</td></tr>)}</tbody>
        </table>
      </details>
    </figure>
  )
}
