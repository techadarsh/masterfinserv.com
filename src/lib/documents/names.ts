import type { FileKind } from './sniff'

/** "Bank statement" becomes "Bank-statement": safe on every computer, and it never comes from the customer. */
export const safeName = (label: string): string =>
  label.normalize('NFKD').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'File'

/** PAN.pdf, or Bank-statement-1.pdf and Bank-statement-2.jpg when there are several. */
export function fileNames<T extends { type: string; kind: FileKind }>(files: T[], labelOf: (type: string) => string): { file: T; name: string }[] {
  const total = new Map<string, number>()
  const base = (f: T) => safeName(labelOf(f.type))
  for (const f of files) total.set(base(f), (total.get(base(f)) ?? 0) + 1)
  const used = new Map<string, number>()
  return files.map((file) => {
    const name = base(file)
    const n = (used.get(name) ?? 0) + 1
    used.set(name, n)
    return { file, name: `${name}${total.get(name)! > 1 ? `-${n}` : ''}.${file.kind}` }
  })
}
