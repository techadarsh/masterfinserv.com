'use client'

import { useState, type CSSProperties, type ReactNode } from 'react'
import { Button, LinkButton } from '@/components/ui/Button'
import { ChatIcon } from '@/components/ui/icons'
import { RateNote } from '@/components/ui/RateNote'
import { emi } from '@/lib/calculators'
import { formatINR, formatLakhCrore, formatPercent, inSentence, parseAmount, startingRateNote } from '@/lib/format'

export type SentenceLoan = {
  slug: string
  name: string
  amount: number
  rate: number
  rateMin?: number | null
  rateMax?: number | null
  years: number
  minYears: number
  maxYears: number
  asOf: string | null
}

const UNITS = { lakh: 1e5, crore: 1e7 } as const
/** No loan here starts below this. */
const SMALLEST = 1e5
type Unit = keyof typeof UNITS

const split = (amount: number): { figure: string; unit: Unit } => {
  const unit: Unit = amount >= 1e7 ? 'crore' : 'lakh'
  return { figure: String(Math.round((amount / UNITS[unit]) * 100) / 100), unit }
}
const len = (text: string) => ({ '--len': text.length }) as CSSProperties

/** "I need a [loan] of [amount] for [years]", with the EMI worked out as it is filled in. Sends its answers to /apply. */
export function FillSentence({
  loans, sentence, ctaLabel, whatsappLabel, whatsapp, note,
}: {
  loans: SentenceLoan[]
  sentence: string
  ctaLabel: string
  whatsappLabel?: string | null
  whatsapp?: string
  note?: string | null
}) {
  const [loan, setLoan] = useState(loans[0])
  const [money, setMoney] = useState(() => split(loans[0].amount))
  const [years, setYears] = useState(loans[0].years)
  /** Until someone types an amount, it follows the loan type. */
  const [touched, setTouched] = useState(false)

  const amount = Math.round((parseAmount(money.figure) ?? 0) * UNITS[money.unit])
  const instalment = amount >= SMALLEST && amount <= 1e10 ? emi(amount, loan.rate, years * 12) : 0
  const starting = startingRateNote(loan.rate, loan)
  const yearsText = `${years} ${years === 1 ? 'year' : 'years'}`
  const loanText = inSentence(loan.name)
  const choices = Array.from({ length: loan.maxYears - loan.minYears + 1 }, (_, i) => loan.minYears + i)

  const pickLoan = (slug: string) => {
    const next = loans.find((l) => l.slug === slug) ?? loans[0]
    setLoan(next)
    if (!touched) {
      setMoney(split(next.amount))
      setYears(next.years)
    } else setYears(Math.min(next.maxYears, Math.max(next.minYears, years)))
  }

  const blanks: Record<string, ReactNode> = {
    '[loan]': (
      <span className="blank">
        <select name="loan" aria-label="Type of loan" value={loan.slug} style={len(loanText)} onChange={(e) => pickLoan(e.target.value)}>
          {loans.map((l) => (
            <option key={l.slug} value={l.slug}>
              {inSentence(l.name)}
            </option>
          ))}
        </select>
      </span>
    ),
    '[amount]': (
      <span className="blank whitespace-nowrap">
        <span aria-hidden="true">₹</span>
        <input
          name="amount"
          aria-label="Amount in rupees"
          inputMode="decimal"
          autoComplete="off"
          maxLength={12}
          value={money.figure}
          style={len(money.figure)}
          onFocus={(e) => e.target.select()}
          onChange={(e) => {
            setTouched(true)
            setMoney({ ...money, figure: e.target.value.replace(/[^\d.,]/g, '') })
          }}
        />
        <select
          name="unit"
          aria-label="Lakh or crore"
          value={money.unit}
          style={len(money.unit)}
          onChange={(e) => {
            setTouched(true)
            setMoney({ ...money, unit: e.target.value as Unit })
          }}
        >
          {Object.keys(UNITS).map((u) => (
            <option key={u}>{u}</option>
          ))}
        </select>
      </span>
    ),
    '[years]': (
      <span className="blank">
        <select
          name="years"
          aria-label="Years to repay"
          value={years}
          style={len(yearsText)}
          onChange={(e) => {
            setTouched(true)
            setYears(Number(e.target.value))
          }}
        >
          {choices.map((y) => (
            <option key={y} value={y}>
              {y} {y === 1 ? 'year' : 'years'}
            </option>
          ))}
        </select>
      </span>
    ),
  }

  const parts = sentence.split(/(\[loan\]|\[amount\]|\[years\])/)
  const message = amount
    ? `Hello, I need a loan. Type: ${loan.name}. Amount: ${formatLakhCrore(amount)}. Time to repay: ${yearsText}.`
    : ''

  return (
    <form action="/apply" method="get">
      <p className="display text-display text-deep">
        {parts.map((part, i) => {
          if (blanks[part]) return <span key={i}>{blanks[part]}</span>
          // "a education loan" would look careless.
          return parts[i + 1] === '[loan]' && /^[aeiou]/.test(loanText) ? part.replace(/\ba(\s*)$/, 'an$1') : part
        })}
      </p>

      <div className="mt-7 grid gap-x-8 gap-y-6 md:grid-cols-[auto_1fr] md:items-center lg:mt-10 lg:gap-x-10">
        <output aria-live="polite" className="block border-2 border-ink bg-paper px-5 py-4 sm:min-w-[21rem]">
          {instalment ? (
            <>
              <span className="block text-small text-muted">Estimated EMI</span>
              <span className="display figures mt-1 block whitespace-nowrap text-[2.25rem] leading-none text-ink sm:text-[2.75rem]">
                {formatINR(Math.round(instalment))}
                <span className="ml-2 text-lead font-semibold tracking-normal text-deep [font-stretch:100%]">a month</span>
              </span>
              <span className="figures mt-2.5 block text-small">
                {formatLakhCrore(amount)} over {yearsText}, {starting ? 'at' : 'assuming'} {formatPercent(loan.rate)} a year
              </span>
              {starting && <span className="mt-1 block max-w-[21rem] text-small text-muted">{starting}</span>}
            </>
          ) : (
            <span className="block py-5">{amount && amount < SMALLEST ? 'Loans start at ₹1 lakh.' : 'Enter an amount to see the EMI.'}</span>
          )}
        </output>
        <div>
          <div className="flex flex-wrap gap-3">
            <Button type="submit" className="max-sm:w-full lg:px-8">
              {ctaLabel}
            </Button>
            {whatsapp && whatsappLabel && (
              <LinkButton
                variant="whatsapp"
                className="max-sm:w-full"
                href={message ? `${whatsapp.split('?')[0]}?text=${encodeURIComponent(message)}` : whatsapp}
              >
                <ChatIcon /> {whatsappLabel}
              </LinkButton>
            )}
          </div>
        </div>
      </div>
      <RateNote asOf={loan.asOf} className="mt-4 max-w-[72ch]">
        {note}
      </RateNote>
    </form>
  )
}
