import { expect, test, type Page } from '@playwright/test'

const phone = () => `9${String(Date.now()).slice(-9)}`

// Each file run gets its own made-up address, so running the suite twice does not hit the enquiry limit.
const octet = () => 1 + Math.floor(Math.random() * 254)
test.use({ extraHTTPHeaders: { 'X-Forwarded-For': `10.${octet()}.${octet()}.${octet()}` } })

// "force" because Playwright cannot measure movement when scripts are off.
const fillSecondStep = async (page: Page, force = false) => {
  await page.getByLabel('Full name').fill('Test Visitor')
  await page.getByLabel('Mobile number').fill(phone())
  await page.getByRole('checkbox', { name: /I am 18 or older/ }).check({ force })
}

test('home page: one h1, no sideways scroll, no console errors', async ({ page }) => {
  const errors: string[] = []
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
  page.on('pageerror', (e) => errors.push(e.message))
  for (const width of [360, 768, 1280]) {
    await page.setViewportSize({ width, height: 800 })
    await page.goto('/')
    await expect(page.locator('h1')).toHaveCount(1)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
  }
  expect(errors).toEqual([])
})

test('the sentence updates the EMI and hands its answers to the form', async ({ page }) => {
  await page.goto('/')
  await page.getByLabel('Type of loan').selectOption('business-loan')
  await page.getByLabel('Amount in rupees').fill('12')
  await page.getByLabel('Years to repay').selectOption('5')
  const said = page.locator('main output')
  await expect(said).toContainText('₹12 lakh over 5 years')
  await expect(said).toContainText(/₹[\d,]+\s*a month/)
  await page.locator('main').getByRole('button', { name: 'Check eligibility' }).click()
  await expect(page).toHaveURL(/\/apply\?loan=business-loan&amount=12&unit=lakh&years=5/)
  await expect(page.getByLabel('Loan type')).toHaveValue('business-loan')
  await expect(page.getByLabel('Amount needed')).toHaveValue('12,00,000')
})

test('enquiry form: errors take focus, answers survive, success shows WhatsApp', async ({ page }) => {
  await page.goto('/apply?loan=home-loan&amount=20&unit=lakh&years=10&city=Indore')
  await page.getByRole('button', { name: 'Continue' }).click()
  await expect(page.getByRole('radio', { name: 'Salaried' })).toBeFocused()
  await expect(page.getByText('Please fill in: How do you earn?')).toBeVisible()
  await page.keyboard.press('Space')
  await page.keyboard.press('Enter')
  await expect(page.getByText('Step 2 of 2')).toBeVisible()
  const consent = page.getByRole('checkbox', { name: /I am 18 or older/ })
  await expect(consent).not.toBeChecked()
  await page.getByLabel('Mobile number').fill('12345')
  await page.getByRole('button', { name: 'Send enquiry' }).click()
  await expect(page.getByLabel('Full name')).toBeFocused()
  await expect(page.getByText('Enter a 10-digit Indian mobile number.')).toBeVisible()
  await fillSecondStep(page)
  await page.waitForTimeout(3000)
  await page.getByRole('button', { name: 'Send enquiry' }).click()
  await expect(page.getByRole('heading', { name: 'Your enquiry has reached us' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Continue on WhatsApp' })).toHaveAttribute('href', /wa\.me\/91\d{10}\?text=/)
})

test('a lost connection keeps the form and its answers', async ({ page, context }) => {
  await page.goto('/apply?loan=home-loan&amount=2000000&city=Indore')
  await page.getByRole('radio', { name: 'Salaried' }).check()
  await page.getByRole('button', { name: 'Continue' }).click()
  await fillSecondStep(page)
  await page.waitForTimeout(3000)
  await context.setOffline(true)
  await page.getByRole('button', { name: 'Send enquiry' }).click()
  await expect(page.getByRole('alert').filter({ hasText: 'Check your internet connection' })).toBeFocused()
  await expect(page.getByLabel('Full name')).toHaveValue('Test Visitor')
  await context.setOffline(false)
  await page.getByRole('button', { name: 'Send enquiry' }).click()
  await expect(page.getByRole('heading', { name: 'Your enquiry has reached us' })).toBeVisible()
})

test('the offer is in the first view on a small phone, with the start of the sentence', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 })
  await page.goto('/')
  const strip = page.getByRole('complementary', { name: /Current offer/ })
  await expect(strip).toBeInViewport({ ratio: 1 })
  await expect(page.getByText('I need a', { exact: false }).first()).toBeInViewport()
  await expect(strip.getByRole('link', { name: 'Ask if your loan qualifies' })).toHaveAttribute('href', /text=.*processing%20fee|\/apply\?loan=personal-loan/)
  const height = async () => (await strip.boundingBox())!.height
  const before = await height()
  // The strip changes what it shows without changing its size.
  await page.waitForTimeout(5800)
  expect(await height()).toBe(before)
  await strip.getByRole('button', { name: 'Pause the offer strip' }).click()
  await expect(strip.getByRole('button', { name: 'Play the offer strip' })).toBeVisible()
  await strip.getByRole('button', { name: 'Conditions' }).click()
  const terms = page.getByRole('dialog', { name: /processing fee/ })
  await expect(terms).toContainText('Conditions apply')
  await page.keyboard.press('Escape')
  await expect(terms).toBeHidden()
})

test('the offer strip stays still when less motion is asked for', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  const strip = page.getByRole('complementary', { name: /Current offer/ })
  await expect(strip.getByRole('link', { name: 'Ask if your loan qualifies' })).toBeVisible()
  await expect(strip.getByRole('button', { name: 'Pause the offer strip' })).toHaveCount(0)
})

test('phone menu works with the keyboard', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 })
  await page.goto('/')
  const open = page.getByRole('button', { name: 'Open menu' })
  await open.focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('button', { name: 'Close menu' })).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog', { name: 'Menu' })).toBeHidden()
  await expect(open).toBeFocused()
  await open.click()
  await page.getByRole('dialog').getByRole('link', { name: 'Check eligibility' }).click()
  await expect(page).toHaveURL(/\/apply$/)
  await expect(page.getByRole('dialog', { name: 'Menu' })).toBeHidden()
})

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false })
  test('the form is one page and saves', async ({ page }) => {
    await page.goto('/apply?loan=home-loan&amount=2000000')
    await expect(page.getByRole('button', { name: 'Continue' })).toBeHidden()
    await page.getByLabel('City').fill('Indore')
    await page.getByRole('radio', { name: 'Salaried' }).check({ force: true })
    await fillSecondStep(page, true)
    await page.getByRole('button', { name: 'Send enquiry' }).click({ force: true })
    await expect(page.getByRole('heading', { name: 'Your enquiry has reached us' })).toBeVisible()
  })
})
