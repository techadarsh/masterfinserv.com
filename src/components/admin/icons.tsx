const line = { width: 20, height: 20, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true } as const

export const PhoneIcon = () => (
  <svg {...line}><path d="M5 4h4l1.6 4.4-2.3 1.7a12 12 0 0 0 5.6 5.6l1.7-2.3L20 15v4a1.5 1.5 0 0 1-1.6 1.5A15.5 15.5 0 0 1 3.5 5.6 1.5 1.5 0 0 1 5 4Z" /></svg>
)
export const WhatsAppIcon = () => (
  <svg {...line}><path d="M4 20l1.2-4A8 8 0 1 1 8.2 18.900Z" /><path d="M9 9.200c.2 3 2.8 5.5 5.7 5.700l1-1.6-2-1.1-.9.9c-1-.4-1.8-1.2-2.2-2.200l.9-.9-1-2Z" /></svg>
)
export const MoveIcon = () => (
  <svg {...line}><path d="M4 12h15M13 6l6 6-6 6" /></svg>
)
export const SearchIcon = () => (
  <svg {...line}><circle cx="11" cy="11" r="6.5" /><path d="m16 16 4 4" /></svg>
)
export const CloseIcon = () => (
  <svg {...line}><path d="M6 6l12 12M18 6 6 18" /></svg>
)
export const CheckIcon = () => (
  <svg {...line} strokeWidth={2.4}><path d="m5 12.5 4.5 4.500L19 7.5" /></svg>
)
