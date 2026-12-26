import type { SVGProps } from 'react'

/**
 * A loan file with a cut corner. The M is cut out of it, and its last stroke leaves through the corner as a tick.
 * One path in one colour, so it works on any background and down to 16px.
 */
export const LOGO_PATH =
  'M4 4H40L49.03 13.03 29 33.05 9.5 13.55V51H16.5V30.45L29 42.95 53.98 17.98 60 24V60H4ZM44.5 31.95V51H51.5V24.95Z'

export function LogoMark(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="4 4 56 56" fill="currentColor" aria-hidden="true" {...props}>
      <path fillRule="evenodd" d={LOGO_PATH} />
    </svg>
  )
}

/** Mark and name. Takes its colour from the text colour around it. */
export function Logo({ name = 'Master FinServe', className = '' }: { name?: string; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <LogoMark className="size-[1.6em] shrink-0" />
      <span className="whitespace-nowrap font-[760] leading-none tracking-[-0.015em] [font-stretch:112%]">{name}</span>
    </span>
  )
}
