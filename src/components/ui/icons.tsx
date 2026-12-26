import type { SVGProps } from 'react'

const Icon = ({ d, ...rest }: SVGProps<SVGSVGElement> & { d: string }) => (
  <svg
    viewBox="0 0 24 24"
    width="20"
    height="20"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinejoin="round"
    strokeLinecap="round"
    aria-hidden="true"
    className="shrink-0"
    {...rest}
  >
    <path d={d} />
  </svg>
)

export const PhoneIcon = (p: SVGProps<SVGSVGElement>) => (
  <Icon d="M5 3h4l2 5-2.5 2a12 12 0 0 0 5.5 5.5l2-2.5 5 2v4a2 2 0 0 1-2 2A17 17 0 0 1 3 5a2 2 0 0 1 2-2Z" {...p} />
)
/** A message bubble with a handset, for buttons that open WhatsApp. */
export const ChatIcon = (p: SVGProps<SVGSVGElement>) => (
  <Icon d="M3 21l1.7-4.7A9 9 0 1 1 8 19.7L3 21ZM9 8.5c0 3.5 3 6.5 6.5 6.5l.500-2-2-1-1 1a5 5 0 0 1-2-2l1-1-1-2-2 .500Z" {...p} />
)
export const MenuIcon = (p: SVGProps<SVGSVGElement>) => <Icon d="M3 6h18M3 12h18M3 18h18" {...p} />
export const CloseIcon = (p: SVGProps<SVGSVGElement>) => <Icon d="M5 5l14 14M19 5L5 19" {...p} />
