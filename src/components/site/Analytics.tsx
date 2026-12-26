'use client'

import { useEffect, useSyncExternalStore } from 'react'
import { Button } from '@/components/ui/Button'
import { SiteLink } from '@/components/ui/SiteLink'
import { rememberCampaign } from '@/lib/leads/campaign'

const KEY = 'mfs-cookies'
const CHANGED = 'mfs-cookies-changed'
type Choice = 'yes' | 'no' | null

const read = (): Choice => {
  try {
    const value = localStorage.getItem(KEY)
    return value === 'yes' || value === 'no' ? value : null
  } catch {
    // Without storage we cannot remember a yes, so treat it as a no.
    return 'no'
  }
}
const save = (choice: Choice) => {
  try {
    if (choice) localStorage.setItem(KEY, choice)
    else localStorage.removeItem(KEY)
  } catch {}
  window.dispatchEvent(new Event(CHANGED))
}
const subscribe = (tell: () => void) => {
  window.addEventListener(CHANGED, tell)
  window.addEventListener('storage', tell)
  return () => {
    window.removeEventListener(CHANGED, tell)
    window.removeEventListener('storage', tell)
  }
}
const addScript = (src: string) => {
  const s = document.createElement('script')
  s.async = true
  s.src = src
  document.head.append(s)
}

type Tools = Window & {
  dataLayer?: unknown[]
  gtag?: (...a: unknown[]) => void
  fbq?: ((...a: unknown[]) => void) & { queue?: unknown[]; callMethod?: (...a: unknown[]) => void }
  _fbq?: unknown
}

function startGoogle(id: string) {
  const w = window as Tools
  if (w.gtag) return
  const layer = (w.dataLayer ??= [])
  // Google's script only understands the `arguments` object here, not an array.
  w.gtag = function () {
    // eslint-disable-next-line prefer-rest-params
    layer.push(arguments)
  }
  w.gtag('js', new Date())
  w.gtag('config', id)
  addScript(`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(id)}`)
}

function startMeta(id: string) {
  const w = window as Tools
  if (w.fbq) return
  const fbq: NonNullable<Tools['fbq']> = (...a: unknown[]) =>
    fbq.callMethod ? fbq.callMethod(...a) : void fbq.queue?.push(a)
  Object.assign(fbq, { push: fbq, loaded: true, version: '2.0', queue: [] })
  w.fbq = fbq
  w._fbq = fbq
  addScript('https://connect.facebook.net/en_US/fbevents.js')
  fbq('init', id)
  fbq('track', 'PageView')
}

/** Asks first, loads Google Analytics and Meta Pixel only after a yes. With no ids it shows and loads nothing. */
export function Analytics({ ga4Id, metaPixelId }: { ga4Id?: string | null; metaPixelId?: string | null }) {
  // "wait" on the server and during hydration, so the question never flashes for people who have answered.
  const choice = useSyncExternalStore<Choice | 'wait'>(subscribe, read, () => 'wait')
  useEffect(rememberCampaign, [])
  useEffect(() => {
    if (choice !== 'yes') return
    if (ga4Id) startGoogle(ga4Id)
    if (metaPixelId) startMeta(metaPixelId)
  }, [choice, ga4Id, metaPixelId])

  if (choice !== null || !(ga4Id || metaPixelId)) return null
  const tools = [ga4Id && 'Google Analytics', metaPixelId && 'Meta Pixel'].filter(Boolean).join(' and ')
  return (
    <section
      aria-label="Cookies"
      className="no-print fixed inset-x-0 bottom-0 z-15 border-t-2 border-ink bg-paper px-4 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-4"
    >
      <div className="mx-auto flex max-w-page flex-wrap items-center justify-between gap-x-8 gap-y-3 sm:px-2 lg:px-4">
        <p className="max-w-[62ch] text-small">
          May we use {tools} to see which pages and adverts help people? This sets cookies. The site works the same if you
          say no.{' '}
          <SiteLink href="/privacy-policy" className="link">
            Privacy policy
          </SiteLink>
        </p>
        <div className="flex gap-3 max-sm:w-full max-sm:*:flex-1">
          <Button variant="secondary" className="min-h-12!" onClick={() => save('no')}>
            No, thanks
          </Button>
          <Button variant="secondary" className="min-h-12!" onClick={() => save('yes')}>
            Yes, allow
          </Button>
        </div>
      </div>
    </section>
  )
}

/** In the footer, so an answer can be changed. Tools that already run stop with the reload. */
export function CookieSettingsButton({ className }: { className?: string }) {
  return (
    <button
      type="button"
      className={className}
      onClick={() => {
        const wasOn = read() === 'yes'
        save(null)
        if (wasOn) window.location.reload()
      }}
    >
      Cookie settings
    </button>
  )
}
