import { timingSafeEqual, createHash } from 'node:crypto'

const digest = (value: string) => createHash('sha256').update(value).digest()

/** True only for `Authorization: Bearer <CRON_SECRET>`. No secret configured means no access. */
export function isCronRequest(headers: Pick<Headers, 'get'>): boolean {
  const secret = process.env.CRON_SECRET?.trim()
  if (!secret || secret.length < 16) return false
  const given = headers.get('authorization') ?? ''
  return timingSafeEqual(digest(given), digest(`Bearer ${secret}`))
}
