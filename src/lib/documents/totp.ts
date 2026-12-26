import { createHmac, randomBytes } from 'node:crypto'
import { sameText } from './crypto'

/** Codes of an authenticator app: RFC 6238 with the settings every app supports (SHA-1, 6 digits, 30 seconds). */
export const STEP_SECONDS = 30

export const hotp = (secret: Buffer, counter: number, digits = 6): string => {
  const message = Buffer.alloc(8)
  message.writeBigUInt64BE(BigInt(counter))
  const mac = createHmac('sha1', secret).update(message).digest()
  const at = mac[mac.length - 1]! & 0x0f
  return String((mac.readUInt32BE(at) & 0x7fffffff) % 10 ** digits).padStart(digits, '0')
}

export const stepAt = (now: number): number => Math.floor(now / 1000 / STEP_SECONDS)

/**
 * The time step of a right code, or null. One step early or late is accepted for clocks that are a little off.
 * `after` is the last step that was used: a code that someone looked at over the shoulder does not work again.
 */
export function matchTotp(secret: Buffer, code: string, now: number, after = 0): number | null {
  const step = stepAt(now)
  let found: number | null = null
  for (const s of [step - 1, step, step + 1]) if (sameText(hotp(secret, s), code) && s > after) found = s
  return found
}

const BASE32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'

export const base32 = (bytes: Buffer): string => {
  let bits = 0
  let value = 0
  let out = ''
  for (const byte of bytes) {
    value = (value << 8) | byte
    bits += 8
    while (bits >= 5) {
      out += BASE32[(value >>> (bits - 5)) & 31]
      bits -= 5
    }
    value &= (1 << bits) - 1
  }
  return bits ? out + BASE32[(value << (5 - bits)) & 31] : out
}

export const newTotpSecret = (): Buffer => randomBytes(20)

/** What the QR code says. Authenticator apps show the issuer and the login. */
export const otpauthUrl = (secret: Buffer, account: string, issuer: string): string =>
  `otpauth://totp/${encodeURIComponent(issuer)}:${encodeURIComponent(account)}?secret=${base32(secret)}&issuer=${encodeURIComponent(issuer)}&algorithm=SHA1&digits=6&period=${STEP_SECONDS}`
