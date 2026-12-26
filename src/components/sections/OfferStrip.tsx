'use client'

import { useEffect, useState } from 'react'
import { SiteLink } from '@/components/ui/SiteLink'

export type StripOffer = { id: number; title: string; badge: string; terms: string; ask: string; askLabel: string }

const HOLD_MS = 5000
const PERFORATION = 'absolute size-4 rounded-full bg-wash'
const CONTROL = 'needs-js grid size-11 shrink-0 cursor-pointer place-items-center rounded-field border border-deep/50'

/**
 * The offers running now, as a coupon across the top of the hero. One offer at a time slides into view. With a single
 * offer its title and its short tag take turns. Nothing moves by itself for someone who asks for reduced motion, and it
 * holds still under a pointer, while anything in it has focus, while the conditions are open and after "Pause".
 */
export function OfferStrip({ offers }: { offers: StripOffer[] }) {
  const faces = offers.map((o) => ({ offer: o, text: o.title }))
  if (offers.length === 1 && offers[0].badge) faces.push({ offer: offers[0], text: `${offers[0].badge}. Conditions apply.` })
  const count = faces.length

  const [{ at, from }, setShown] = useState({ at: 0, from: -1 })
  const [moving, setMoving] = useState(false)
  const [paused, setPaused] = useState(false)
  const [held, setHeld] = useState({ pointer: false, focus: false, terms: false })
  const hold = (key: keyof typeof held, value: boolean) => setHeld((h) => ({ ...h, [key]: value }))

  useEffect(() => {
    const still = window.matchMedia('(prefers-reduced-motion: reduce)')
    const follow = () => setMoving(!still.matches)
    follow()
    still.addEventListener('change', follow)
    return () => still.removeEventListener('change', follow)
  }, [])

  const running = moving && count > 1 && !paused && !held.pointer && !held.focus && !held.terms
  useEffect(() => {
    if (!running) return
    const t = setInterval(() => setShown(({ at }) => ({ at: (at + 1) % count, from: at })), HOLD_MS)
    return () => clearInterval(t)
  }, [running, count])

  const current = faces[at % count] ?? faces[0]
  const offer = current.offer
  const next = () => setShown({ at: (at + 1) % count, from: at })

  return (
    <aside
      aria-label={offers.length > 1 ? 'Current offers' : 'Current offer'}
      className="relative z-10 overflow-hidden bg-marigold text-deep"
      onPointerEnter={(e) => e.pointerType === 'mouse' && hold('pointer', true)}
      onPointerLeave={() => hold('pointer', false)}
    >
      <div className="mx-auto flex w-full max-w-page flex-col px-4 sm:px-6 md:flex-row md:items-center md:gap-6 lg:px-8">
        <div className="flex min-w-0 flex-1 items-center gap-3 py-2.5">
          {/* The faces share one cell, so the strip is as tall as the longest of them and never changes height. */}
          <div aria-hidden="true" className="grid min-w-0 flex-1 overflow-hidden">
            {faces.map((f, i) => (
              <p
                key={i}
                data-active={i === at || undefined}
                className={`self-center text-body font-bold leading-snug [font-stretch:105%] [grid-area:1/1] lg:text-lead ${
                  i === at
                    ? 'translate-x-0 transition-transform duration-500 ease-out'
                    : i === from
                      ? '-translate-x-[105%] transition-transform duration-500 ease-out'
                      : 'invisible translate-x-[105%]'
                }`}
              >
                {f.text}
              </p>
            ))}
          </div>
          <p className="sr-only">{offer.title}</p>
          {count > 1 && moving && (
            <button type="button" className={CONTROL} onClick={() => setPaused((p) => !p)} aria-label={paused ? 'Play the offer strip' : 'Pause the offer strip'}>
              <svg viewBox="0 0 16 16" className="size-4" fill="currentColor" aria-hidden="true">
                <path d={paused ? 'M4 2.5 13.5 8 4 13.5Z' : 'M3.5 2.5h3v11h-3ZM9.5 2.5h3v11h-3Z'} />
              </svg>
            </button>
          )}
          {offers.length > 1 && (
            <button type="button" className={CONTROL} onClick={next} aria-label="Next offer">
              <svg viewBox="0 0 16 16" className="size-4" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
                <path d="m5.500 2.500 5.500 5.500-5.500 5.500" />
              </svg>
            </button>
          )}
        </div>
        {/* The tear-off end of the coupon. */}
        <div
          className="relative flex items-center gap-x-4 border-t-2 border-dashed border-deep py-1.5 md:self-stretch md:border-l-2 md:border-t-0 md:py-2.5 md:pl-6"
          onFocus={() => hold('focus', true)}
          onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && hold('focus', false)}
        >
          <span aria-hidden="true" className={`${PERFORATION} -left-6 -top-[9px] sm:-left-8 md:-left-[9px] md:-top-2`} />
          <span aria-hidden="true" className={`${PERFORATION} -right-6 -top-[9px] sm:-right-8 md:-bottom-2 md:-left-[9px] md:right-auto md:top-auto`} />
          <a href={offer.ask} className="tap rounded-field bg-deep px-3.5 text-small font-bold leading-tight text-white">
            {offer.askLabel}
          </a>
          <button type="button" popoverTarget="offer-terms" className="needs-js tap cursor-pointer text-small font-semibold underline underline-offset-4">
            Conditions
          </button>
          <noscript>
            <SiteLink href="/offers" className="tap text-small font-semibold underline underline-offset-4">
              Conditions
            </SiteLink>
          </noscript>
        </div>
      </div>
      <div
        id="offer-terms"
        popover="auto"
        aria-labelledby="offer-terms-title"
        role="dialog"
        onToggle={(e) => hold('terms', e.newState === 'open')}
        className="m-auto max-h-[80dvh] w-[min(36rem,calc(100%-2rem))] overflow-y-auto rounded-panel border-2 border-deep bg-paper p-5 text-text backdrop:bg-deep/60"
      >
        <h2 id="offer-terms-title" className="display text-title">
          {offer.title}
        </h2>
        <p className="mt-3 whitespace-pre-line text-small">{offer.terms}</p>
        <div className="mt-4 flex flex-wrap items-center gap-x-6">
          <button type="button" popoverTarget="offer-terms" popoverTargetAction="hide" className="tap rounded-field bg-ink px-5 font-bold text-white">
            Close
          </button>
          <SiteLink href="/offers" className="link tap">
            All offers
          </SiteLink>
        </div>
      </div>
    </aside>
  )
}
