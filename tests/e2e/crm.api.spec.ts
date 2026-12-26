import { expect, request, test, type APIRequestContext } from '@playwright/test'

/** The lead desk, team names and offer buttons, checked over HTTP with real logins. */
const PASSWORD = 'e2e-only-password-1'
const run = Date.now()
type Who = 'admin' | 'editor' | 'staff' | 'mate' | 'gone'
const as = {} as Record<Who | 'anon', APIRequestContext>
const ids = {} as Record<Who, number>
const cleanup: string[] = []
let baseURL = ''
let leadId = 0

test.describe.configure({ mode: 'serial' })

const signIn = async (email: string, password: string) => {
  const res = await as.anon.post('/api/users/login', { data: { email, password } })
  return { status: res.status(), body: await res.json() }
}
const email = (who: Who) => `crm-${who}-${run}@example.com`

test.beforeAll(async ({ baseURL: base }) => {
  baseURL = base!
  as.anon = await request.newContext({ baseURL })
  const open = async (who: Who, address: string, password: string) => {
    const { body } = await signIn(address, password)
    ids[who] = body.user.id
    as[who] = await request.newContext({ baseURL, extraHTTPHeaders: { Authorization: `JWT ${body.token}` } })
  }
  await open('admin', process.env.ADMIN_EMAIL!, process.env.ADMIN_PASSWORD!)
  for (const [who, role] of [['editor', 'editor'], ['staff', 'staff'], ['mate', 'staff'], ['gone', 'staff']] as const) {
    const res = await as.admin.post('/api/users', { data: { email: email(who), password: PASSWORD, name: `CRM ${who} ${run}`, role } })
    expect(res.status()).toBe(201)
    cleanup.push(`/api/users/${(await res.json()).doc.id}`)
    await open(who, email(who), PASSWORD)
  }
  const lead = await as.staff.post('/api/leads', { data: { name: `CRM lead ${run}`, phone: '9000000077', city: 'Pune' } })
  expect(lead.status()).toBe(201)
  leadId = (await lead.json()).doc.id
  cleanup.push(`/api/leads/${leadId}`)
})

test.afterAll(async () => {
  for (const url of cleanup.reverse()) await as.admin.delete(url)
})

test('only admin and staff reach the lead desk', async () => {
  for (const who of ['anon', 'editor'] as const) {
    expect((await as[who].get('/api/leads/desk')).status(), who).toBe(403)
    expect((await as[who].get('/api/leads/team')).status(), who).toBe(403)
    expect((await as[who].post(`/api/leads/${leadId}/note`, { data: { text: 'x' } })).status(), who).toBe(403)
  }
  const board = await (await as.staff.get(`/api/leads/desk?q=${run}`)).json()
  expect(board.new.cards).toHaveLength(1)
  expect(board.new.cards[0]).toMatchObject({ id: leadId, city: 'Pune' })
  expect((await as.staff.get('/api/leads/desk?stage=nope')).status()).toBe(400)
  expect((await (await as.staff.get(`/api/leads/desk?page=1&q=${run}`)).json()).total).toBe(1)
})

test('staff see team names, never emails, roles or editors', async () => {
  const text = await (await as.staff.get('/api/leads/team')).text()
  const { members } = JSON.parse(text)
  expect(members.map((m: { id: number }) => m.id)).toEqual(expect.arrayContaining([ids.staff, ids.mate, ids.admin]))
  expect(members.map((m: { id: number }) => m.id)).not.toContain(ids.editor)
  for (const member of members) expect(Object.keys(member).sort()).toEqual(['id', 'name'])
  expect(text).not.toContain('@')
})

test('staff give a lead to a team mate without learning more about them', async () => {
  const url = `/api/leads/${leadId}`
  const res = await as.staff.patch(`${url}?depth=2`, { data: { assignedTo: ids.mate } })
  expect(res.status()).toBe(200)
  const text = await res.text()
  expect(JSON.parse(text).doc.assignedToName).toBe(`CRM mate ${run}`)
  expect(text).not.toContain(email('mate'))
  expect((await as.staff.patch(url, { data: { assignedTo: ids.editor } })).status()).toBe(400)
  expect((await as.staff.patch(url, { data: { assignedTo: 2147483000 } })).status()).toBe(400)

  // Filtering or sorting by the other person's email must not work as a guessing game.
  const guess = async (query: string) => {
    const r = await as.staff.get(`/api/leads?where[id][equals]=${leadId}&${query}`)
    return r.ok() ? (await r.json()).totalDocs : 0
  }
  expect(await guess(`where[assignedTo.email][equals]=${email('mate')}`)).toBe(0)
  expect(await guess('where[assignedTo.role][equals]=staff')).toBe(0)
  for (const sort of ['assignedTo.email', '-assignedTo.role', 'name,assignedTo.email', 'assignedTo__email'])
    expect((await as.staff.get(`/api/leads?sort=${sort}`)).status(), sort).toBe(400)
  expect((await as.staff.get('/api/leads?sort=-createdAt&limit=1')).status()).toBe(200)
})

test('notes: staff add, only an admin removes', async () => {
  const url = `/api/leads/${leadId}/note`
  expect((await as.staff.post(url, { data: { text: '  ' } })).status()).toBe(400)
  const { doc } = await (await as.staff.post(url, { data: { text: 'Call after 5', author: 'Forged' } })).json()
  expect(doc.notes).toMatchObject([{ text: 'Call after 5', author: `CRM staff ${run}` }])
  expect((await as.mate.post(url, { data: { remove: doc.notes[0].id } })).status()).toBe(403)
  // An admin adding a note keeps the notes of others.
  const second = await (await as.admin.post(url, { data: { text: 'Second' } })).json()
  expect(second.doc.notes.map((n: { text: string }) => n.text)).toEqual(['Call after 5', 'Second'])
  const removed = await (await as.admin.post(url, { data: { remove: doc.notes[0].id } })).json()
  expect(removed.doc.notes.map((n: { text: string }) => n.text)).toEqual(['Second'])
  expect((await as.staff.post('/api/leads/2147483000/note', { data: { text: 'x' } })).status()).toBe(404)
})

test('closing needs a reason, paying out needs amount and date', async () => {
  const move = (data: object) => as.staff.patch(`/api/leads/${leadId}?depth=0`, { data })
  expect((await move({ stage: 'closed' })).status()).toBe(400)
  expect((await move({ stage: 'disbursed', disbursedAmount: 500000 })).status()).toBe(400)
  const closed = await (await move({ stage: 'closed', closedReason: 'Not interested' })).json()
  expect(closed.doc.activity.at(-1).text).toBe('Stage: New to Closed (Not interested)')
  expect((await (await move({ stage: 'contacted' })).json()).doc.closedReason).toBeNull()
  const paid = await move({ stage: 'disbursed', disbursedAmount: 500000, disbursedOn: '2026-12-20T06:30:00.000Z' })
  expect(paid.status()).toBe(200)
})

test('a switched-off login stops at once and cannot get leads', async () => {
  expect((await as.staff.patch(`/api/users/${ids.staff}`, { data: { active: false } })).status()).toBe(200)
  expect((await as.staff.get('/api/leads/desk')).status(), 'staff cannot change the field').toBe(200)
  expect((await as.admin.patch(`/api/users/${ids.gone}`, { data: { active: false } })).status()).toBe(200)
  expect((await as.gone.get('/api/leads')).status(), 'open session').toBe(403)
  expect((await as.gone.get('/api/leads/desk')).status(), 'open session').toBe(403)
  expect((await signIn(email('gone'), PASSWORD)).status).toBe(403)
  const { members } = await (await as.staff.get('/api/leads/team')).json()
  expect(members.map((m: { id: number }) => m.id)).not.toContain(ids.gone)
  expect((await as.staff.patch(`/api/leads/${leadId}`, { data: { assignedTo: ids.gone } })).status()).toBe(400)
})

test('offer buttons: editor yes, staff no, unpublished text stays unpublished', async () => {
  const made = await as.editor.post('/api/offers', {
    data: { title: `CRM offer ${run}`, summary: 'x', terms: 'x', startsAt: '2020-01-01', endsAt: '2099-01-01', _status: 'published' },
  })
  const { doc } = await made.json()
  cleanup.push(`/api/offers/${doc.id}`)
  const url = `/api/offers/${doc.id}`
  for (const who of ['anon', 'staff'] as const) {
    expect((await as[who].post(`${url}/end-date`, { data: { action: 'end' } })).status(), who).toBe(403)
    expect((await as[who].post(`${url}/duplicate`, { data: {} })).status(), who).toBe(403)
  }
  const extended = await (await as.editor.post(`${url}/end-date`, { data: { action: 'extend' } })).json()
  expect(extended.doc.endsAt).toBe('2099-01-08T00:00:00.000Z')

  expect((await as.editor.patch(`${url}?draft=true`, { data: { title: 'Secret plan', _status: 'draft' } })).status()).toBe(200)
  const ended = await (await as.editor.post(`${url}/end-date`, { data: { action: 'end' } })).json()
  expect(ended.doc).toMatchObject({ title: `CRM offer ${run}`, liveStatus: 'Expired' })
  expect((await (await as.editor.get(url)).json()).title).toBe(`CRM offer ${run}`)
  expect((await (await as.editor.get(`${url}?draft=true`)).json())).toMatchObject({ title: 'Secret plan', _status: 'draft', endsAt: ended.doc.endsAt })

  for (let i = 0; i < 2; i++) {
    const copy = await as.editor.post(`${url}/duplicate`, { data: {} })
    expect(copy.ok()).toBe(true)
    const { doc: twin } = await copy.json()
    cleanup.push(`/api/offers/${twin.id}`)
    expect(twin).toMatchObject({ title: 'Copy of Secret plan', _status: 'draft' })
  }
  expect((await as.editor.post(`${url}/end-date`, { data: { action: 'delete' } })).status()).toBe(400)
})
