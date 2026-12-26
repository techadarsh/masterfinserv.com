import { createCipheriv, createDecipheriv, createHash, randomBytes, randomInt, timingSafeEqual } from 'node:crypto'

/**
 * Encryption of customers' papers. Only AES-256-GCM from Node, with a fresh random nonce each time.
 * Every value is tied to its place ("context"), so a sealed value copied to another row does not open there.
 */
export type DocumentKey = { id: string; bytes: Buffer }
export type KeyRing = { current: DocumentKey; all: Map<string, DocumentKey> }

const KEY = /^([a-z0-9]{1,16}):([0-9a-f]{64})$/i

/**
 * DOCUMENTS_KEY=<id>:<64 hex characters>. After a change the former ones stay readable through DOCUMENTS_KEY_OLD
 * (comma separated) until everything has been sealed again. Null when the key is missing or malformed.
 */
export function readKeyRing(env: Record<string, string | undefined> = process.env): KeyRing | null {
  const parse = (text: string): DocumentKey | null => {
    const m = KEY.exec(text.trim())
    return m ? { id: m[1]!.toLowerCase(), bytes: Buffer.from(m[2]!, 'hex') } : null
  }
  const current = parse(env.DOCUMENTS_KEY ?? '')
  if (!current) return null
  const old = (env.DOCUMENTS_KEY_OLD ?? '').split(',').map(parse).filter((k): k is DocumentKey => !!k)
  // The current key comes last, so that an old one with the same id cannot take its place.
  return { current, all: new Map([...old, current].map((k) => [k.id, k])) }
}

/** The papers live on this server's disk, so hosts without one (Vercel) cannot offer them. */
export const documentsReady = (): boolean => !!readKeyRing() && !process.env.VERCEL

export function keyRing(): KeyRing {
  const ring = readKeyRing()
  if (!ring) throw new Error('DOCUMENTS_KEY is missing or not in the form k1:<64 hex characters>')
  return ring
}

const NONCE = 12
const TAG = 16

export function encrypt(key: Buffer, plain: Buffer, context: string): Buffer {
  const nonce = randomBytes(NONCE)
  const cipher = createCipheriv('aes-256-gcm', key, nonce, { authTagLength: TAG })
  cipher.setAAD(Buffer.from(context))
  return Buffer.concat([nonce, cipher.update(plain), cipher.final(), cipher.getAuthTag()])
}

/** Throws when the key or the context is wrong, or when a single bit was changed. */
export function decrypt(key: Buffer, sealed: Buffer, context: string): Buffer {
  if (sealed.length < NONCE + TAG) throw new Error('Sealed value is too short')
  const decipher = createDecipheriv('aes-256-gcm', key, sealed.subarray(0, NONCE), { authTagLength: TAG })
  decipher.setAAD(Buffer.from(context))
  decipher.setAuthTag(sealed.subarray(sealed.length - TAG))
  return Buffer.concat([decipher.update(sealed.subarray(NONCE, sealed.length - TAG)), decipher.final()])
}

const PREFIX = 'v1'

/** A short value for a database column: v1.<key id>.<base64url>. */
export const seal = (value: string | Buffer, context: string, ring: KeyRing = keyRing()): string =>
  [PREFIX, ring.current.id, encrypt(ring.current.bytes, Buffer.from(value as string), context).toString('base64url')].join('.')

export function unsealBytes(sealed: string, context: string, ring: KeyRing = keyRing()): Buffer {
  const [version, id, body] = sealed.split('.')
  const key = version === PREFIX && id && body ? ring.all.get(id) : undefined
  if (!key) throw new Error(`No documents key with the id "${id}"`)
  return decrypt(key.bytes, Buffer.from(body!, 'base64url'), context)
}

export const unseal = (sealed: string, context: string, ring?: KeyRing): string => unsealBytes(sealed, context, ring).toString('utf8')

export const sealedWith = (keyId: string): string => `${PREFIX}.${keyId}.`

export const sha256 = (value: string): string => createHash('sha256').update(value).digest('hex')

/** Same time for any input, also when the lengths differ. */
export const sameText = (a: string, b: string): boolean =>
  timingSafeEqual(createHash('sha256').update(a).digest(), createHash('sha256').update(b).digest())

/** No 0, O, 1, I or L: these get mixed up when read out on the phone. */
export const ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ'

export const readableCode = (length: number): string =>
  Array.from({ length }, () => ALPHABET[randomInt(ALPHABET.length)]).join('')

/** How people type a code: small letters, spaces and dashes do not matter. */
export const plainCode = (typed: string): string => typed.toUpperCase().replace(/[^A-Z0-9]/g, '')

/** ABCD-EFGH */
export const grouped = (code: string): string => code.match(/.{1,4}/g)?.join('-') ?? code

/** 256 random bits for the part of a link after "#", and for cookies. */
export const randomSecret = (): string => randomBytes(32).toString('base64url')
