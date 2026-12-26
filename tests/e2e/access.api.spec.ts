import { expect, request, test, type APIRequestContext } from '@playwright/test'

/** The roles table of docs/ARCHITECTURE.md, checked over HTTP against a running server. */
const PASSWORD = 'e2e-only-password-1'
const run = Date.now()
type Role = 'admin' | 'editor' | 'staff'
const as = {} as Record<Role | 'anon', APIRequestContext>
const ids = {} as Record<Role, number>
let leadId = 0
let productId = 0
const cleanup: string[] = []

test.describe.configure({ mode: 'serial' })

test.beforeAll(async ({ baseURL }) => {
  const login = async (email: string, password: string) => {
    const anon = await request.newContext({ baseURL })
    const res = await anon.post('/api/users/login', { data: { email, password } })
    expect(res.ok(), `login ${email}`).toBe(true)
    const { token, user } = await res.json()
    return { user, api: await request.newContext({ baseURL, extraHTTPHeaders: { Authorization: `JWT ${token}` } }) }
  }
  as.anon = await request.newContext({ baseURL })
  const admin = await login(process.env.ADMIN_EMAIL!, process.env.ADMIN_PASSWORD!)
  as.admin = admin.api
  ids.admin = admin.user.id
  for (const role of ['editor', 'staff'] as const) {
    const email = `e2e-${role}-${run}@example.com`
    const res = await as.admin.post('/api/users', { data: { email, password: PASSWORD, name: `E2E ${role}`, role } })
    expect(res.status()).toBe(201)
    ids[role] = (await res.json()).doc.id
    cleanup.push(`/api/users/${ids[role]}`)
    as[role] = (await login(email, PASSWORD)).api
  }
  const lead = await as.staff.post('/api/leads', { data: { name: '=HYPERLINK("http://x")', phone: '+91 90000 00002' } })
  expect(lead.status()).toBe(201)
  leadId = (await lead.json()).doc.id
  cleanup.push(`/api/leads/${leadId}`)
  productId = (await (await as.admin.get('/api/loan-products?limit=1')).json()).docs[0].id
})

test.afterAll(async () => {
  for (const url of cleanup.reverse()) await as.admin.delete(url)
})

const CONTENT = ['posts', 'categories', 'faqs', 'testimonials', 'team', 'pages', 'cities', 'media', 'offers', 'loan-products', 'lenders']
const GLOBALS = ['home-page', 'about-page', 'navigation', 'site-settings', 'enquiry-form', 'calculators', 'seo-settings', 'crm-settings']

test('anonymous visitors read nothing over REST', async () => {
  for (const slug of [...CONTENT, 'leads', 'users', 'enquiry-attempts', 'payload-kv', 'payload-jobs', 'payload-preferences', 'payload-locked-documents'])
    expect((await as.anon.get(`/api/${slug}`)).status(), slug).toBeGreaterThanOrEqual(400)
  for (const slug of GLOBALS) expect((await as.anon.get(`/api/globals/${slug}`)).status(), slug).toBe(403)
  for (const slug of ['posts', 'loan-products', 'pages']) expect((await as.anon.get(`/api/${slug}/versions`)).status(), slug).toBe(403)
  expect((await as.anon.get('/api/leads/export-csv')).status()).toBe(403)
})

test('anonymous visitors write nothing', async () => {
  expect((await as.anon.post('/api/leads', { data: { name: 'x y', phone: '9000000003' } })).status()).toBe(403)
  expect((await as.anon.post('/api/users', { data: { email: 'a@example.com', password: PASSWORD, name: 'x', role: 'admin' } })).status()).toBe(403)
  expect((await as.anon.post('/api/users/first-register', { data: { email: 'b@example.com', password: PASSWORD, name: 'x' } })).status()).toBe(403)
  expect((await as.anon.post('/api/globals/site-settings', { data: {} })).status()).toBe(403)
})

test('GraphQL and unauthenticated job runs are off', async () => {
  expect((await as.anon.post('/api/graphql', { data: { query: '{__typename}' } })).status()).toBe(404)
  expect((await as.anon.get('/api/graphql-playground')).status()).toBe(404)
  expect((await as.anon.get('/api/cron')).status()).toBe(401)
  expect((await as.anon.get('/api/cron', { headers: { Authorization: 'Bearer wrong' } })).status()).toBe(401)
  expect((await as.anon.get('/api/payload-jobs/run')).status()).toBe(401)
  const ok = await as.anon.get('/api/cron', { headers: { Authorization: `Bearer ${process.env.CRON_SECRET}` } })
  expect(ok.status()).toBe(200)
})

test('staff work with leads but not with content, settings, exports or deletes', async () => {
  expect((await as.staff.get(`/api/leads/${leadId}`)).status()).toBe(200)
  expect((await as.staff.patch(`/api/leads/${leadId}`, { data: { stage: 'contacted' } })).status()).toBe(200)
  expect((await as.staff.delete(`/api/leads/${leadId}`)).status()).toBe(403)
  expect((await as.staff.get('/api/leads/export-csv')).status()).toBe(403)
  expect((await as.staff.patch(`/api/loan-products/${productId}`, { data: { name: 'hacked' } })).status()).toBe(403)
  expect((await as.staff.post('/api/posts', { data: { title: 'x' } })).status()).toBe(403)
  expect((await as.staff.get('/api/posts')).status()).toBe(403)
  expect((await as.staff.get('/api/loan-products/versions')).status()).toBe(403)
  expect((await as.staff.get('/api/loan-products?limit=1')).status(), 'published loan types fill the lead dropdown').toBe(200)
  for (const slug of GLOBALS) {
    expect((await as.staff.post(`/api/globals/${slug}`, { data: {} })).status(), slug).toBe(403)
    expect((await as.staff.get(`/api/globals/${slug}`)).status(), slug).toBe(slug === 'crm-settings' ? 200 : 403)
  }
})

test('editor manages content, only reads settings, and never sees leads', async () => {
  const created = await as.editor.post('/api/faqs', { data: { question: `E2E ${run}?`, answer: 'Yes', group: 'general', _status: 'draft' } })
  expect(created.status()).toBe(201)
  expect((await as.editor.delete(`/api/faqs/${(await created.json()).doc.id}`)).status()).toBe(200)
  expect((await as.editor.get('/api/leads')).status()).toBe(403)
  expect((await as.editor.get(`/api/leads/${leadId}`)).status()).toBe(403)
  expect((await as.editor.get('/api/leads/export-csv')).status()).toBe(403)
  for (const slug of ['site-settings', 'enquiry-form', 'calculators', 'seo-settings']) {
    expect((await as.editor.get(`/api/globals/${slug}`)).status(), slug).toBe(200)
    expect((await as.editor.post(`/api/globals/${slug}`, { data: {} })).status(), slug).toBe(403)
  }
  expect((await as.editor.get('/api/globals/crm-settings')).status()).toBe(403)
})

test('nobody but an admin sees other logins or changes a role', async () => {
  for (const role of ['editor', 'staff'] as const) {
    const list = await (await as[role].get('/api/users')).json()
    expect(list.docs.map((u: { id: number }) => u.id)).toEqual([ids[role]])
    await as[role].patch(`/api/users/${ids[role]}`, { data: { role: 'admin', name: `Still ${role}` } })
    const me = await (await as.admin.get(`/api/users/${ids[role]}`)).json()
    expect(me).toMatchObject({ role, name: `Still ${role}` })
    expect((await as[role].patch(`/api/users/${ids.admin}`, { data: { name: 'x' } })).status()).toBeGreaterThanOrEqual(400)
  }
})

test('staff cannot forge history or consent, or rewrite notes', async () => {
  const url = `/api/leads/${leadId}`
  await as.staff.patch(url, { data: { notes: [{ text: 'called', author: 'Someone' }], activity: [], consent: { text: 'forged', marketing: true }, source: 'Referral' } })
  let lead = await (await as.staff.get(url)).json()
  expect(lead.notes).toMatchObject([{ text: 'called', author: 'Still staff' }])
  expect(lead.activity.length).toBeGreaterThanOrEqual(2)
  expect(lead.consent?.text ?? null).toBeNull()
  expect(lead).not.toHaveProperty('ipHash')
  await as.staff.patch(url, { data: { notes: [] } })
  lead = await (await as.staff.get(url)).json()
  expect(lead.notes).toHaveLength(1)
})

test('only an admin records that permission was withdrawn', async () => {
  const url = `/api/leads/${leadId}`
  const consent = { withdrawnAt: '2026-12-26T00:00:00.000Z' }
  expect((await (await as.staff.patch(url, { data: { consent } })).json()).doc.consent.withdrawnAt).toBeNull()
  expect((await (await as.admin.patch(url, { data: { consent } })).json()).doc.consent.withdrawnAt).toBe(consent.withdrawnAt)
})

test('pictures are not resized again for every made-up query', async () => {
  const size = (path: string) => as.anon.get(`/_next/image?url=${encodeURIComponent(path)}&w=640&q=75`)
  expect((await size('/images/icon-512.png')).status()).toBe(200)
  expect((await size('/images/icon-512.png?a=1')).status()).toBe(400)
})

test('admin exports leads and formulas are disarmed', async () => {
  const res = await as.admin.get('/api/leads/export-csv')
  expect(res.status()).toBe(200)
  expect(res.headers()['content-type']).toContain('text/csv')
  const text = await res.text()
  expect(text).toContain(`"'=HYPERLINK(""http://x"")"`)
  expect(text).toContain('9000000002')
  expect(text).not.toMatch(/(^|,)"?[=+@]/m)
})

test('rules that keep bad data out', async () => {
  const bad = async (path: string, data: object) => {
    const res = await as.admin.post(path, { data })
    if (res.status() === 201) cleanup.push(`${path}/${(await res.json()).doc.id}`)
    expect(res.status(), path).toBe(400)
    return JSON.stringify(await res.json())
  }
  expect(await bad('/api/loan-products', { name: `E2E ${run}`, shortDescription: 'x', rateMin: 20, rateMax: 10, ratesAsOf: '2026-01-01', _status: 'published' })).toContain('rateMax')
  expect(await bad('/api/offers', { title: `E2E ${run}`, summary: 'x', terms: 'x', startsAt: '2026-02-01', endsAt: '2026-01-01', _status: 'published' })).toContain('endsAt')
  expect(await bad('/api/testimonials', { name: `E2E ${run}`, quote: 'x', _status: 'published' })).toMatch(/consent|agreed/)
  const form = await (await as.admin.get('/api/globals/enquiry-form')).json()
  const steps = form.steps.map((s: { fields: { mapsTo: string }[] }) => ({ ...s, fields: s.fields.filter((f) => f.mapsTo !== 'phone') }))
  const res = await as.admin.post('/api/globals/enquiry-form', { data: { steps } })
  expect(res.status()).toBe(400)
  expect(await res.text()).toContain('Phone')
})

test('a consented review cannot lose its consent while published', async () => {
  const made = await as.admin.post('/api/testimonials', { data: { name: `E2E ${run}`, quote: 'x', consentConfirmed: true, _status: 'published' } })
  expect(made.status()).toBe(201)
  const { doc } = await made.json()
  cleanup.push(`/api/testimonials/${doc.id}`)
  expect((await as.admin.patch(`/api/testimonials/${doc.id}`, { data: { consentConfirmed: false } })).status()).toBe(400)
})

test('offers show their state', async () => {
  const make = async (startsAt: string, endsAt: string) => {
    const res = await as.admin.post('/api/offers', { data: { title: `E2E ${run}`, summary: 'x', terms: 'x', startsAt, endsAt, _status: 'published' } })
    const { doc } = await res.json()
    cleanup.push(`/api/offers/${doc.id}`)
    return doc.liveStatus
  }
  expect(await make('2020-01-01', '2099-01-01')).toBe('Live')
  expect(await make('2098-01-01', '2099-01-01')).toBe('Scheduled')
  expect(await make('2020-01-01', '2021-01-01')).toBe('Expired')
})

test('uploads: pictures yes, SVG no, files public, list private', async () => {
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64')
  const upload = (api: APIRequestContext, name: string, mimeType: string, buffer: Buffer) =>
    api.post('/api/media', { multipart: { file: { name, mimeType, buffer }, _payload: JSON.stringify({ alt: 'test' }) } })
  const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>')
  expect((await upload(as.admin, 'x.svg', 'image/svg+xml', svg)).status()).toBe(400)
  expect((await upload(as.admin, 'x.png', 'image/png', svg)).status()).toBe(400)
  expect((await upload(as.staff, 'x.png', 'image/png', png)).status()).toBe(403)
  const ok = await upload(as.editor, `e2e-${run}.png`, 'image/png', png)
  expect(ok.status()).toBe(201)
  const { doc } = await ok.json()
  cleanup.push(`/api/media/${doc.id}`)
  expect((await as.anon.get(doc.url)).status()).toBe(200)
})

test('the last admin cannot be removed or demoted, and passwords have a minimum length', async () => {
  const admins = await (await as.admin.get('/api/users?where[role][equals]=admin')).json()
  test.skip(admins.totalDocs !== 1, 'more than one admin in this database')
  expect((await as.admin.patch(`/api/users/${ids.admin}`, { data: { role: 'staff' } })).status()).toBe(400)
  expect((await as.admin.delete(`/api/users/${ids.admin}`)).status()).toBe(400)
  expect((await as.staff.patch(`/api/users/${ids.staff}`, { data: { password: 'short' } })).status()).toBe(400)
})

test('security headers', async () => {
  const headers = (await as.anon.get('/')).headers()
  expect(headers['content-security-policy']).toContain("object-src 'none'")
  expect(headers['x-content-type-options']).toBe('nosniff')
  expect(headers['x-powered-by']).toBeUndefined()
})
