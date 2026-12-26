import { execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import http from 'node:http'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { expect, request, test, type APIRequestContext } from '@playwright/test'
import { codeFor, db, DETAILS, PAGE, pdfFile, pngFile, q, setUpApp, split, uploadTo } from '../support/documents'

/** docs/SECURE-DOCUMENTS.md, rule by rule, over HTTP. Needs DATABASE_URL and DOCUMENTS_DIR of the running server. */
const PASSWORD = 'e2e-only-password-1'
const run = Date.now()
const MARK = `Zuventra${run}`
type Who = 'admin' | 'editor' | 'staff' | 'mate'
const as = {} as Record<Who | 'anon', APIRequestContext>
const ids = {} as Record<Who, number>
const tokens = {} as Record<Who, string>
const keys = {} as Record<Who, string>
const leads: number[] = []
const cleanup: string[] = []
let baseURL = ''
let address = 0
const PHONE = '+91 90000 00081'
const TYPES = ['pan', 'aadhaar', 'salary-slip', 'bank-statement', 'address-proof']
const DIR = process.env.DOCUMENTS_DIR ?? 'private-documents'

test.describe.configure({ mode: 'serial' })

/** A fresh browser: no cookies, its own internet address. */
const visitor = (headers: Record<string, string> = {}) =>
  request.newContext({ baseURL, extraHTTPHeaders: { 'X-Forwarded-For': `198.51.100.${(address = (address % 250) + 1)}`, ...headers } })
const post = (api: APIRequestContext, url: string, data: object = {}) => api.post(url, { data, headers: PAGE })
const docs = (lead: number, rest = '') => `/api/leads/${lead}/documents${rest}`

async function newLead(holder: Who | null = 'staff'): Promise<number> {
  const res = await as.admin.post('/api/leads', { data: { name: `Docs lead ${run}`, phone: PHONE, assignedTo: holder && ids[holder] } })
  expect(res.status()).toBe(201)
  const { id } = (await res.json()).doc
  leads.push(id)
  return id
}
async function askFor(lead: number, papers = TYPES, who: Who = 'staff', more: object = {}) {
  expect((await post(as[who], docs(lead, '/ask'), { work: 'salaried', papers, ...more })).status()).toBe(200)
  const res = await post(as[who], docs(lead, '/customer'), { action: 'show' })
  expect(res.status()).toBe(200)
  return split((await res.json()).url)
}
async function openCustomer(link: { path: string; secret: string }, mobile = '9000000081') {
  const api = await visitor()
  const res = await post(api, `${link.path}/open`, { secret: link.secret, mobile })
  return { api, status: res.status(), res }
}
async function fill(api: APIRequestContext, page: string, types = TYPES, mark = MARK) {
  for (const [group, values] of Object.entries(DETAILS(mark))) expect((await post(api, `${page}/details`, { group, values })).status(), group).toBe(200)
  for (const type of types) expect((await uploadTo(api, page, type, `up-${type}-1`, pdfFile(`${type} ${mark}`), { name: `${mark}.pdf` })).status(), type).toBe(200)
}
async function sentLead(holder: Who = 'staff') {
  const lead = await newLead(holder)
  const link = await askFor(lead, TYPES, holder)
  const { api } = await openCustomer(link)
  await fill(api, link.path)
  expect((await post(api, `${link.path}/submit`, { agree: true })).status()).toBe(200)
  return { lead, link, api }
}
async function lenderAccess(lead: number, ref?: string, who: Who = 'staff') {
  const view = await (await as[who].get(docs(lead))).json()
  const wanted = ref ?? view.links[0].ref
  const link = split((await (await post(as[who], docs(lead, '/lender'), { action: 'show', ref: wanted })).json()).url)
  const { code } = await (await post(as[who], docs(lead, '/lender'), { action: 'code', ref: wanted })).json()
  return { ...link, code: code as string }
}
const officer = { name: 'Nina Officer', bank: 'Test Bank', email: 'nina@testbank.example' }
async function openLender(link: { path: string; secret: string; code: string }, more: object = {}) {
  const api = await visitor()
  const res = await post(api, `${link.path}/open`, { secret: link.secret, code: link.code, ...officer, ...more })
  return { api, status: res.status(), res }
}
const events = async (lead: number) => (await q('select event from document_log where lead_id = $1 order by id', lead)).map((r) => r.event)
const onDisk = () => (existsSync(DIR) ? readdirSync(DIR, { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).map((e) => path.join(e.parentPath, e.name)) : [])
const storedFor = async (lead: number) => (await q('select f.name from document_files f join document_requests r on r.id = f.request_id where r.lead_id = $1', lead)).map((r) => String(r.name))
const sweep = async () => {
  const res = await as.anon.get('/api/cron?task=documents', { headers: { Authorization: `Bearer ${process.env.CRON_SECRET}` } })
  expect(res.status()).toBe(200)
  return (await res.json()).documents
}

test.beforeAll(async ({ baseURL: base }) => {
  baseURL = base!
  await q("delete from enquiry_attempts where ip_hash like 'docs:%'")
  await q('delete from authenticators')
  await q("delete from document_sessions where kind = 'staff'")
  as.anon = await request.newContext({ baseURL })
  const login = async (who: Who, email: string, password: string) => {
    const { user, token } = await (await as.anon.post('/api/users/login', { data: { email, password } })).json()
    ids[who] = user.id
    tokens[who] = token
    as[who] = await visitor({ Authorization: `JWT ${token}` })
  }
  await login('admin', process.env.ADMIN_EMAIL!, process.env.ADMIN_PASSWORD!)
  for (const [who, role] of [['editor', 'editor'], ['staff', 'staff'], ['mate', 'staff']] as const) {
    const email = `docs-${who}-${run}@example.com`
    const res = await as.admin.post('/api/users', { data: { email, password: PASSWORD, name: `Docs ${who} ${run}`, role } })
    expect(res.status()).toBe(201)
    cleanup.push(`/api/users/${(await res.json()).doc.id}`)
    await login(who, email, PASSWORD)
  }
})

test.afterAll(async () => {
  for (const id of leads) await as.admin.delete(`/api/leads/${id}`)
  for (const url of cleanup.reverse()) await as.admin.delete(url)
  await q('delete from authenticators where user_id = $1', ids.admin)
  await db.end()
})

test('the authenticator: only the first admin sets it up freely', async () => {
  // Staff with only a password cannot register a phone, not even before anyone else has.
  expect((await as.staff.post('/api/users/authenticator/start', { data: {} })).status()).toBe(403)
  for (const who of ['anon', 'editor'] as const) expect((await as[who].get('/api/users/authenticator')).status(), who).toBe(403)
  expect(await (await as.admin.get('/api/users/authenticator')).json()).toEqual({ setUp: false, open: false, needsSetupCode: false })
  const { key, recovery } = await setUpApp(as.admin)
  keys.admin = key
  expect(recovery).toHaveLength(10)
  expect(await (await as.admin.get('/api/users/authenticator')).json()).toMatchObject({ setUp: true, open: true })

  // The same code again, and the same password on another computer.
  const second = await visitor({ Authorization: `JWT ${tokens.admin}` })
  expect((await second.post('/api/users/authenticator/verify', { data: { code: codeFor(key) } })).status()).toBe(422)
  expect((await second.post('/api/users/authenticator/start', { data: {} })).status()).toBe(403)
  expect((await second.post('/api/users/authenticator/verify', { data: { code: recovery[0] } })).status()).toBe(200)
  expect((await second.post('/api/users/authenticator/verify', { data: { code: recovery[0] } })).status()).toBe(422)
  expect((await second.post('/api/users/authenticator/verify', { data: { code: codeFor(key, 1) } })).status()).toBe(200)

  // An admin lets each colleague in with a code that works once.
  expect((await as.staff.post('/api/users/authenticator/reset', { data: { userId: ids.mate } })).status()).toBe(403)
  expect((await as.admin.post('/api/users/authenticator/reset', { data: { userId: ids.editor } })).status()).toBe(404)
  expect((await as.admin.post('/api/users/authenticator/reset', { data: { userId: ids.admin } })).status()).toBe(400)
  for (const who of ['staff', 'mate'] as const) {
    const { code } = await (await as.admin.post('/api/users/authenticator/reset', { data: { userId: ids[who] } })).json()
    expect((await as[who].post('/api/users/authenticator/start', { data: { setupCode: '2222-2222-2222' } })).status()).toBe(422)
    keys[who] = (await setUpApp(as[who], code)).key
    expect((await (await visitor({ Authorization: `JWT ${tokens[who]}` })).post('/api/users/authenticator/start', { data: { setupCode: code } })).status()).toBe(422)
  }
})

test('a leaked admin password cannot become "the first" again', async () => {
  // A second admin login, made with the stolen password, puts the real admin out of the way.
  const email = `docs-thief-${run}@example.com`
  const { doc } = await (await as.admin.post('/api/users', { data: { email, password: PASSWORD, name: 'Thief', role: 'admin' } })).json()
  const { token } = await (await as.anon.post('/api/users/login', { data: { email, password: PASSWORD } })).json()
  const thief = await visitor({ Authorization: `JWT ${token}` })
  const setUp = async () => (await thief.post('/api/users/authenticator/start', { data: {} })).status()
  for (const [away, back] of [[{ active: false }, { active: true }], [{ role: 'staff' }, { role: 'admin' }]]) {
    expect((await thief.patch(`/api/users/${ids.admin}`, { data: away })).status()).toBe(200)
    const status = await setUp()
    expect((await thief.patch(`/api/users/${ids.admin}`, { data: back })).status()).toBe(200)
    expect(status, JSON.stringify(away)).toBe(403)
  }
  // Deleting a login takes the app's key away, and leaves the sign that the first set-up is over.
  const { code } = await (await as.admin.post('/api/users/authenticator/reset', { data: { userId: doc.id } })).json()
  await setUpApp(thief, code)
  expect((await as.admin.delete(`/api/users/${doc.id}`)).status()).toBe(200)
  const [row] = await q('select secret_enc, recovery_enc, confirmed_at from authenticators where user_id = $1', doc.id)
  expect(row).toMatchObject({ secret_enc: null, recovery_enc: null, confirmed_at: expect.any(Date) })
})

test('five wrong authenticator codes stop for 15 minutes', async () => {
  const other = await visitor({ Authorization: `JWT ${tokens.mate}` })
  await q('update authenticators set tries = 0 where user_id = $1', ids.mate)
  const answers = await Promise.all(Array.from({ length: 9 }, () => other.post('/api/users/authenticator/verify', { data: { code: '000000' } }).then((r) => r.status())))
  expect(answers.filter((s) => s === 422)).toHaveLength(5)
  expect(answers.filter((s) => s === 429)).toHaveLength(4)
  expect((await other.post('/api/users/authenticator/verify', { data: { code: codeFor(keys.mate, 1) } })).status()).toBe(429)
  await q("update authenticators set locked_until = now() - interval '1 second' where user_id = $1", ids.mate)
  expect((await other.post('/api/users/authenticator/verify', { data: { code: codeFor(keys.mate, 1) } })).status()).toBe(200)
})

test('the whole way: ask, fill in, send, hand to a bank', async () => {
  const lead = await newLead()
  const link = await askFor(lead)
  expect(link.ref).toMatch(/^MFS-[2-9A-HJ-NP-Z]{6}$/)
  expect(Buffer.from(link.secret, 'base64url')).toHaveLength(32)
  const { api, status, res } = await openCustomer(link, '+91-90000 00081')
  expect(status).toBe(200)
  const cookie = res.headers()['set-cookie']!
  expect(cookie).toMatch(new RegExp(`^mfs-documents=[\\w-]{43}; Path=${link.path}; Max-Age=14400; HttpOnly; SameSite=Strict`))
  expect((await res.json()).steps.map((s: { key: string }) => s.key)).toEqual(['details:about', 'details:contact', 'details:home', 'details:work', 'details:loan', ...TYPES.map((t) => `file:${t}`)])

  // Not yet complete.
  const early = await post(api, `${link.path}/submit`, { agree: true })
  expect(early.status()).toBe(422)
  expect((await early.json()).missing).toHaveLength(10)
  await fill(api, link.path)
  expect((await uploadTo(api, link.path, 'bank-statement', 'up-second-1', pngFile(), { name: 'x.pdf' })).status()).toBe(200)
  expect((await post(api, `${link.path}/submit`, { agree: false })).status()).toBe(422)
  expect((await post(api, `${link.path}/submit`, { agree: 'true' })).status()).toBe(422)

  // The customer's side says what is done and nothing else.
  const state = await (await api.get(`${link.path}/state`)).text()
  expect(state).not.toContain(MARK)
  expect(state).not.toContain('9000000081')

  // Pressed three times at once: one submission, one lender link.
  const sent = await Promise.all([1, 2, 3].map(() => post(api, `${link.path}/submit`, { agree: true })))
  expect(sent.map((r) => r.status())).toEqual([200, 200, 200])
  expect((await events(lead)).filter((e) => e === 'sent' || e === 'lender_link')).toEqual(['sent', 'lender_link'])
  expect((await (await as.staff.get(`/api/leads/${lead}`)).json()).stage).toBe('documents')

  const bank = await lenderAccess(lead)
  expect(bank.code).toMatch(/^[2-9A-HJ-NP-Z]{4}-[2-9A-HJ-NP-Z]{4}$/)
  const open = await openLender(bank, { code: bank.code.toLowerCase().replace('-', ' ') })
  expect(open.status).toBe(200)
  const page = await (await open.api.get(bank.path)).text()
  for (const text of [`Asha ${MARK}`, 'PAN.pdf', 'Bank-statement-1.pdf', 'Bank-statement-2.png', '15,00,000']) expect(page).toContain(text)
  const file = await open.api.get(`${bank.path}/${page.match(/files\/\d+/)![0]}`)
  expect(file.headers()).toMatchObject({
    'content-type': 'application/pdf', 'content-disposition': 'attachment; filename="PAN.pdf"', 'x-content-type-options': 'nosniff',
    'content-security-policy': "sandbox; default-src 'none'; frame-ancestors 'none'",
    'x-accel-buffering': 'no',
  })
  expect(file.headers()['cache-control']).toContain('no-store')
  // The bank gets exactly the bytes that the customer sent.
  expect((await file.body()).equals(pdfFile(`pan ${MARK}`))).toBe(true)
  const pdf = await open.api.get(`${bank.path}/details.pdf`)
  expect((await pdf.body()).subarray(0, 5).toString()).toBe('%PDF-')

  const zip = path.join(mkdtempSync(path.join(tmpdir(), 'mfs-')), 'all.zip')
  writeFileSync(zip, await (await open.api.get(`${bank.path}/all.zip`)).body())
  const names = execFileSync('unzip', ['-Z1', zip]).toString().trim().split('\n')
  expect(names).toEqual(['Details.pdf', 'PAN.pdf', 'Aadhaar.pdf', 'Salary-slip.pdf', 'Bank-statement-1.pdf', 'Bank-statement-2.png', 'Address-proof.pdf'])
  expect(execFileSync('unzip', ['-t', zip]).toString()).toContain('No errors')

  // After sending: closed for the customer, who sees only "sent".
  expect(await (await api.get(`${link.path}/state`)).json()).toEqual({ state: 'sent' })
  expect((await post(api, `${link.path}/details`, { group: 'loan', values: DETAILS().loan })).status()).toBe(409)
  expect((await uploadTo(api, link.path, 'pan', 'up-late-00', pdfFile('late'))).status()).toBe(409)
  expect((await openCustomer(link)).status).toBe(401)
  // The timeline names the bank officer and never holds a secret, a code or an answer.
  const view = JSON.stringify(await (await as.staff.get(docs(lead))).json())
  for (const text of ['Nina Officer', 'Test Bank', 'Downloaded']) expect(view).toContain(text)
  for (const secret of [link.secret, bank.secret, bank.code, bank.code.replace('-', ''), `Asha ${MARK}`]) expect(view).not.toContain(secret)
})

test('who may do what', async () => {
  const { lead } = await sentLead()
  const file = (await q('select f.id from document_files f join document_requests r on r.id = f.request_id where r.lead_id = $1 limit 1', lead))[0]!.id
  const ref = (await (await as.staff.get(docs(lead))).json()).links[0].ref
  const calls: [string, string, object?][] = [
    ['get', ''], ['post', '/ask', { papers: ['pan'] }], ['post', '/customer', { action: 'show' }], ['post', '/lender/new', { lender: 'Test Bank' }], ['post', '/lender', { action: 'show', ref }],
    ['post', '/lender', { action: 'code', ref }], ['post', '/lender/off', { ref }], ['get', '/details'], ['get', `/download/${file}`], ['get', '/download/all.zip'], ['get', '/download/details.pdf'], ['post', '/delete', { all: true }],
  ]
  // Nobody, an editor, and staff without this lead (mate has a working authenticator): nothing at all.
  for (const who of ['anon', 'editor', 'mate'] as const)
    for (const [method, url, data] of calls) {
      const res = method === 'get' ? await as[who].get(docs(lead, url)) : await post(as[who], docs(lead, url), data)
      expect(res.status(), `${who} ${method} ${url}`).toBe(403)
      expect(await res.text(), `${who} ${url}`).not.toContain(MARK)
    }
  // The right people, but without the authenticator code: progress yes, papers and bank links no.
  for (const who of ['staff', 'admin'] as const) {
    const noCode = await visitor({ Authorization: `JWT ${tokens[who]}` })
    expect((await noCode.get(docs(lead))).status()).toBe(200)
    for (const [method, url, data] of calls.filter(([, u]) => /^\/(lender\/new|lender$|details|download|delete)/.test(u))) {
      const res = method === 'get' ? await noCode.get(docs(lead, url)) : await post(noCode, docs(lead, url), data)
      expect(res.status(), `${who} without code ${url}`).toBe(403)
    }
  }
  // Staff may not delete or change the settings; an admin may.
  expect((await post(as.staff, docs(lead, '/delete'), { all: true })).status()).toBe(403)
  expect((await post(as.staff, docs(lead, '/delete'), { file })).status()).toBe(403)
  for (const who of ['anon', 'editor', 'staff', 'mate'] as const) {
    expect((await as[who].get('/api/globals/document-settings')).status(), who).toBe(403)
    expect((await as[who].post('/api/globals/document-settings', { data: { lenderDays: 30 } })).status(), who).toBe(403)
  }
  expect((await as.admin.get('/api/globals/document-settings')).status()).toBe(200)
  // The tables themselves are closed for everyone, admins included.
  for (const who of ['anon', 'editor', 'staff', 'admin'] as const)
    for (const table of ['document-requests', 'document-files', 'document-links', 'document-sessions', 'document-log', 'authenticators']) {
      expect((await as[who].get(`/api/${table}`)).status(), `${who} ${table}`).toBeGreaterThanOrEqual(403)
      expect((await as[who].delete(`/api/${table}/1`)).status(), `${who} ${table}`).toBeGreaterThanOrEqual(403)
    }
  // Right people, right code.
  for (const url of ['/details', `/download/${file}`, '/download/all.zip', '/download/details.pdf']) expect((await as.staff.get(docs(lead, url))).status(), url).toBe(200)
  // Staff cannot take a lead with papers from a colleague; an admin and the holder can hand it on.
  expect((await as.mate.patch(`/api/leads/${lead}`, { data: { assignedTo: ids.mate } })).status()).toBe(403)
  expect((await as.staff.patch(`/api/leads/${lead}`, { data: { assignedTo: ids.mate } })).status()).toBe(200)
  expect((await as.staff.get(docs(lead, '/details'))).status()).toBe(403)
  expect((await as.mate.get(docs(lead, '/details'))).status()).toBe(200)
  // One file, then everything.
  expect((await post(as.admin, docs(lead, '/delete'), { file })).status()).toBe(200)
  expect((await as.mate.get(docs(lead, `/download/${file}`))).status()).toBe(404)
  const names = await storedFor(lead)
  expect(names).toHaveLength(4)
  expect((await post(as.admin, docs(lead, '/delete'), { all: true })).status()).toBe(200)
  expect(onDisk().filter((f) => names.some((n) => f.includes(n)))).toEqual([])
  expect((await as.mate.get(docs(lead, '/details'))).status()).toBe(404)
})

test('the authenticator is asked again after 8 hours, and for each login', async () => {
  const { lead } = await sentLead()
  await q("update document_sessions set started_at = now() - interval '8 hours 1 minute' where kind = 'staff' and target_id = $1", ids.staff)
  const res = await as.staff.get(docs(lead, '/details'))
  expect([res.status(), (await res.json()).stepUp]).toEqual([403, true])
  // The cookie of one person does not open anything for another.
  const cookies = (await as.mate.storageState()).cookies.map((c) => `${c.name}=${c.value}`).join('; ')
  expect(cookies).toContain('mfs-authenticator=')
  expect((await (await visitor({ Authorization: `JWT ${tokens.staff}`, Cookie: cookies })).get(docs(lead, '/details'))).status()).toBe(403)
  await q('update authenticators set last_step = 0 where user_id = $1', ids.staff)
  expect((await as.staff.post('/api/users/authenticator/verify', { data: { code: codeFor(keys.staff) } })).status()).toBe(200)
  expect((await as.staff.get(docs(lead, '/details'))).status()).toBe(200)
})

test('a customer link locks after five wrong numbers, also when they come at once', async () => {
  const lead = await newLead()
  const link = await askFor(lead)
  const inside = await openCustomer(link)
  const wrong = await Promise.all(Array.from({ length: 12 }, () => openCustomer(link, '9111111111')))
  expect(new Set(wrong.map((w) => w.status))).toEqual(new Set([401]))
  expect((await events(lead)).filter((e) => e === 'customer_wrong')).toHaveLength(5)
  expect((await events(lead)).filter((e) => e === 'customer_locked')).toHaveLength(1)
  const right = await openCustomer(link)
  expect(right.status).toBe(401)
  // The customer who is already inside goes on.
  expect((await inside.api.get(`${link.path}/state`)).status()).toBe(200)
  expect((await (await as.staff.get(docs(lead))).json()).request.state).toBe('locked')
  expect((await post(as.staff, docs(lead, '/customer'), { action: 'unlock' })).status()).toBe(200)
  expect((await openCustomer(link)).status).toBe(200)
})

test('every failure gives the same answer in the same time', async () => {
  const make = async () => askFor(await newLead())
  const [good, expired, off, locked] = [await make(), await make(), await make(), await make()]
  await q("update document_requests set expires_at = now() - interval '1 second' where ref = $1", expired.ref)
  const offLead = (await q('select lead_id from document_requests where ref = $1', off.ref))[0]!.lead_id as number
  expect((await post(as.staff, docs(offLead, '/customer'), { action: 'off' })).status()).toBe(200)
  await q('update document_requests set tries = 5 where ref = $1', locked.ref)
  const answers: string[] = []
  const times: number[] = []
  for (const [link, mobile] of [
    [good, '9111111111'], [expired, '9000000081'], [off, '9000000081'], [locked, '9000000081'], [{ ...good, secret: 'x'.repeat(43) }, '9000000081'],
    [{ path: '/documents/MFS-222222', secret: good.secret }, '9000000081'], [good, ''], [{ ...good, secret: '' }, '9000000081'],
  ] as const) {
    const from = Date.now()
    const { status, res } = await openCustomer(link, mobile)
    times.push(Date.now() - from)
    answers.push(`${status} ${await res.text()} ${res.headers()['set-cookie'] ?? ''}`)
  }
  expect(new Set(answers).size).toBe(1)
  expect(Math.min(...times)).toBeGreaterThanOrEqual(690)
  expect(Math.max(...times) - Math.min(...times)).toBeLessThan(250)
  // The page itself says nothing either.
  const pages = await Promise.all([good.path, '/documents/MFS-222222'].map(async (p) => (await (await as.anon.get(p)).text()).replaceAll(p.split('/').pop()!, 'REF').replace(/nonce[^ >]*/g, '').length))
  expect(Math.abs(pages[0]! - pages[1]!)).toBeLessThan(200)
  // A switched-off link never works again; asking again makes another one.
  const next = await askFor(offLead)
  expect(next.ref).not.toBe(off.ref)
  expect((await openCustomer(off)).status).toBe(401)
  expect((await openCustomer(next)).status).toBe(200)
  // Extending brings an expired link back.
  const expiredLead = (await q('select lead_id from document_requests where ref = $1', expired.ref))[0]!.lead_id as number
  expect((await post(as.staff, docs(expiredLead, '/customer'), { action: 'extend' })).status()).toBe(200)
  expect((await openCustomer(expired)).status).toBe(200)
})

test('an address that tries too often has to wait', async () => {
  const api = await visitor({ 'X-Forwarded-For': '203.0.113.77' })
  const answers = await Promise.all(Array.from({ length: 45 }, () => post(api, '/documents/MFS-222222/open', { secret: 'x', mobile: '9000000081' }).then((r) => r.status())))
  expect(answers.filter((s) => s === 401)).toHaveLength(40)
  expect(answers.filter((s) => s === 429)).toHaveLength(5)
  expect((await post(api, '/lender/MFS-222222/open', { secret: 'x', code: 'ABCDEFGH', ...officer })).status()).toBe(429)
})

test('sessions end after 30 minutes without use and after 4 hours in any case', async () => {
  const link = await askFor(await newLead())
  const age = (seen: string, started: string) =>
    q(`update document_sessions set seen_at = now() - interval '${seen}', started_at = now() - interval '${started}' where target_id = (select id from document_requests where ref = $1) and kind = 'customer'`, link.ref)
  const { api } = await openCustomer(link)
  await age('29 minutes', '3 hours')
  expect((await api.get(`${link.path}/state`)).status()).toBe(200)
  await age('31 minutes', '1 hour')
  expect((await api.get(`${link.path}/state`)).status()).toBe(401)
  const again = await openCustomer(link)
  await age('1 minute', '4 hours 1 minute')
  const late = await uploadTo(again.api, link.path, 'pan', 'up-late-01', pdfFile('late'))
  expect([late.status(), (await late.json()).closed]).toEqual([401, true])
  // Leaving ends it on the server too.
  const third = await openCustomer(link)
  const cookie = third.res.headers()['set-cookie']!.split(';')[0]!
  expect((await post(third.api, `${link.path}/leave`)).status()).toBe(200)
  expect((await (await visitor({ Cookie: cookie })).get(`${link.path}/state`)).status()).toBe(401)
})

test('a session opens its own link and nothing else', async () => {
  const [a, b] = [await askFor(await newLead()), await askFor(await newLead())]
  const mine = await openCustomer(a)
  const cookie = mine.res.headers()['set-cookie']!.split(';')[0]!
  const thief = await visitor({ Cookie: `${cookie}; ${cookie.replace('mfs-documents', 'mfs-lender')}` })
  expect((await thief.get(`${a.path}/state`)).status()).toBe(200)
  expect((await thief.get(`${b.path}/state`)).status()).toBe(401)
  expect((await thief.get(`/lender/${a.ref}/all.zip`, { maxRedirects: 0 })).status()).toBe(303)
  // Other websites cannot post here, with or without the header.
  for (const headers of [{}, { 'X-Requested-With': 'documents', Origin: 'https://evil.example' }] as Record<string, string>[])
    expect((await thief.post(`${a.path}/submit`, { data: { agree: true }, headers })).status()).toBe(403)
  expect((await thief.get(`${a.path}/files/1`)).status()).toBe(404)
})

test('files: only real PDFs and photos, within the limits', async () => {
  const lead = await newLead()
  const link = await askFor(lead)
  const { api } = await openCustomer(link)
  const send = (type: string, id: string, data: Buffer, more = {}) => uploadTo(api, link.path, type, id, data, more).then((r) => r.status())
  for (const [i, bad] of [
    Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'.padEnd(200)), Buffer.from('<!doctype html><script>alert(1)</script>'.padEnd(200)),
    Buffer.from('PK\u0003\u0004'.padEnd(200)), Buffer.concat([Buffer.from([0xd0, 0xcf, 0x11, 0xe0]), Buffer.alloc(100)]), Buffer.from('MZ'.padEnd(200)), Buffer.from('%PDF-1.4'),
  ].entries()) expect(await send('pan', `up-bad-0${i}`, bad, { name: 'PAN.pdf', headers: { 'Content-Type': 'application/pdf' } }), String(i)).toBe(415)
  expect(await send('pan', 'up-empty-0', Buffer.alloc(0))).toBe(422)
  const limit = 10 * 1024 * 1024
  expect(await send('pan', 'up-big-001', pdfFile('big', limit + 1))).toBe(413)
  // A sender that lies about the size, or does not say it, is stopped at the limit.
  const cookie = (await api.storageState()).cookies.map((c) => `${c.name}=${c.value}`).join('; ')
  const chunks = new ReadableStream({ start: (c) => { for (let i = 0; i < 12; i++) c.enqueue(new Uint8Array(pdfFile('big', 1024 * 1024))); c.close() } })
  const silent = await fetch(`${baseURL}${link.path}/files?type=pan&id=up-big-002`, { method: 'POST', body: chunks, headers: { ...PAGE, Cookie: cookie }, duplex: 'half' } as RequestInit)
  expect(silent.status).toBe(413)
  expect(await storedFor(lead)).toEqual([])
  expect(onDisk().filter((f) => f.endsWith('.part'))).toEqual([])

  expect(await send('pan', 'up-exact-1', pdfFile('exact', limit))).toBe(200)
  expect(await send('pan', 'up-photo-1', pngFile(), { name: '../../../etc/passwd' })).toBe(200)
  expect(await send('pan', 'up-third-1', pngFile())).toBe(409) // at most two for PAN
  for (const [type, id] of [['passport', 'up-type-01'], ['../pan', 'up-type-02'], ['pan', '../../x'], ['pan', 'short']]) expect(await send(type!, id!, pngFile()), type).toBe(400)
  // Lost answer: the same number again does not add a second file.
  expect(await send('aadhaar', 'up-again-1', pngFile())).toBe(200)
  const twice = await Promise.all([1, 2, 3].map(() => send('aadhaar', 'up-again-1', pngFile())))
  expect(twice).toEqual([200, 200, 200])
  expect((await storedFor(lead)).length).toBe(3)
  const many = await Promise.all(Array.from({ length: 6 }, (_, i) => send('salary-slip', 'up-race-01', pngFile()).then((s) => `${i}:${s}`)))
  expect(many.every((m) => m.endsWith(':200'))).toBe(true)
  expect((await storedFor(lead)).length).toBe(4)
  // Every stored name is ours, inside the folder, and there are no loose files.
  const names = await storedFor(lead)
  for (const n of names) expect(existsSync(path.join(DIR, n.slice(0, 2), n)), n).toBe(true)
  // Removing takes it off the disk; a file of another person cannot be touched.
  const own = (await (await api.get(`${link.path}/state`)).json()).steps.find((s: { key: string }) => s.key === 'file:aadhaar').files[0].id
  const stranger = await openCustomer(await askFor(await newLead()))
  const strangerPath = (await stranger.api.storageState()).cookies[0]!.path
  await post(stranger.api, `${strangerPath}/files/${own}/remove`)
  expect((await storedFor(lead)).length).toBe(4)
  expect((await post(api, `${link.path}/files/${own}/remove`)).status()).toBe(200)
  expect((await storedFor(lead)).length).toBe(3)
  expect(onDisk().filter((f) => names.some((n) => f.includes(n)))).toHaveLength(3)
})

test('one link cannot fill the disk with files that never finish', async () => {
  const link = await askFor(await newLead())
  const { api } = await openCustomer(link)
  const cookie = (await api.storageState()).cookies.map((c) => `${c.name}=${c.value}`).join('; ')
  const uploads = Array.from({ length: 12 }, (_, i) =>
    http.request(`${baseURL}${link.path}/files?type=bank-statement&id=up-slow-${i}-x`, { method: 'POST', agent: false, headers: { ...PAGE, Cookie: cookie } }))
  const answers = uploads.map((u) => new Promise<number>((resolve, reject) => {
    u.on('response', (r) => (r.resume(), resolve(r.statusCode!))).on('error', reject)
    u.write(pdfFile('slow'))
  }))
  // The refused ones answer at once, the others still wait for their end.
  const refused = await new Promise<number[]>((resolve) => {
    const seen: number[] = []
    for (const a of answers) void a.then((s) => seen.push(s) === 4 && resolve(seen))
  })
  expect(refused).toEqual([503, 503, 503, 503])
  for (const u of uploads) u.end()
  const all = await Promise.all(answers)
  expect(all.filter((s) => s === 200)).toHaveLength(6) // the limit of the bank statement
  expect(all.filter((s) => s === 409)).toHaveLength(2)
  expect(onDisk().filter((f) => f.endsWith('.part'))).toEqual([])
  // The places are free again.
  expect((await uploadTo(api, link.path, 'pan', 'up-after-1', pngFile())).status()).toBe(200)
})

test('path tricks lead nowhere', async () => {
  const { lead } = await sentLead()
  const bank = await lenderAccess(lead)
  const { api } = await openLender(bank)
  const other = await sentLead()
  const foreign = (await q('select f.id from document_files f join document_requests r on r.id = f.request_id where r.lead_id = $1 limit 1', other.lead))[0]!.id
  for (const rest of [`files/${foreign}`, 'files/0', 'files/-1', 'files/1e3', 'files/..%2f..%2f.env', 'files/%2e%2e%2f%2e%2e%2f.env', 'files/1/2', 'files', '..%2f..%2f.env', 'details.pdf%00', 'all.zip/x'])
    expect((await api.get(`${bank.path}/${rest}`)).status(), rest).toBeGreaterThanOrEqual(400)
  for (const what of ['..%2f..%2f.env', '%2e%2e%2f.env', String(foreign), '0', 'all.zip%00']) expect((await as.staff.get(docs(lead, `/download/${what}`))).status(), what).toBeGreaterThanOrEqual(400)
  for (const url of ['/documents/..%2f..%2f.env', '/lender/..%2f..%2f.env', '/private-documents/', '/api/media/file/..%2f..%2fprivate-documents']) {
    const res = await as.anon.get(url)
    expect(await res.text(), url).not.toContain('DOCUMENTS_KEY')
  }
})

test('lender links: code, lock, limit, switching off', async () => {
  const { lead } = await sentLead()
  const bank = await lenderAccess(lead)
  const wrong = await Promise.all(Array.from({ length: 9 }, () => openLender(bank, { code: 'ZZZZ-ZZZZ' })))
  expect(new Set(wrong.map((w) => w.status))).toEqual(new Set([401]))
  expect((await events(lead)).filter((e) => e === 'lender_wrong')).toHaveLength(5)
  expect((await openLender(bank)).status).toBe(401)
  expect((await (await as.staff.get(docs(lead))).json()).links[0].state).toBe('locked')
  // A new code opens it again; the old one is dead.
  expect((await post(as.staff, docs(lead, '/lender'), { action: 'newcode', ref: bank.ref })).status()).toBe(200)
  const fresh = await lenderAccess(lead)
  expect(fresh.code).not.toBe(bank.code)
  expect((await openLender(bank)).status).toBe(401)
  const inside = await openLender(fresh)
  expect(inside.status).toBe(200)
  for (const missing of [{ name: '' }, { bank: '' }, { email: 'nobody' }, { code: 'ABC' }]) expect((await openLender(fresh, missing)).status).toBe(422)

  // One bank's link does not touch the other's, and each is counted alone. The limit holds when many ask at once.
  const { ref } = await (await post(as.staff, docs(lead, '/lender/new'), { lender: 'Second Bank', days: 3, maxDownloads: 2 })).json()
  const second = await lenderAccess(lead, ref)
  const other = await openLender(second)
  const got = await Promise.all(Array.from({ length: 6 }, () => other.api.get(`${second.path}/details.pdf`).then((r) => r.headers()['content-type'])))
  expect(got.filter((t) => t === 'application/pdf')).toHaveLength(2)
  expect((await inside.api.get(`${fresh.path}/details.pdf`)).headers()['content-type']).toBe('application/pdf')

  // Off at once, also for pages that are open. Needs no authenticator code.
  const noCode = await visitor({ Authorization: `JWT ${tokens.staff}` })
  expect((await post(noCode, docs(lead, '/lender/off'), { ref: fresh.ref })).status()).toBe(200)
  expect((await inside.api.get(`${fresh.path}/all.zip`, { maxRedirects: 0 })).status()).toBe(303)
  expect(await (await inside.api.get(fresh.path)).text()).not.toContain(MARK)
  expect((await openLender(fresh)).status).toBe(401)
  expect((await post(as.staff, docs(lead, '/lender'), { action: 'extend', ref: fresh.ref })).status()).toBe(409)
  expect((await other.api.get(second.path)).status()).toBe(200)
  // Expired, extended.
  await q("update document_links set expires_at = now() - interval '1 second' where ref = $1", second.ref)
  expect((await other.api.get(`${second.path}/files/1`, { maxRedirects: 0 })).status()).toBe(303)
  expect((await openLender(second)).status).toBe(401)
  expect((await post(as.staff, docs(lead, '/lender'), { action: 'extend', ref: second.ref, days: 500 })).status()).toBe(200)
  const until = new Date((await q('select expires_at from document_links where ref = $1', second.ref))[0]!.expires_at as string)
  expect((until.getTime() - Date.now()) / 86400_000).toBeLessThanOrEqual(30)
  expect((await openLender(second)).status).toBe(200)
  // A link of another lead cannot be reached through this one.
  const stranger = await sentLead()
  expect((await post(as.staff, docs(stranger.lead, '/lender'), { action: 'code', ref: second.ref })).status()).toBe(404)
})

test('missing papers: the link opens again, the bank sees nothing half done', async () => {
  const { lead, link } = await sentLead()
  const bank = await openLender(await lenderAccess(lead))
  const page = async () => (await (await bank.api.get((await bank.api.storageState()).cookies[0]!.path)).text())
  const again = await askFor(lead, ['bank-statement'], 'staff', { details: ['loan'], extra: 'Rent agreement', note: 'June is missing' })
  expect(again).toEqual(link) // the same link, so an old message still works
  const { api, res } = await openCustomer(again)
  const view = await res.json()
  expect(view).toMatchObject({ state: 'open', again: true, note: 'June is missing' })
  expect(view.steps.map((s: { key: string }) => s.key)).toEqual(['details:loan', 'file:bank-statement', 'file:rent-agreement'])
  const old = view.steps[1].files[0]
  expect(old.earlier).toBe(true)
  // What was sent before cannot be removed, only replaced.
  await post(api, `${link.path}/files/${old.id}/remove`)
  expect((await uploadTo(api, link.path, 'bank-statement', 'up-new-001', pdfFile('new one'), { replaces: old.id })).status()).toBe(200)
  expect((await uploadTo(api, link.path, 'bank-statement', 'up-new-002', pdfFile('new two'), { replaces: old.id })).status()).toBe(400)
  expect((await uploadTo(api, link.path, 'rent-agreement', 'up-new-003', pdfFile('rent'))).status()).toBe(200)
  expect(await page()).not.toContain('Rent-agreement')
  expect((await post(api, `${link.path}/submit`, { agree: true })).status()).toBe(422)
  expect((await post(api, `${link.path}/details`, { group: 'about', values: DETAILS().about })).status()).toBe(400) // was not asked for
  expect((await post(api, `${link.path}/details`, { group: 'loan', values: { amount: '20 lakh', tenureYears: '4' } })).status()).toBe(200)
  expect(await page()).toContain('15,00,000')
  expect((await post(api, `${link.path}/submit`, { agree: true })).status()).toBe(200)
  const now = await page()
  for (const text of ['Rent-agreement.pdf', '20,00,000', `Asha ${MARK}`]) expect(now).toContain(text)
  expect(await storedFor(lead)).toHaveLength(6)
  expect((await q('select count(*) as n from document_links where lead_id = $1', lead))[0]!.n).toBe('1')
})

test('nothing readable in the database, on the disk or in the log', async () => {
  const secretName = `Quillon${run}`
  const lead = await newLead()
  const link = await askFor(lead)
  const { api } = await openCustomer(link)
  await fill(api, link.path, TYPES, secretName)
  const file = (await (await api.get(`${link.path}/state`)).json()).steps.find((s: { key: string }) => s.key === 'file:pan').files[0].id
  expect((await post(api, `${link.path}/files/${file}/password`, { password: `Pw-${secretName}` })).status()).toBe(200)
  await post(api, `${link.path}/submit`, { agree: true })
  const bank = await lenderAccess(lead)
  const inside = await openLender(bank, { name: `Officer ${secretName}` })
  expect(await (await inside.api.get(bank.path)).text()).toContain(`Pw-${secretName}`)
  await inside.api.get(`${bank.path}/all.zip`)

  const url = new URL(process.env.DATABASE_URL!)
  const dump = execFileSync('pg_dump', ['--no-owner', process.env.DATABASE_URL!], { maxBuffer: 1 << 30, env: { ...process.env, PGPASSWORD: url.password } }).toString('latin1')
  expect(dump).toContain(link.ref) // the dump is the right one
  for (const text of [secretName, link.secret, bank.secret, bank.code, bank.code.replace('-', ''), '12 Quillon', keys.admin.replace(/ /g, '')]) expect(dump.includes(text), text).toBe(false)
  for (const f of onDisk()) {
    const raw = readFileSync(f)
    for (const text of [secretName, '%PDF-1', 'endobj', '\x89PNG\r\n', 'xref\n']) expect(raw.includes(text, 0, 'latin1'), f).toBe(false)
  }
})

test('the log can only grow', async () => {
  const id = (await q('select max(id) as id from document_log'))[0]!.id
  await expect(q("update document_log set event = 'sent' where id = $1", id)).rejects.toThrow()
  await expect(q('delete from document_log where id = $1', id)).rejects.toThrow()
  await expect(q('truncate document_log')).rejects.toThrow()
})

test('everything goes when the lead is deleted or the permission is taken back', async () => {
  for (const end of ['delete', 'withdraw'] as const) {
    const { lead, api, link } = await sentLead()
    const bank = await lenderAccess(lead)
    const inside = await openLender(bank)
    const names = await storedFor(lead)
    expect(names).toHaveLength(5)
    if (end === 'delete') expect((await as.admin.delete(`/api/leads/${lead}`)).status()).toBe(200)
    else expect((await as.admin.patch(`/api/leads/${lead}`, { data: { consent: { withdrawnAt: new Date().toISOString() } } })).status()).toBe(200)
    expect(onDisk().filter((f) => names.some((n) => f.includes(n))), end).toEqual([])
    for (const table of ['document_requests', 'document_links']) expect(await q(`select 1 from ${table} where lead_id = $1`, lead), table).toEqual([])
    expect((await inside.api.get(`${bank.path}/all.zip`, { maxRedirects: 0 })).status()).toBe(303)
    expect((await openLender(bank)).status).toBe(401)
    expect((await api.get(`${link.path}/state`)).status()).toBe(401)
    expect(await q('select 1 from document_log where lead_id = $1 and (person_enc is not null or ip is not null) and event <> $2', lead, 'deleted')).toEqual([])
    expect((await events(lead)).at(-1)).toBe('deleted')
    if (end === 'withdraw') expect((await post(as.staff, docs(lead, '/ask'), { papers: ['pan'] })).status()).toBe(400)
  }
})

test('a file that arrives while the lead is deleted goes too', async () => {
  for (let i = 0; i < 8; i++) {
    const lead = await newLead()
    const link = await askFor(lead)
    const { api } = await openCustomer(link)
    const { id } = (await q('select id from document_requests where lead_id = $1', lead))[0]!
    const before = onDisk().length
    const uploads = Array.from({ length: 6 }, (_, k) => uploadTo(api, link.path, 'bank-statement', `up-wipe-${k}`, pngFile()))
    await new Promise((r) => setTimeout(r, i * 5))
    expect((await as.admin.delete(`/api/leads/${lead}`)).status()).toBe(200)
    await Promise.all(uploads)
    expect(await q('select 1 from document_files where request_id = $1', id)).toEqual([])
    expect(onDisk().length).toBe(before)
  }
  // Rows without a request, however they came about, go with the clean-up.
  await q("insert into document_files (request_id, upload_key, name, type, kind, size, round, key_enc) values (0, $1, $2, 'pan', 'pdf', 1, 1, 'x')", `0:${run}`, 'f'.repeat(32))
  await sweep()
  expect(await q('select 1 from document_files where request_id = 0')).toEqual([])
})

test('the clean-up keeps the promises of the privacy policy', async () => {
  const days = (table: string, column: string, n: number, lead: number) => q(`update ${table} set ${column} = now() - interval '${n} days' where lead_id = $1`, lead)
  const [finished, young, old, unfinished, reopened] = [await sentLead(), await sentLead(), await sentLead(), await newLead(), await sentLead()]
  for (const l of [finished.lead, young.lead]) expect((await as.staff.patch(`/api/leads/${l}`, { data: { stage: 'disbursed', disbursedAmount: 500000, disbursedOn: new Date().toISOString() } })).status()).toBe(200)
  await days('document_requests', 'finished_at', 91, finished.lead)
  await days('document_requests', 'finished_at', 89, young.lead)
  await days('document_requests', 'first_data_at', 181, old.lead)
  const link = await askFor(unfinished)
  await fill((await openCustomer(link)).api, link.path)
  await days('document_requests', 'active_at', 15, unfinished)
  // A second round that was started and never sent goes; what was sent before stays.
  const second = await askFor(reopened.lead, ['pan'])
  const { api } = await openCustomer(second)
  expect((await uploadTo(api, second.path, 'pan', 'up-round-2', pngFile())).status()).toBe(200)
  await days('document_requests', 'active_at', 15, reopened.lead)
  // A file without a row, as a crash in the middle of an upload would leave it.
  const loose = path.join(DIR, 'ab', `ab${'0'.repeat(30)}.part`)
  execFileSync('mkdir', ['-p', path.dirname(loose)])
  writeFileSync(loose, 'x')
  execFileSync('touch', ['-d', '7 hours ago', loose])

  expect(await sweep()).toMatchObject({ wiped: 3, failed: 0, leftovers: 1, missing: 0 })
  for (const l of [finished.lead, old.lead, unfinished]) expect(await storedFor(l)).toEqual([])
  expect(await storedFor(young.lead)).toHaveLength(5)
  expect(await storedFor(reopened.lead)).toHaveLength(5)
  expect((await q('select state from document_requests where lead_id = $1', reopened.lead))[0]!.state).toBe('sent')
  expect(existsSync(loose)).toBe(false)
  expect((await (await as.anon.get('/api/health')).json()).documents).toBe('ok')

  // A file that vanished from the disk is reported, without taking the site down.
  const [name] = await storedFor(young.lead)
  execFileSync('rm', [path.join(DIR, name!.slice(0, 2), name!)])
  expect(await sweep()).toMatchObject({ missing: 1 })
  const health = await as.anon.get('/api/health')
  expect([health.status(), (await health.json()).documents]).toEqual([200, 'attention'])
  await as.admin.delete(`/api/leads/${young.lead}`)
  expect(await sweep()).toMatchObject({ missing: 0 })
  expect((await as.anon.get('/api/cron?task=documents')).status()).toBe(401)
})

test('a broken publishing job does not stop the clean-up', async () => {
  await q("delete from payload_kv where key = 'documents-sweep'")
  const [job] = await q("insert into payload_jobs (input) values ('{}') returning id")
  await as.anon.get('/api/cron', { headers: { Authorization: `Bearer ${process.env.CRON_SECRET}` } })
  await q('delete from payload_jobs where id = $1', job!.id)
  expect(await q("select 1 from payload_kv where key = 'documents-sweep'")).toHaveLength(1)
})

test('the two pages talk to nobody else and are not found by search engines', async () => {
  for (const url of ['/documents/MFS-222222', '/lender/MFS-222222']) {
    const res = await as.anon.get(url)
    const h = res.headers()
    expect(h['x-robots-tag'], url).toContain('noindex')
    expect(h['referrer-policy'], url).toBe('no-referrer')
    expect(h['cache-control'], url).toContain('no-store')
    const csp = h['content-security-policy']!
    expect(csp, url).toContain("default-src 'none'")
    expect(csp.match(/script-src[^;]*/)![0], url).toMatch(/'nonce-[^']{20,}'/)
    expect(csp.match(/script-src[^;]*/)![0], url).not.toContain('unsafe')
    expect(csp, url).not.toContain('http')
    const outside = ((await res.text()).match(/(?:src|href)="https?:\/\/[^"]+"/g) ?? []).filter((l) => !/wa\.me|whatsapp/.test(l))
    expect(outside, url).toEqual([])
  }
  for (const url of ['/sitemap.xml', '/robots.txt']) expect(await (await as.anon.get(url)).text()).not.toMatch(/\/(documents|lender)\//)
})
