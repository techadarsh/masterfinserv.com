import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto'
import { mkdir, open, readdir, rename, stat, statfs, unlink } from 'node:fs/promises'
import path from 'node:path'
import { crc32 } from 'node:zlib'
import { unsealBytes } from './crypto'
import { context, sealIn } from './sealed'
import { sniff, SNIFF_BYTES, type FileKind } from './sniff'

/**
 * Encrypted files on the disk: 12 bytes nonce, the content, 16 bytes tag. A fresh AES-256 key for each file, kept in
 * the database wrapped by DOCUMENTS_KEY. Without both the file is noise, so deleting the row alone destroys it.
 */
const NONCE = 12
const TAG = 16

const folder = () => path.resolve(/* turbopackIgnore: true */ process.env.DOCUMENTS_DIR || 'private-documents')

const NAME = /^[0-9a-f]{32}$/
const pathOf = (name: string): string => {
  // Names come from the database only, but a path is never built from anything that does not look like one of ours.
  if (!NAME.test(name)) throw new Error('Not a stored file name')
  return path.join(folder(), name.slice(0, 2), name)
}
const fileContext = (name: string) => `file:${name}`

export class UploadError extends Error {
  constructor(readonly reason: 'too-big' | 'empty' | 'type' | 'space') {
    super(reason)
  }
}

/** Free space that must stay on the disk, which other sites on this server share. */
const SPARE_BYTES = 1024 * 1024 * 1024

/** `arriving`: bytes of other uploads that are still on their way. */
export async function hasSpace(arriving = 0): Promise<boolean> {
  await mkdir(folder(), { recursive: true, mode: 0o700 })
  const { bavail, bsize } = await statfs(folder())
  return bavail * bsize - arriving > SPARE_BYTES
}

export type Stored = { name: string; keyEnc: string; size: number; kind: FileKind }

/** Encrypts while the bytes arrive. Clear text never touches the disk, and a refused upload leaves nothing behind. */
export async function storeFile(body: AsyncIterable<Uint8Array>, maxBytes: number): Promise<Stored> {
  const name = randomBytes(16).toString('hex')
  const key = randomBytes(32)
  const nonce = randomBytes(NONCE)
  const target = pathOf(name)
  await mkdir(path.dirname(target), { recursive: true, mode: 0o700 })
  const part = `${target}.part`
  const file = await open(part, 'wx', 0o600)
  try {
    const cipher = createCipheriv('aes-256-gcm', key, nonce, { authTagLength: TAG })
    cipher.setAAD(Buffer.from(fileContext(name)))
    await file.writeFile(nonce)
    let size = 0
    let head = Buffer.alloc(0)
    let kind: FileKind | null = null
    for await (const chunk of body) {
      size += chunk.length
      if (size > maxBytes) throw new UploadError('too-big')
      if (head.length < SNIFF_BYTES) {
        head = Buffer.concat([head, chunk.subarray(0, SNIFF_BYTES - head.length)])
        if (head.length === SNIFF_BYTES && !(kind = sniff(head))) throw new UploadError('type')
      }
      await file.writeFile(cipher.update(chunk))
    }
    if (!size) throw new UploadError('empty')
    if (!kind) throw new UploadError('type') // shorter than any real document
    await file.writeFile(Buffer.concat([cipher.final(), cipher.getAuthTag()]))
    await file.sync()
    await file.close()
    await rename(part, target)
    return { name, keyEnc: sealIn('document_files', 'key_enc', name, key), size, kind }
  } catch (error) {
    await file.close().catch(() => {})
    await unlink(part).catch(() => {})
    if ((error as { code?: string }).code === 'ENOSPC') throw new UploadError('space')
    throw error
  }
}

type Sealed = { name: string; keyEnc: string }

/** Small pieces, so that many downloads at once fit in the memory. Ends with an error when the file was changed. */
async function* clearText({ name, keyEnc }: Sealed): AsyncGenerator<Buffer> {
  const key = unsealBytes(keyEnc, context('document_files', 'key_enc', name))
  const file = await open(pathOf(name))
  try {
    const end = (await file.stat()).size - TAG
    if (end <= NONCE) throw new Error('Stored file is too short')
    const [nonce, tag] = [Buffer.alloc(NONCE), Buffer.alloc(TAG)]
    await file.read(nonce, 0, NONCE, 0)
    await file.read(tag, 0, TAG, end)
    const decipher = createDecipheriv('aes-256-gcm', key, nonce, { authTagLength: TAG })
    decipher.setAAD(Buffer.from(fileContext(name)))
    decipher.setAuthTag(tag)
    for await (const chunk of file.createReadStream({ start: NONCE, end: end - 1, autoClose: false })) yield decipher.update(chunk as Buffer)
    decipher.final()
  } finally {
    await file.close()
  }
}

export type Content = { size: number; crc: number; read: () => AsyncGenerator<Buffer> }

/** Reads the whole file once to check it before the first byte leaves, so a changed file is never handed out in part. */
export async function openStored(file: Sealed): Promise<Content> {
  let size = 0
  let crc = 0
  for await (const part of clearText(file)) {
    size += part.length
    crc = crc32(part, crc)
  }
  return { size, crc, read: () => clearText(file) }
}

export async function removeStored(names: string[]): Promise<void> {
  for (const name of names)
    await unlink(pathOf(name)).catch((error: { code?: string }) => {
      // The sweep tries again. The row with the key is already gone, so the content is unreadable either way.
      if (error.code !== 'ENOENT') console.error('A stored file could not be deleted', error.code)
    })
}

/** Names on the disk that are older than `olderThan`, with leftovers of broken uploads. */
export async function listStored(olderThan: number): Promise<{ names: Set<string>; old: string[] }> {
  const names = new Set<string>()
  const old: string[] = []
  const list = (dir: string) => readdir(dir).catch((error: { code?: string }) => {
    if (error.code === 'ENOENT') return []
    throw error
  })
  for (const sub of await list(folder())) {
    if (!/^[0-9a-f]{2}$/.test(sub)) continue
    for (const entry of await list(path.join(folder(), sub))) {
      const name = entry.replace(/\.part$/, '')
      if (!NAME.test(name)) continue
      if (entry === name) names.add(name)
      const info = await stat(path.join(folder(), sub, entry)).catch(() => null)
      if (info && info.mtimeMs < olderThan) old.push(entry)
    }
  }
  return { names, old }
}

export async function removeLeftover(entry: string): Promise<void> {
  const name = entry.replace(/\.part$/, '')
  await unlink(entry === name ? pathOf(name) : `${pathOf(name)}.part`).catch((error: { code?: string }) => {
    if (error.code !== 'ENOENT') throw error
  })
}
