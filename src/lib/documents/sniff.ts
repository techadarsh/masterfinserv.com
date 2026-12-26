/**
 * What the file really is, from its first bytes. The name and the type that a browser claims are never used.
 * The customer's page runs the same check before it spends anyone's data; the server's answer is the one that counts.
 */
export type FileKind = 'pdf' | 'jpg' | 'png' | 'webp' | 'heic'

export const MIME: Record<FileKind, string> = {
  pdf: 'application/pdf', jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp', heic: 'image/heic',
}
export const KIND_LABEL: Record<FileKind, string> = { pdf: 'PDF', jpg: 'Photo', png: 'Picture', webp: 'Picture', heic: 'Photo' }

/** Enough to decide. */
export const SNIFF_BYTES = 64

const HEIC_BRANDS = ['heic', 'heix', 'heim', 'heis', 'hevc', 'hevx', 'hevm', 'hevs']

export function sniff(head: Uint8Array): FileKind | null {
  const text = String.fromCharCode(...head.subarray(0, SNIFF_BYTES))
  // Some banks put a byte order mark or an empty line in front. Anything else in front is refused: it could be a web page.
  if (/^(\u00ef\u00bb\u00bf)?[\r\n\t ]{0,8}%PDF-\d/.test(text)) return 'pdf'
  if (text.startsWith('\u00ff\u00d8\u00ff')) return 'jpg'
  if (text.startsWith('\u0089PNG\r\n\u001a\n')) return 'png'
  if (text.startsWith('RIFF') && text.slice(8, 12) === 'WEBP') return 'webp'
  if (text.slice(4, 8) === 'ftyp') {
    // iPhones write "heic", or "mif1" with "heic" in the list of compatible brands.
    const size = head[2]! * 256 + head[3]! // this box is always small
    const brands = [text.slice(8, 12), ...(text.slice(16, Math.min(size, SNIFF_BYTES)).match(/.{4}/gs) ?? [])]
    if (brands.some((b) => HEIC_BRANDS.includes(b))) return 'heic'
  }
  return null
}
