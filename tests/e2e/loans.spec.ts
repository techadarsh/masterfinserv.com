import { expect, test } from '@playwright/test'

const ROUTES = ['/loans', '/loans/personal-loan', '/loans/credit-card', '/offers', '/lenders', '/locations']

test('inside pages: one h1, canonical, breadcrumbs, no sideways scroll, no console errors', async ({ page }) => {
  test.setTimeout(90_000)
  const errors: string[] = []
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
  page.on('pageerror', (e) => errors.push(e.message))
  for (const route of ROUTES)
    for (const width of [360, 768, 1280]) {
      await page.setViewportSize({ width, height: 800 })
      await page.goto(route)
      await expect(page.locator('h1')).toHaveCount(1)
      await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', new RegExp(`${route}$`))
      await expect(page.getByRole('navigation', { name: 'You are here' })).toBeVisible()
      expect(await page.evaluate(() => document.documentElement.scrollWidth), `${route} at ${width}`).toBe(width)
    }
  expect(errors).toEqual([])
})

test('home H1 names the subject', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('h1')).toContainText(/loan.*India.*lenders/i)
})

test('loan page: figures, EMI estimate, prefilled links', async ({ page }) => {
  await page.goto('/loans/personal-loan')
  const main = page.locator('main')
  await expect(main.getByText(/Indicative, as of/).first()).toBeVisible()
  await expect(main.getByRole('link', { name: 'Check eligibility' })).toHaveAttribute('href', '/apply?loan=personal-loan')
  await expect(main.getByRole('link', { name: 'Ask on WhatsApp' })).toHaveAttribute('href', /text=.*Personal%20loan/)
  const result = main.locator('#emi output')
  const before = await result.textContent()
  await main.getByLabel('Loan amount', { exact: true }).first().fill('10 lakh')
  await page.keyboard.press('Enter')
  await expect(result).toContainText('₹10 lakh')
  expect(await result.textContent()).not.toBe(before)
  await expect(main.getByRole('link', { name: 'Open the full EMI calculator' })).toHaveAttribute('href', '/calculators/emi')
  await expect(page.getByLabel('Loan type')).toHaveValue('personal-loan')
})

test('loan page: the side links show on wide screens only', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto('/loans/personal-loan')
  const nav = page.getByRole('navigation', { name: 'On this page' })
  await nav.getByRole('link', { name: 'Documents' }).click()
  await expect(page.getByRole('heading', { name: 'Documents to keep ready' })).toBeInViewport()
  await page.setViewportSize({ width: 390, height: 800 })
  await expect(nav).toBeHidden()
})

test('credit card page has no rate or EMI', async ({ page }) => {
  await page.goto('/loans/credit-card')
  await expect(page.locator('#emi')).toHaveCount(0)
  // Related loans further down still show their own rates.
  await expect(page.locator('#rates-and-charges')).toContainText('Fees and charges')
  await expect(page.locator('#rates-and-charges')).not.toContainText('Interest rate a year')
})

test('unknown slugs and cities without a page are 404', async ({ request }) => {
  for (const path of ['/loans/no-such-loan', '/locations/no-such-city', '/locations/delhi'])
    expect((await request.get(path)).status(), path).toBe(404)
})

test('the personal loan offer shows on its loan only', async ({ request }) => {
  const offer = 'Zero processing fee on personal loans above'
  const text = async (slug: string) => (await request.get(`/loans/${slug}`)).text()
  expect(await text('personal-loan')).toContain(offer)
  for (const slug of ['home-loan', 'business-loan', 'car-loan']) expect(await text(slug), slug).not.toContain(offer)
})

test('a retired loan type sends its old address to the list of loans', async ({ request }) => {
  const res = await request.get('/loans/two-wheeler-loan', { maxRedirects: 0 })
  expect(res.status()).toBe(308)
  expect(res.headers().location).toBe('/loans')
  expect(await (await request.get('/sitemap.xml')).text()).not.toContain('two-wheeler')
})
