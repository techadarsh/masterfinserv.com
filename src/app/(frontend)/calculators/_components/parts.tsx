'use client'

import { useEffect, useState, type ReactNode } from 'react'
import { LinkButton } from '@/components/ui/Button'
import { RateNote } from '@/components/ui/RateNote'
import { Select } from '@/components/ui/Select'
import type { LoanPreset } from '@/lib/calculators/inputs'

/** Keeps the address shareable once someone changes a figure. Waits, because browsers limit how often it may change. */
export function useShareUrl(query: Record<string, string | number>, changed: boolean) {
  const search = new URLSearchParams(
    Object.entries(query).flatMap(([k, v]) => (v === '' ? [] : [[k, String(v)]])),
  ).toString()
  useEffect(() => {
    if (!changed) return
    const t = setTimeout(() => window.history.replaceState(null, '', `?${search}`), 400)
    return () => clearTimeout(t)
  }, [search, changed])
}

/** Reads the result out after the figures settle, not at every step of a slider. */
export function Announce({ text }: { text: string }) {
  const [start] = useState(text)
  const [said, setSaid] = useState('')
  useEffect(() => {
    if (text === start && !said) return
    const t = setTimeout(() => setSaid(text), 700)
    return () => clearTimeout(t)
  }, [text, start, said])
  return (
    <p className="sr-only" role="status" aria-live="polite">
      {said}
    </p>
  )
}

/** Inputs on the left, result on the right. On phones the headline figure stays in view while the inputs are changed. */
export function CalculatorFrame({
  label,
  figure,
  inputs,
  result,
  announce,
}: {
  label: string
  figure: string
  inputs: ReactNode
  result: ReactNode
  announce: string
}) {
  return (
    <div className="grid gap-8 lg:grid-cols-[7fr_5fr] lg:items-start lg:gap-16">
      {/* A normal form: without JavaScript the button sends the figures and the server works them out. */}
      <form method="get" onSubmit={(e) => e.preventDefault()} noValidate>
        <p
          aria-hidden="true"
          className="sticky top-0 z-[5] -mx-4 flex items-baseline justify-between gap-4 border-b-2 border-ink bg-wash px-4 py-2 sm:-mx-6 sm:px-6 lg:hidden"
        >
          <span className="text-small font-semibold text-deep">{label}</span>
          <span className="display figures text-title text-ink">{figure}</span>
        </p>
        <div className="space-y-7 pt-6 lg:pt-0">{inputs}</div>
        <noscript>
          <button type="submit" className="mt-6 min-h-13 rounded-field bg-ink px-6 font-bold text-white">
            Calculate
          </button>
        </noscript>
      </form>
      <div className="lg:sticky lg:top-24">
        <div className="border-2 border-ink bg-paper p-5 sm:p-6">{result}</div>
        <Announce text={announce} />
      </div>
    </div>
  )
}

export function Headline({ label, figure, after }: { label: string; figure: string; after?: string }) {
  return (
    <>
      <p className="text-small text-muted">{label}</p>
      <p className="display figures mt-1 text-[2.25rem] leading-none break-words text-ink sm:text-[2.75rem]">
        {figure}
        {after && (
          <span className="ml-2 text-lead font-semibold tracking-normal text-deep [font-stretch:100%]">{after}</span>
        )}
      </p>
    </>
  )
}

/** Label and figure on ruled lines, like a passbook. */
export function Lines({ rows }: { rows: [string, string][] }) {
  return (
    <dl className="mt-4 border-t-2 border-deep">
      {rows.map(([term, value]) => (
        <div key={term} className="flex items-baseline justify-between gap-4 border-b border-rule py-2.5">
          <dt>{term}</dt>
          <dd className="figures text-right font-semibold text-deep">{value}</dd>
        </div>
      ))}
    </dl>
  )
}

export function Footnote({ disclaimer, asOf, href }: { disclaimer: string; asOf: string | null; href: string }) {
  return (
    <>
      <LinkButton href={href} className="mt-5 w-full">
        Check eligibility
      </LinkButton>
      <RateNote asOf={asOf} className="mt-4">
        {disclaimer}
      </RateNote>
    </>
  )
}

export function LoanSelect({
  loans,
  value,
  onChange,
}: {
  loans: LoanPreset[]
  value: string
  onChange: (loan?: LoanPreset) => void
}) {
  if (!loans.length) return null
  return (
    <div>
      <label htmlFor="calc-loan" className="mb-1.5 block font-semibold text-deep">
        Loan type
      </label>
      <Select
        id="calc-loan"
        name="loan"
        value={value}
        placeholder="Any loan"
        options={loans.map((l) => ({ label: l.name, value: l.slug }))}
        onChange={(e) => onChange(loans.find((l) => l.slug === e.target.value))}
      />
    </div>
  )
}

