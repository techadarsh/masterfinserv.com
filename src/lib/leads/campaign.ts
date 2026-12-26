import { UTM_KEYS, type Utm } from './schema'

const KEY = 'mfs-campaign'

/** Remembers the campaign tags of the first page for this visit, so the lead shows which advert worked. */
export function rememberCampaign(): void {
  try {
    const query = new URLSearchParams(window.location.search)
    const found = UTM_KEYS.flatMap((k) => (query.get(`utm_${k}`) ? [[k, query.get(`utm_${k}`)]] : []))
    if (found.length) sessionStorage.setItem(KEY, JSON.stringify(Object.fromEntries(found)))
  } catch {
    // Storage can be switched off. The enquiry works without it.
  }
}

export function readCampaign(): Utm {
  try {
    return JSON.parse(sessionStorage.getItem(KEY) ?? '{}') as Utm
  } catch {
    return {}
  }
}
