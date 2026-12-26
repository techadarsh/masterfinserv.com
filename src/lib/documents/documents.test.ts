import { execFileSync } from 'node:child_process'
import { mkdtempSync, readdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { crc32 } from 'node:zlib'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { DEFAULT_BUSINESS, DEFAULT_SALARIED, guessWork, toPapers } from './checklist'
import { ALPHABET, decrypt, documentsReady, encrypt, grouped, plainCode, randomSecret, readableCode, readKeyRing, sameText, seal, unseal, type KeyRing } from './crypto'
import type { LinkRow, RequestRow } from './db'
import { describeDetails } from './describe'
import { checkGroup, groupOf, isAadhaarNumber } from './form'
import { attachment, fromOurPage, readJson } from './http'
import { customerState, customerUrl, lenderState, lenderUrl, REF } from './links'
import { fileNames, safeName } from './names'
import { detailsPdf } from './pdf'
import { sealIn } from './sealed'
import { cookieFor } from './sessions'
import { sniff } from './sniff'
import { listStored, openStored, removeStored, storeFile } from './store'
import { base32, hotp, matchTotp, otpauthUrl, stepAt } from './totp'
import { zip, type Entry } from './zip'

const K1 = `k1:${'a1'.repeat(32)}`
const K2 = `k2:${'b2'.repeat(32)}`
const ring = (current: string, old?: string): KeyRing => readKeyRing({ DOCUMENTS_KEY: current, DOCUMENTS_KEY_OLD: old })!
const saved = { ...process.env }
const dir = mkdtempSync(path.join(tmpdir(), 'mfs-documents-'))
beforeAll(() => {
  Object.assign(process.env, { DOCUMENTS_KEY: K1, DOCUMENTS_DIR: dir, SITE_URL: 'https://example.com' })
})
afterAll(() => {
  process.env = saved
})
const drain = async (parts: AsyncIterable<Buffer>): Promise<Buffer> => {
  const all: Buffer[] = []
  for await (const p of parts) all.push(p)
  return Buffer.concat(all)
}
const has = (program: string): boolean => {
  try {
    execFileSync('which', [program])
    return true
  } catch {
    return false
  }
}

describe('encryption', () => {
  const key = Buffer.alloc(32, 7)
  it('opens with the right key and context only', () => {
    const sealed = encrypt(key, Buffer.from('Asha Verma'), 'a:1')
    expect(decrypt(key, sealed, 'a:1').toString()).toBe('Asha Verma')
    expect(() => decrypt(Buffer.alloc(32, 8), sealed, 'a:1')).toThrow()
    expect(() => decrypt(key, sealed, 'a:2')).toThrow()
  })
  it('refuses a value with any changed byte or a cut end', () => {
    const sealed = encrypt(key, Buffer.from('Asha Verma'), 'a:1')
    for (let i = 0; i < sealed.length; i++) {
      const bad = Buffer.from(sealed)
      bad[i]! ^= 1
      expect(() => decrypt(key, bad, 'a:1'), `byte ${i}`).toThrow()
    }
    for (const n of [0, 10, sealed.length - 1]) expect(() => decrypt(key, sealed.subarray(0, n), 'a:1')).toThrow()
  })
  it('never makes the same bytes twice and shows nothing of the text', () => {
    const [a, b] = [seal('Asha Verma', 'x', ring(K1)), seal('Asha Verma', 'x', ring(K1))]
    expect(a).not.toBe(b)
    expect(Buffer.from(a.split('.')[2]!, 'base64url').toString('latin1')).not.toContain('Asha')
  })
  it('reads old values after a key change, and nothing without the old key', () => {
    const old = seal('Asha', 'x', ring(K1))
    expect(unseal(old, 'x', ring(K2, K1))).toBe('Asha')
    expect(seal('Asha', 'x', ring(K2, K1))).toMatch(/^v1\.k2\./)
    expect(() => unseal(old, 'x', ring(K2))).toThrow(/k1/)
    expect(() => unseal(old, 'x', ring(`k1:${'c3'.repeat(32)}`))).toThrow()
    expect(ring(K1, `k1:${'c3'.repeat(32)}`).all.get('k1')!.bytes.toString('hex')).toBe('a1'.repeat(32))
  })
  it('is off without a well-formed key, and on hosts without a disk', () => {
    for (const bad of [undefined, '', 'k1', 'a1'.repeat(32), `k1:${'a1'.repeat(31)}`, `k1:${'zz'.repeat(32)}`]) expect(readKeyRing({ DOCUMENTS_KEY: bad })).toBeNull()
    expect(documentsReady()).toBe(true)
    process.env.VERCEL = '1'
    expect(documentsReady()).toBe(false)
    delete process.env.VERCEL
  })
  it('makes codes that are easy to read out', () => {
    expect(ALPHABET).not.toMatch(/[01OIL]/)
    expect(readableCode(8)).toMatch(/^[2-9A-HJ-NP-Z]{8}$/)
    expect(plainCode(' abcd-ef gh ')).toBe('ABCDEFGH')
    expect(grouped('ABCDEFGH')).toBe('ABCD-EFGH')
    expect(Buffer.from(randomSecret(), 'base64url')).toHaveLength(32)
    expect(sameText('a', 'a')).toBe(true)
    expect(sameText('a', 'ab')).toBe(false)
  })
})

describe('authenticator codes', () => {
  const secret = Buffer.from('12345678901234567890')
  it('matches the test values of RFC 4226 and RFC 6238', () => {
    expect(Array.from({ length: 10 }, (_, i) => hotp(secret, i))).toEqual(['755224', '287082', '359152', '969429', '338314', '254676', '287922', '162583', '399871', '520489'])
    for (const [seconds, code] of [[59, '94287082'], [1111111109, '07081804'], [1111111111, '14050471'], [1234567890, '89005924'], [2000000000, '69279037'], [20000000000, '65353130']] as const)
      expect(hotp(secret, stepAt(seconds * 1000), 8)).toBe(code)
  })
  it('allows one step of clock difference and each code once', () => {
    const now = 1_700_000_000_000
    const step = stepAt(now)
    for (const d of [-1, 0, 1]) expect(matchTotp(secret, hotp(secret, step + d), now)).toBe(step + d)
    for (const d of [-2, 2]) expect(matchTotp(secret, hotp(secret, step + d), now)).toBeNull()
    expect(matchTotp(secret, hotp(secret, step), now, step)).toBeNull()
    expect(matchTotp(secret, '', now)).toBeNull()
  })
  it('writes the key the way apps read it (RFC 4648)', () => {
    expect(['f', 'fo', 'foo', 'foob', 'fooba', 'foobar'].map((t) => base32(Buffer.from(t)))).toEqual(['MY', 'MZXQ', 'MZXW6', 'MZXW6YQ', 'MZXW6YTB', 'MZXW6YTBOI'])
    expect(otpauthUrl(secret, 'a@b.in', 'Master FinServ')).toBe('otpauth://totp/Master%20FinServ:a%40b.in?secret=GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ&issuer=Master%20FinServ&algorithm=SHA1&digits=6&period=30')
  })
})

const bytes = (text: string) => Buffer.concat([Buffer.from(text, 'latin1'), Buffer.alloc(80, 1)])
const box = (brand: string, more = '') => `\0\0\0${String.fromCharCode(16 + more.length)}ftyp${brand}\0\0\0\0${more}`

describe('kind of file', () => {
  it('knows the allowed kinds by their content', () => {
    for (const [text, kind] of [
      ['%PDF-1.7', 'pdf'], ['\u00ef\u00bb\u00bf%PDF-1.4', 'pdf'], ['\r\n%PDF-1.4', 'pdf'], ['\u00ff\u00d8\u00ff\u00e0', 'jpg'], ['\u0089PNG\r\n\u001a\n', 'png'],
      ['RIFF\u0001\u0002\u0003\u0004WEBP', 'webp'], [box('heic'), 'heic'], [box('mif1', 'mif1heic'), 'heic'],
    ] as const) expect(sniff(bytes(text)), text).toBe(kind)
  })
  it('refuses everything else, also when it pretends', () => {
    for (const text of [
      '<svg xmlns="http://www.w3.org/2000/svg">', '<html>', '<script>%PDF-1.7', 'PK\u0003\u0004', '\u00d0\u00cf\u0011\u00e0', 'GIF89a', 'MZ', '{\\rtf1', 'hello',
      'RIFF\u0001\u0002\u0003\u0004WAVE', box('isom', 'mp41'), box('avif', 'mif1'), '', 'x%PDF-1.7',
    ]) expect(sniff(bytes(text)), text).toBeNull()
    expect(sniff(new Uint8Array())).toBeNull()
  })
})

describe('stored files', () => {
  async function* body(...parts: Buffer[]) {
    yield* parts
  }
  const pdf = Buffer.concat([Buffer.from('%PDF-1.7 Asha Verma '), Buffer.alloc(200_000, 'statement ')])
  const onDisk = () => readdirSync(dir, { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).map((e) => path.join(e.parentPath, e.name))

  it('gives back the same bytes, keeps no clear text, and notices a changed file', async () => {
    const file = await storeFile(body(pdf.subarray(0, 10), pdf.subarray(10, 50_000), pdf.subarray(50_000)), 1e6)
    expect(file).toMatchObject({ size: pdf.length, kind: 'pdf' })
    const content = await openStored(file)
    expect(content).toMatchObject({ size: pdf.length, crc: crc32(pdf) })
    expect((await drain(content.read())).equals(pdf)).toBe(true)
    const [disk] = onDisk()
    const raw = readFileSync(disk!)
    expect(raw.length).toBe(pdf.length + 28)
    // Long pieces: three letters also turn up by chance in this much random data.
    for (const text of ['%PDF-1.7', 'Asha Verma', 'statement']) expect(raw.includes(text)).toBe(false)
    raw[raw.length - 40]! ^= 1
    writeFileSync(disk!, raw)
    await expect(openStored(file)).rejects.toThrow()
    writeFileSync(disk!, raw.subarray(0, 28))
    await expect(openStored(file)).rejects.toThrow()
    await removeStored([file.name])
    expect(onDisk()).toEqual([])
  })
  it('notices when the files of two people are swapped, on the disk or in the database', async () => {
    const [a, b] = [await storeFile(body(pdf), 1e6), await storeFile(body(pdf), 1e6)]
    const [atA, atB] = [a, b].map((f) => path.join(dir, f.name.slice(0, 2), f.name))
    await expect(openStored({ name: a.name, keyEnc: b.keyEnc })).rejects.toThrow()
    renameSync(atB!, atA!)
    await expect(openStored(a)).rejects.toThrow()
    await removeStored([a.name])
  })
  it('leaves nothing behind when a file is refused', async () => {
    await expect(storeFile(body(pdf), 1000)).rejects.toMatchObject({ reason: 'too-big' })
    await expect(storeFile(body(), 1000)).rejects.toMatchObject({ reason: 'empty' })
    await expect(storeFile(body(Buffer.from('%PDF-1.7')), 1000)).rejects.toMatchObject({ reason: 'type' })
    await expect(storeFile(body(bytes('<svg>')), 1000)).rejects.toMatchObject({ reason: 'type' })
    async function* broken() {
      yield pdf
      throw new Error('gone')
    }
    await expect(storeFile(broken(), 1e6)).rejects.toThrow('gone')
    expect(onDisk()).toEqual([])
    expect((await listStored(Date.now())).names.size).toBe(0)
  })
  it('never builds a path from a strange name', async () => {
    for (const name of ['../../etc/passwd', '..', '', 'a'.repeat(31), `${'a'.repeat(32)}/x`]) await expect(openStored({ name, keyEnc: sealIn('document_files', 'key_enc', name, Buffer.alloc(32)) })).rejects.toThrow('Not a stored')
  })
})

describe('names and ZIP', () => {
  it('names files after the paper, never after what the customer wrote', () => {
    const files = [{ type: 'pan', kind: 'pdf' as const }, { type: 'bank', kind: 'pdf' as const }, { type: 'bank', kind: 'jpg' as const }]
    expect(fileNames(files, (t) => ({ pan: 'PAN', bank: 'Bank statement' })[t]!).map((f) => f.name)).toEqual(['PAN.pdf', 'Bank-statement-1.pdf', 'Bank-statement-2.jpg'])
    expect(safeName('../../x"; <y>')).toBe('x-y')
    expect(safeName('हिन्दी')).toBe('File')
    expect(safeName('Con\r\nSet-Cookie: a')).toBe('Con-Set-Cookie-a')
  })
  it.runIf(has('unzip'))('makes a ZIP that other programs open', async () => {
    const entry = (name: string, ...parts: Buffer[]): Entry => ({ name, size: Buffer.concat(parts).length, crc: crc32(Buffer.concat(parts)), read: () => parts })
    const all = await drain(zip([entry('PAN.pdf', Buffer.from('o'), Buffer.from('ne')), entry('Leer.txt'), entry('Big.bin', Buffer.alloc(300_000, 5))], new Date('2026-08-15T06:30:00Z')))
    const file = path.join(mkdtempSync(path.join(tmpdir(), 'mfs-zip-')), 'a.zip')
    writeFileSync(file, all)
    expect(execFileSync('unzip', ['-t', file]).toString()).toContain('No errors detected')
    expect(execFileSync('unzip', ['-p', file, 'PAN.pdf']).toString()).toBe('one')
    expect(execFileSync('unzip', ['-l', file]).toString()).toMatch(/2026-08-15 12:00\s+PAN\.pdf/)
  })
})

describe('details', () => {
  const now = new Date('2026-08-15T06:30:00Z')
  const home = { residence: 'Rented', currentAddress: '12 Test Street\nIndore', currentPin: '452 001', sinceMonth: 'May', sinceYear: '2019', cityYears: '7', permanentSame: 'yes', permanentAddress: 'ignored' }
  it('cleans good answers and leaves out what was not asked', () => {
    expect(checkGroup(groupOf('home')!, home, now)).toEqual({ values: { residence: 'Rented', currentAddress: '12 Test Street\nIndore', currentPin: '452001', sinceMonth: 'May', sinceYear: '2019', cityYears: '7', permanentSame: 'yes' }, errors: {} })
    expect(checkGroup(groupOf('loan')!, { amount: '99999', tenureYears: '5' }).errors.amount).toBe('Loans start at ₹1 lakh.')
    expect(checkGroup(groupOf('loan')!, { amount: '5 lakh', tenureYears: '5' }).values).toEqual({ amount: '500000', tenureYears: '5' })
  })
  it('explains what is wrong', () => {
    const { errors } = checkGroup(groupOf('home')!, { ...home, residence: 'Castle', currentPin: '012345', sinceYear: '2030', permanentSame: '' , permanentAddress: '' }, now)
    expect(Object.keys(errors).sort()).toEqual(['currentPin', 'permanentAddress', 'residence', 'sinceYear'])
    expect(checkGroup(groupOf('work')!, { currentWorkYears: '5', totalWorkYears: '3', officeAddress: '1 Test Road, Pune', officePin: '411001' }).errors).toHaveProperty('totalWorkYears')
    expect(Object.keys(checkGroup(groupOf('about')!, { fullName: { $ne: 1 }, fatherName: 5 } as never).errors)).toContain('fullName')
  })
  it('never takes an Aadhaar number as text', () => {
    // 2341 2341 2346 is the example number that UIDAI's test pages use.
    expect(isAadhaarNumber('234123412346')).toBe(true)
    expect(isAadhaarNumber('234123412347')).toBe(false)
    for (const text of ['Flat 2, 2341 2341 2346, Pune', 'near 234123412346', '2341-2341-2346 Pune road'])
      expect(checkGroup(groupOf('home')!, { ...home, currentAddress: text }, now).errors).toHaveProperty('currentAddress')
  })
  it('takes Hindi, and refuses letters the PDF cannot show', () => {
    const about = { fullName: 'आशा वर्मा', fatherName: 'Ram Verma', motherName: "Sita D'Souza", maritalStatus: 'Single', qualification: 'Graduate' }
    expect(checkGroup(groupOf('about')!, about).errors).toEqual({})
    expect(checkGroup(groupOf('about')!, { ...about, fullName: '張偉' }).errors).toHaveProperty('fullName')
  })
  it.runIf(has('pdftotext'))('prints names in Hindi and the rupee sign in the PDF', async () => {
    const sections = describeDetails({ about: { fullName: 'Asha Verma', fatherName: 'राम' }, loan: { amount: '500000', tenureYears: '5' } })
    const pdf = await detailsPdf({ ref: 'MFS-ABCDEF', sentAt: now, sections, files: [{ name: 'Bank-statement.pdf', kind: 'PDF', password: 'test-pw' }] })
    const file = path.join(mkdtempSync(path.join(tmpdir(), 'mfs-pdf-')), 'a.pdf')
    writeFileSync(file, pdf)
    const text = execFileSync('pdftotext', ['-layout', file, '-']).toString()
    for (const part of ['Asha Verma', 'राम', '₹', '5,00,000', 'MFS-ABCDEF', 'Bank-statement.pdf', 'test-pw', 'Master FinServ']) expect(text).toContain(part)
  })
})

describe('checklists', () => {
  it('has the papers of the contract, with a masked Aadhaar', () => {
    expect(toPapers(DEFAULT_SALARIED).map((p) => p.fileName)).toEqual(['PAN', 'Aadhaar', 'Salary-slip', 'Bank-statement', 'Address-proof'])
    expect(toPapers(DEFAULT_BUSINESS).map((p) => p.fileName)).toEqual(['PAN', 'Aadhaar', 'ITR', 'GST-or-registration', 'Bank-statement', 'Address-proof'])
    expect(toPapers(DEFAULT_SALARIED)[1]!.helpUrl).toMatch(/^https:\/\/myaadhaar\.uidai\.gov\.in\//)
    expect(toPapers([{ label: 'X', helpUrl: 'javascript:alert(1)', min: 9, max: 3 }])[0]).toMatchObject({ helpUrl: null, min: 3, max: 3 })
    expect([guessWork('Salaried'), guessWork('Business owner'), guessWork('Doctor'), guessWork(null)]).toEqual(['salaried', 'business', 'business', 'salaried'])
  })
})

describe('links', () => {
  const soon = new Date(Date.now() + 1000)
  const past = new Date(Date.now() - 1000)
  const request = (more: Partial<RequestRow>) => ({ leadId: 5, ref: 'MFS-ABCDEF', state: 'open', tries: 0, expiresAt: soon, ...more }) as RequestRow
  const link = (more: Partial<LinkRow>) => ({ ref: 'MFS-ABCDEF', state: 'on', tries: 0, expiresAt: soon, ...more }) as LinkRow
  it('puts the secret after the #, where no server sees it', () => {
    expect(customerUrl(request({ secretEnc: sealIn('document_requests', 'secret_enc', 5, 's3cret') }))).toBe('https://example.com/documents/MFS-ABCDEF#s3cret')
    expect(lenderUrl(link({ secretEnc: sealIn('document_links', 'secret_enc', 'MFS-ABCDEF', 's3cret') }))).toBe('https://example.com/lender/MFS-ABCDEF#s3cret')
    for (const bad of ['MFS-ABCDE', 'MFS-ABCDE0', 'mfs-abcdef', '../ABCDEF', 'MFS-ABCDEF/x']) expect(REF.test(bad), bad).toBe(false)
  })
  it('knows when a link ends', () => {
    expect(customerState(request({}))).toBe('waiting')
    expect(customerState(request({ expiresAt: past }))).toBe('expired')
    expect(customerState(request({ tries: 5 }))).toBe('locked')
    expect(customerState(request({ state: 'sent', expiresAt: past }))).toBe('sent')
    expect(customerState(request({ state: 'off', tries: 5 }))).toBe('off')
    expect([lenderState(link({})), lenderState(link({ expiresAt: past })), lenderState(link({ tries: 5 })), lenderState(link({ state: 'off' }))]).toEqual(['on', 'expired', 'locked', 'off'])
  })
  it('sends cookies that scripts and other sites cannot use', () => {
    expect(cookieFor('customer', 'abc', '/documents/MFS-ABCDEF')).toBe('mfs-documents=abc; Path=/documents/MFS-ABCDEF; Max-Age=14400; HttpOnly; SameSite=Strict; Secure')
    expect(cookieFor('lender', '', '/lender/MFS-ABCDEF')).toContain('Max-Age=0')
  })
  it('takes requests from our own pages only', async () => {
    const h = (more: Record<string, string>) => new Headers(more)
    expect(fromOurPage(h({ 'x-requested-with': 'documents', origin: 'https://example.com' }))).toBe(true)
    expect(fromOurPage(h({ 'x-requested-with': 'documents', origin: 'https://evil.example' }))).toBe(false)
    expect(fromOurPage(h({ 'x-requested-with': 'documents', origin: 'null' }))).toBe(false)
    expect(fromOurPage(h({ origin: 'https://example.com' }))).toBe(false)
    expect(await readJson(new Request('https://example.com', { method: 'POST', body: 'x'.repeat(40_000) }))).toEqual({})
    expect(await readJson(new Request('https://example.com', { method: 'POST', body: '[1]' }))).toEqual({})
    expect(await readJson(new Request('https://example.com', { method: 'POST', body: '{"name":"आशा"}' }))).toEqual({ name: 'आशा' })
    // Without a size in front, and without an end: it stops reading instead of filling the memory.
    let sent = 0
    const endless = new ReadableStream<Uint8Array>({ pull: (c) => c.enqueue(new Uint8Array((sent += 1024) && 1024)) })
    expect(await readJson(new Request('https://example.com', { method: 'POST', body: endless, duplex: 'half' } as RequestInit))).toEqual({})
    expect(sent).toBeLessThan(64 * 1024)
    expect(attachment('PAN.pdf', 'application/pdf')).toMatchObject({ 'Content-Disposition': 'attachment; filename="PAN.pdf"', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' })
  })
})
