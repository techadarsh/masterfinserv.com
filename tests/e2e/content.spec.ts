import { expect, request as playwrightRequest, test, type APIRequestContext, type Page } from '@playwright/test'

/** Articles, preview, pages and redirects. Makes its own entries and removes them again. */
const email = process.env.ADMIN_EMAIL!
const password = process.env.ADMIN_PASSWORD!
const indexable = process.env.SITE_INDEXABLE === 'true'

let admin: APIRequestContext
const cleanup: string[] = []

test.describe.configure({ mode: 'serial' })

test.beforeAll(async ({ baseURL }) => {
  const anon = await playwrightRequest.newContext({ baseURL })
  const res = await anon.post('/api/users/login', { data: { email, password } })
  expect(res.ok()).toBe(true)
  admin = await playwrightRequest.newContext({ baseURL, extraHTTPHeaders: { Authorization: `JWT ${(await res.json()).token}` } })
})

test.afterAll(async () => {
  for (const url of cleanup.reverse()) await admin.delete(url)
})

const paragraph = (text: string) => ({
  root: {
    type: 'root', version: 1, format: '', indent: 0, direction: null,
    children: [
      { type: 'heading', tag: 'h2', version: 1, format: '', indent: 0, direction: null, children: [{ type: 'text', version: 1, text: 'First part' }] },
      { type: 'paragraph', version: 1, format: '', indent: 0, direction: null, children: [{ type: 'text', version: 1, text }] },
    ],
  },
})

const create = async (collection: string, data: object, draft = false) => {
  const res = await admin.post(`/api/${collection}${draft ? '?draft=true' : ''}`, { data })
  expect(res.status(), await res.text()).toBe(201)
  const { doc } = await res.json()
  cleanup.push(`/api/${collection}/${doc.id}`)
  return doc as { id: number; slug: string }
}

const draftPost = (label: string) => {
  const slug = `e2e-${label}-${Date.now()}`
  return create('posts', { title: `E2E ${label}`, slug, excerpt: 'Made by a test.', content: paragraph('Only for the test.'), _status: 'draft' }, true)
}

const signIn = async (page: Page, data = { email, password }) => {
  expect((await page.request.post('/api/users/login', { data })).ok()).toBe(true)
}

const noSideways = async (page: Page, path: string) => {
  for (const width of [360, 768, 1280]) {
    await page.setViewportSize({ width, height: 800 })
    await page.goto(path)
    await expect(page.locator('h1')).toHaveCount(1)
    expect(await page.evaluate(() => document.documentElement.scrollWidth), `${path} at ${width}`).toBe(width)
  }
}

test('a visitor cannot open a draft or turn preview on', async ({ page, baseURL }) => {
  const post = await draftPost('hidden')
  expect((await page.goto(`/blog/${post.slug}`))!.status()).toBe(404)
  const preview = `/api/preview?collection=posts&id=${post.id}`
  expect((await page.goto(preview))!.status()).toBe(401)
  expect((await page.context().cookies()).map((c) => c.name)).not.toContain('__prerender_bypass')
  await page.context().addCookies([{ name: '__prerender_bypass', value: 'guess', url: baseURL! }])
  expect((await page.goto(`/blog/${post.slug}`))!.status()).toBe(404)
  await expect(page.getByText('Only for the test.')).toHaveCount(0)
  for (const feed of ['/blog/feed.xml', '/sitemap.xml']) expect(await (await page.request.get(feed)).text()).not.toContain(post.slug)

  // Staff handle leads, not content.
  const staff = { email: `e2e-preview-${Date.now()}@example.com`, password: 'e2e-only-password-1' }
  await create('users', { ...staff, name: 'E2E staff', role: 'staff' })
  await signIn(page, staff)
  expect((await page.goto(preview))!.status()).toBe(401)
})

test('an admin previews a draft, and loses it on signing out', async ({ page }) => {
  const post = await draftPost('preview')
  await signIn(page)
  await page.goto(`/api/preview?collection=posts&id=${post.id}`)
  await expect(page).toHaveURL(new RegExp(`/blog/${post.slug}$`))
  await expect(page.getByRole('heading', { level: 1, name: 'E2E preview' })).toBeVisible()
  await expect(page.getByText('Preview: you are seeing saved drafts.')).toBeVisible()
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/)

  // The draft cookie alone shows nothing.
  await page.context().clearCookies({ name: /-token$/ })
  expect((await page.reload())!.status()).toBe(404)

  await signIn(page)
  await page.reload()
  await page.getByRole('link', { name: 'Exit preview' }).click()
  await expect(page).toHaveURL(/\/blog$/)
  expect((await page.goto(`/blog/${post.slug}`))!.status()).toBe(404)
})

test('a published article, its feed entry and its old address after a rename', async ({ page }) => {
  const post = await draftPost('article')
  expect((await admin.patch(`/api/posts/${post.id}`, { data: { _status: 'published' } })).ok()).toBe(true)
  await noSideways(page, `/blog/${post.slug}`)
  await expect(page.getByText('Published', { exact: true })).toBeVisible()
  const data = await page.locator('script[type="application/ld+json"]').allTextContents()
  expect(data.some((d) => JSON.parse(d)['@type'] === 'Article')).toBe(true)
  await noSideways(page, '/blog')
  for (const feed of ['/blog/feed.xml', '/sitemap.xml']) expect(await (await page.request.get(feed)).text()).toContain(`/blog/${post.slug}`)

  const renamed = `${post.slug}-new`
  expect((await admin.patch(`/api/posts/${post.id}`, { data: { slug: renamed, _status: 'published' } })).ok()).toBe(true)
  const moved = await page.request.get(`/blog/${post.slug}`, { maxRedirects: 0 })
  expect(moved.status()).toBe(308)
  expect(moved.headers().location).toBe(`/blog/${renamed}`)
  const rules = await (await admin.get(`/api/redirects?where[to][equals]=/blog/${renamed}`)).json()
  for (const rule of rules.docs) cleanup.push(`/api/redirects/${rule.id}`)
})

test('a link in a text to a draft is plain words until the draft is published', async ({ page }) => {
  const target = await draftPost('target')
  const link = { type: 'link', version: 3, format: '', indent: 0, direction: null, fields: { linkType: 'custom', url: `/blog/${target.slug}`, newTab: false }, children: [{ type: 'text', version: 1, text: 'the other guide' }] }
  const content = paragraph('See')
  content.root.children[1]!.children.push(link as never)
  const from = await create('posts', { title: 'E2E linking', slug: `e2e-linking-${Date.now()}`, excerpt: 'Made by a test.', content, _status: 'published' })
  await page.goto(`/blog/${from.slug}`)
  await expect(page.getByText('the other guide')).toBeVisible()
  await expect(page.getByRole('link', { name: 'the other guide' })).toHaveCount(0)
  expect((await admin.patch(`/api/posts/${target.id}`, { data: { _status: 'published' } })).ok()).toBe(true)
  await page.reload()
  await page.getByRole('link', { name: 'the other guide' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'E2E target' })).toBeVisible()
})

test('redirects from the panel apply to unknown addresses only, and only to safe targets', async ({ page }) => {
  const from = `/e2e-old-${Date.now()}`
  for (const to of ['http://example.com', '//example.com', 'javascript:alert(1)'])
    expect((await admin.post('/api/redirects', { data: { from, to } })).status(), to).toBe(400)
  await create('redirects', { from, to: '/contact', permanent: false })
  const moved = await page.request.get(`${from}/`, { maxRedirects: 5 })
  expect(moved.url()).toMatch(/\/contact$/)
  await create('redirects', { from: '/privacy-policy', to: '/contact' })
  expect((await page.request.get('/privacy-policy', { maxRedirects: 0 })).status()).toBe(200)
})

test('fixed pages, unknown addresses and search engine files', async ({ page }) => {
  for (const path of ['/about', '/contact', '/privacy-policy', '/terms-of-use', '/disclaimer', '/grievance-redressal'])
    await noSideways(page, path)
  await expect(page.getByRole('region', { name: 'Grievance officer' })).toBeVisible()
  await expect(page.getByText(/^Last updated/)).toBeVisible()
  for (const path of ['/e2e-no-such-page', '/e2e/no/such/page', '/blog/e2e-none', '/blog/category/e2e-none', '/blog?page=999'])
    expect((await page.request.get(path)).status(), path).toBe(404)
  await page.goto('/e2e-no-such-page')
  await expect(page.getByRole('heading', { level: 1, name: 'We could not find that page' })).toBeVisible()
  expect((await page.request.get('/admin/login')).status()).toBe(200)
  expect((await page.request.get('/api/health')).status()).toBe(200)

  const robots = await (await page.request.get('/robots.txt')).text()
  expect(robots).toContain('Disallow: /admin')
  expect(robots.includes('Sitemap:')).toBe(indexable)
  await page.goto('/contact')
  if (!indexable) await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/)
})

test('a video loads nothing from YouTube frames until it is played', async ({ page }) => {
  await page.route(/youtube|ytimg/, (route) => route.abort())
  const before = await (await admin.get('/api/globals/about-page?depth=0')).json()
  try {
    const videos = [{ title: 'E2E video', url: 'https://youtu.be/dQw4w9WgXcQ' }]
    expect((await admin.post('/api/globals/about-page', { data: { videos } })).ok()).toBe(true)
    await page.goto('/about')
    await expect(page.locator('iframe')).toHaveCount(0)
    await page.getByRole('button', { name: 'Play video: E2E video' }).click()
    await expect(page.locator('iframe')).toHaveAttribute('src', /^https:\/\/www\.youtube-nocookie\.com\/embed\/dQw4w9WgXcQ/)
  } finally {
    await admin.post('/api/globals/about-page', { data: { videos: before.videos ?? [] } })
  }
})
