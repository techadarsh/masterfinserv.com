import { createRequire } from 'node:module'
import { deflateSync, crc32 } from 'node:zlib'
import type { APIRequestContext, APIResponse } from '@playwright/test'
import { hotp, stepAt } from '../../src/lib/documents/totp'

/** Helpers for the document tests. All people, papers and numbers are invented. */
type Pool = { query: (text: string, values?: unknown[]) => Promise<{ rows: Record<string, unknown>[] }> }
const load = createRequire(createRequire(import.meta.url).resolve('@payloadcms/db-postgres'))
/** The tests turn the clock forward by moving dates in their own rows. Test files share this pool, so none of them closes it. */
export const db: Pool = new (load('pg').Pool)({ connectionString: process.env.DATABASE_URL, max: 2, allowExitOnIdle: true })
export const q = async (text: string, ...values: unknown[]) => (await db.query(text, values)).rows

export const PAGE = { 'X-Requested-With': 'documents' }

/** A real one-page PDF with this text, and more bytes at the end when a size is given. */
export function pdfFile(text: string, size = 0, encrypted = false): Buffer {
  const stream = `BT /F1 18 Tf 50 780 Td (${text}) Tj ET`
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
    `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ]
  let out = '%PDF-1.4\n'
  const at = objects.map((o, i) => {
    const start = out.length
    out += `${i + 1} 0 obj\n${o}\nendobj\n`
    return start
  })
  const xref = out.length
  out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${at.map((n) => `${String(n).padStart(10, '0')} 00000 n \n`).join('')}`
  out += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R ${encrypted ? '/Encrypt 9 0 R ' : ''}>>\nstartxref\n${xref}\n%%EOF\n`
  return Buffer.concat([Buffer.from(out, 'latin1'), Buffer.alloc(Math.max(0, size - out.length), ' ')])
}

export function pngFile(width = 40, height = 25): Buffer {
  const part = (type: string, data: Buffer) => {
    const body = Buffer.concat([Buffer.from(type), data])
    const [length, sum] = [Buffer.alloc(4), Buffer.alloc(4)]
    length.writeUInt32BE(data.length)
    sum.writeUInt32BE(crc32(body))
    return Buffer.concat([length, body, sum])
  }
  const head = Buffer.alloc(13)
  head.writeUInt32BE(width, 0)
  head.writeUInt32BE(height, 4)
  head.set([8, 2, 0, 0, 0], 8)
  const rows = Buffer.concat(Array.from({ length: height }, (_, y) => Buffer.from([0, ...Array(width).fill([200, 220 - y, 255]).flat()])))
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), part('IHDR', head), part('IDAT', deflateSync(rows)), part('IEND', Buffer.alloc(0))])
}

export const DETAILS = (marker = 'Zuventra') => ({
  about: { fullName: `Asha ${marker}`, fatherName: `Ram ${marker}`, motherName: `Sita ${marker}`, maritalStatus: 'Married', qualification: 'Graduate' },
  contact: { mobile: '9000000081', aadhaarSame: 'yes', personalEmail: 'asha.test@example.com' },
  home: { residence: 'Rented', currentAddress: `12 ${marker} Street, Indore`, currentPin: '452001', sinceMonth: 'May', sinceYear: '2019', cityYears: '7', permanentSame: 'yes' },
  work: { currentWorkYears: '3', currentWorkMonths: '4', totalWorkYears: '8', officeAddress: `${marker} Test Company, Indore`, officePin: '452010' },
  loan: { amount: '15 lakh', tenureYears: '5' },
})

export const codeFor = (key: string, shift = 0): string => hotp(fromBase32(key), stepAt(Date.now()) + shift)

export function fromBase32(text: string): Buffer {
  const bits = [...text.replace(/\s/g, '')].map((c) => 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'.indexOf(c).toString(2).padStart(5, '0')).join('')
  return Buffer.from((bits.match(/.{8}/g) ?? []).map((b) => parseInt(b, 2)))
}

/** Sets up the authenticator for this login and leaves it open. Returns the key and the recovery codes. */
export async function setUpApp(api: APIRequestContext, setupCode = ''): Promise<{ key: string; recovery: string[] }> {
  const start = await api.post('/api/users/authenticator/start', { data: { setupCode } })
  const { key } = await start.json()
  const done = await api.post('/api/users/authenticator/confirm', { data: { code: codeFor(key) } })
  return { key, recovery: (await done.json()).recovery }
}

export const split = (url: string) => {
  const u = new URL(url)
  return { path: u.pathname, ref: u.pathname.split('/').pop()!, secret: u.hash.slice(1) }
}

export const uploadTo = (api: APIRequestContext, page: string, type: string, id: string, data: Buffer, more: { name?: string; replaces?: number; headers?: Record<string, string> } = {}): Promise<APIResponse> =>
  api.post(`${page}/files?type=${type}&id=${id}${more.replaces ? `&replaces=${more.replaces}` : ''}`, {
    data, headers: { ...PAGE, 'Content-Type': 'application/octet-stream', 'X-File-Name': encodeURIComponent(more.name ?? 'scan.pdf'), ...more.headers },
  })
