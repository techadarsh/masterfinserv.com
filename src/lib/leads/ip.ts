import { createHmac } from 'node:crypto'
import { isIP } from 'node:net'

const clean = (raw: string): string | null => {
  let ip = raw.trim().replace(/^"|"$/g, '')
  const bracket = ip.match(/^\[([^\]]+)\]/)
  if (bracket) ip = bracket[1]!
  else if (/^\d+\.\d+\.\d+\.\d+:\d+$/.test(ip)) ip = ip.slice(0, ip.lastIndexOf(':'))
  ip = ip.replace(/^::ffff:(?=\d+\.)/i, '')
  return isIP(ip) ? ip : null
}

/**
 * The visitor's address, or null when it cannot be trusted.
 *
 * `X-Forwarded-For` is a list that anyone can start with made-up entries; only the ones added by our own
 * proxies are real. TRUSTED_PROXY_HOPS says how many proxies stand in front of the app, and the address is
 * read that many places from the right. On Vercel the platform overwrites the header, so one hop is right.
 */
export function clientIp(
  headers: Pick<Headers, 'get'>,
  hops: number = Number(process.env.TRUSTED_PROXY_HOPS ?? (process.env.VERCEL ? 1 : 0)),
): string | null {
  if (!Number.isInteger(hops) || hops < 1) return null
  const chain = (headers.get('x-forwarded-for') ?? '').split(',').filter((p) => p.trim())
  const entry = chain[chain.length - hops]
  return entry ? clean(entry) : null
}

/** IPv6 visitors usually own a whole /64, so the limit counts the network rather than one address. */
const network = (ip: string): string => {
  if (!ip.includes(':')) return ip
  const [head = '', tail] = ip.split('::')
  const left = head ? head.split(':') : []
  const right = tail ? tail.split(':') : []
  const groups =
    tail === undefined ? left : [...left, ...Array(Math.max(0, 8 - left.length - right.length)).fill('0'), ...right]
  return groups.slice(0, 4).map((g) => g.toLowerCase().replace(/^0+(?=.)/, '')).join(':')
}

export const hashIp = (ip: string, secret: string): string =>
  createHmac('sha256', secret).update(`ip:${network(ip)}`).digest('hex').slice(0, 32)
