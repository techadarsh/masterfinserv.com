import type { SVGProps } from 'react'

/** Placeholder with the final exports. The design work replaces this file. */
export function LogoMark(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 32 32" width="32" height="32" aria-hidden="true" {...props}>
      <rect width="32" height="32" rx="6" fill="#0B2A9B" />
      <path d="M8 23V9.5l8 8 8-8V23" fill="none" stroke="#fff" strokeWidth="3.2" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  )
}

export function Logo({ className }: { className?: string }) {
  return (
    <span className={className} style={{ display: 'inline-flex', alignItems: 'center', gap: 10, color: '#071A5E', fontWeight: 700, fontSize: 20 }}>
      <LogoMark />
      Master FinServe
    </span>
  )
}
