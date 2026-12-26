import { useId } from 'react'
import { cn } from '@/lib/cn'

/** One closed curve that runs round a circle in waves, as smooth Bezier pieces. */
function rosetteCurve(waves: number, inner: number, outer: number): string {
  const mid = (inner + outer) / 2
  const amp = (outer - inner) / 2
  const steps = waves * 8
  const at = (i: number) => {
    const t = (i / steps) * 2 * Math.PI
    const r = mid + amp * Math.cos(waves * t)
    const dr = -amp * waves * Math.sin(waves * t)
    return {
      x: r * Math.cos(t),
      y: r * Math.sin(t),
      dx: dr * Math.cos(t) - r * Math.sin(t),
      dy: dr * Math.sin(t) + r * Math.cos(t),
    }
  }
  const third = (2 * Math.PI) / steps / 3
  const f = (n: number) => n.toFixed(1).replace(/\.0$/, '').replace('-0.', '-.')
  let p = at(0)
  let d = `M${f(p.x)} ${f(p.y)}`
  for (let i = 1; i <= steps; i++) {
    const q = at(i)
    d += `C${f(p.x + p.dx * third)} ${f(p.y + p.dy * third)} ${f(q.x - q.dx * third)} ${f(q.y - q.dy * third)} ${f(q.x)} ${f(q.y)}`
    p = q
  }
  return `${d}Z`
}

// Worked out once per process. Each ring is one curve, then turned a little for every copy.
const RINGS = [
  { d: rosetteCurve(12, 142, 197), copies: 12, waves: 12 },
  { d: rosetteCurve(8, 84, 150), copies: 14, waves: 8 },
  { d: rosetteCurve(12, 40, 92), copies: 9, waves: 12 },
]

/**
 * The fine interlaced pattern printed on cheques. Used in the hero, on the footer edge and on offer coupons, nowhere else.
 * Decoration only: hidden from screen readers. The colour is the text colour.
 */
export function Guilloche({
  variant = 'rosette',
  draw = false,
  className,
}: {
  /** `rosette` is a round seal, `band` a strip that repeats sideways. */
  variant?: 'rosette' | 'band'
  /** Draws itself once on page load. For the hero only. */
  draw?: boolean
  className?: string
}) {
  const id = useId()
  if (variant === 'band')
    return (
      <svg aria-hidden="true" className={cn('block h-6 w-full', className)} fill="none" stroke="currentColor">
        <defs>
          <pattern id={id} width="96" height="24" patternUnits="userSpaceOnUse">
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <path
                key={i}
                strokeWidth=".7"
                d="M-96 12c16-14 32-14 48 0s32 14 48 0 32-14 48 0 32 14 48 0 32-14 48 0"
                transform={`translate(${i * 16} 0)`}
              />
            ))}
          </pattern>
        </defs>
        <rect width="100%" height="24" fill={`url(#${id})`} stroke="none" />
      </svg>
    )
  return (
    <svg
      aria-hidden="true"
      viewBox="-200 -200 400 400"
      fill="none"
      stroke="currentColor"
      strokeWidth=".55"
      className={cn(draw && 'guilloche-draw', className)}
    >
      {RINGS.map((ring, r) => (
        <g key={r}>
          <path id={`${id}${r}`} pathLength="1" d={ring.d} />
          {Array.from({ length: ring.copies - 1 }, (_, i) => (
            <use
              key={i}
              href={`#${id}${r}`}
              transform={`rotate(${(((i + 1) * 360) / ring.waves / ring.copies).toFixed(2)})`}
            />
          ))}
        </g>
      ))}
    </svg>
  )
}
