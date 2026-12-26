'use client'
import { useEffect, useRef, type ReactNode } from 'react'
import { Star } from '@/components/ui/Field'
import { cn } from '@/lib/cn'

/** Heading of a screen. It takes the focus, so a screen reader reads the new screen and Tab starts at its top. */
export function Title({ children, step, of, required }: { children: ReactNode; step?: number; of?: number; required?: boolean }) {
  const ref = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    window.scrollTo(0, 0)
    ref.current?.focus({ preventScroll: true })
  }, [])
  return (
    <div className="mb-5">
      {step && of ? (
        <>
          <div aria-hidden="true" className="mb-3 flex gap-1">
            {Array.from({ length: of }, (_, i) => <span key={i} className={cn('h-1.5 flex-1', i < step ? 'bg-ink' : 'bg-rule')} />)}
          </div>
          <p className="figures text-small text-muted">Step {step} of {of}</p>
        </>
      ) : null}
      <h1 ref={ref} tabIndex={-1} className="display text-[1.75rem] leading-tight outline-none sm:text-[2.125rem]">{children}{required && <Star />}</h1>
    </div>
  )
}

export function Notice({ tone = 'info', children, className }: { tone?: 'info' | 'error'; children: ReactNode; className?: string }) {
  return (
    <div
      role={tone === 'error' ? 'alert' : undefined}
      className={cn('border-l-4 px-4 py-3', tone === 'error' ? 'border-error font-semibold text-error ring-1 ring-inset ring-rule' : 'border-ink bg-wash', className)}
    >
      {children}
    </div>
  )
}

export const Tick = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={cn('shrink-0', className)}>
    <path d="m5 12.5 4.5 4.500L19 7.500" />
  </svg>
)

/**
 * Buttons sit side by side on a wide screen and full width under each other on a phone, the main one first.
 * A press must not take the focus out of a box: its message would appear, move the button away and lose the press.
 */
export const Buttons = ({ children }: { children: ReactNode }) => (
  <div onMouseDown={(e) => e.preventDefault()} className="mt-8 grid gap-3 sm:flex sm:flex-row-reverse sm:justify-end">{children}</div>
)
