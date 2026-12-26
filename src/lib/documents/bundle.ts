import { crc32 } from 'node:zlib'
import { describeDetails, type DetailSection } from './describe'
import { sentFiles, type Db, type FileRow, type RequestRow } from './db'
import type { Details } from './form'
import { fileNames } from './names'
import { detailsPdf } from './pdf'
import { openFrom } from './sealed'
import { KIND_LABEL, MIME } from './sniff'
import { openStored, type Content } from './store'
import { zip } from './zip'

/** What staff and banks get to see: only what the customer has sent, never a half-filled round. */
export type NamedFile = { file: FileRow; name: string; label: string }

export const readDetails = (r: RequestRow, column: 'details_enc' | 'draft_enc' = 'details_enc'): Details => {
  const sealed = column === 'details_enc' ? r.detailsEnc : r.draftEnc
  return sealed ? (JSON.parse(openFrom('document_requests', column, r.leadId, sealed)) as Details) : {}
}

export const sectionsOf = (r: RequestRow): DetailSection[] => describeDetails(readDetails(r))

export const passwordOf = (f: FileRow): string | null =>
  f.passwordEnc ? openFrom('document_files', 'password_enc', f.name, f.passwordEnc) : null

export async function namedFiles(db: Db, r: RequestRow): Promise<NamedFile[]> {
  const paper = (type: string) => r.papers.find((p) => p.key === type)
  return fileNames(await sentFiles(db, r), (type) => paper(type)?.fileName ?? type).map(({ file, name }) => ({ file, name, label: paper(file.type)?.label ?? file.type }))
}

export const mimeOf = (f: FileRow): string => MIME[f.kind]
export const contentOf = (f: FileRow): Promise<Content> => openStored(f)

export const pdfOf = (r: RequestRow, ref: string, files: NamedFile[]): Promise<Buffer> =>
  detailsPdf({ ref, sentAt: r.submittedAt, sections: sectionsOf(r), files: files.map((f) => ({ name: f.name, kind: KIND_LABEL[f.file.kind], password: passwordOf(f.file) })) })

/** Details.pdf and every file, one after the other. */
export async function* zipOf(r: RequestRow, ref: string, files: NamedFile[]): AsyncGenerator<Buffer> {
  async function* entries() {
    const pdf = await pdfOf(r, ref, files)
    yield { name: 'Details.pdf', size: pdf.length, crc: crc32(pdf), read: () => [pdf] }
    for (const f of files) yield { name: f.name, ...(await openStored(f.file)) }
  }
  yield* zip(entries())
}
