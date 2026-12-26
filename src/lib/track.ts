type Tracker = Window & { gtag?: (...a: unknown[]) => void; fbq?: (...a: unknown[]) => void }

/** Reports an enquiry to the analytics tools, if the visitor allowed them. No personal details are sent. */
export function trackEnquiry(): void {
  const w = window as Tracker
  w.gtag?.('event', 'generate_lead')
  w.fbq?.('track', 'Lead')
}
