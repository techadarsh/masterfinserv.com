import { expect, test, type Page } from '@playwright/test'

// Read only: nothing here sends an enquiry or changes the database.
const PAGES = ['/calculators', '/calculators/emi', '/calculators/eligibility', '/calculators/balance-transfer']

const box = (page: Page, label: string) => page.getByRole('textbox', { name: label, exact: true })
const slider = (page: Page, label: string) => page.getByRole('slider', { name: label, exact: true })
const type = async (page: Page, label: string, value: string) => {
  await box(page, label).fill(value)
  await box(page, label).press('Enter')
}
const panel = (page: Page) => page.locator('main form + div')

test('every calculator page: one h1, no sideways scroll, no console errors', async ({ page }) => {
  const errors: string[] = []
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
  page.on('pageerror', (e) => errors.push(e.message))
  for (const width of [360, 768, 1280]) {
    await page.setViewportSize({ width, height: 800 })
    for (const path of [...PAGES, '/calculators/eligibility?loan=loan-against-property&income=1000000&property=100000000']) {
      await page.goto(path)
      await expect(page.locator('h1')).toHaveCount(1)
      expect(await page.evaluate(() => document.documentElement.scrollWidth), `${path} at ${width}`).toBe(width)
    }
  }
  expect(errors).toEqual([])
})

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false })

  test('the server shows a real result, and the form works', async ({ page }) => {
    await page.goto('/calculators/emi')
    await expect(panel(page)).toContainText('₹12,679')
    await expect(page.getByRole('slider')).toHaveCount(0)
    await box(page, 'Loan amount').fill('10 lakh')
    // "force" because Playwright cannot measure movement when scripts are off.
    await page.getByRole('button', { name: 'Calculate' }).click({ force: true })
    await expect(page).toHaveURL(/amount=10\+lakh/)
    await expect(panel(page)).toContainText('₹25,358')
  })
})

test('EMI: typing, the address, the schedule and the way to the form', async ({ page }) => {
  await page.goto('/calculators/emi')
  await type(page, 'Loan amount', '12 lakh')
  await expect(box(page, 'Loan amount')).toHaveValue('12,00,000')
  await expect(panel(page)).toContainText('₹12 lakh over 4 years')
  await expect(page).toHaveURL(/amount=1200000&rate=9\.99&months=48/)
  await expect(page.getByRole('status')).toContainText('EMI ₹')

  const year = page.getByRole('button', { name: 'Year 1' })
  await expect(year).toHaveAttribute('aria-expanded', 'false')
  await year.click()
  await expect(page.getByRole('rowheader', { name: 'Month 12', exact: true })).toBeVisible()
  await year.click()
  await expect(page.getByRole('rowheader', { name: 'Month 12', exact: true })).toHaveCount(0)

  await page.reload()
  await expect(box(page, 'Loan amount')).toHaveValue('12,00,000')
  await page.locator('main').getByRole('link', { name: 'Check eligibility' }).click()
  await expect(page).toHaveURL('/apply?amount=1200000&years=4')
  await expect(page.getByLabel('Amount needed')).toHaveValue('12,00,000')
})

test('EMI: loan type figures, limits and empty input', async ({ page }) => {
  await page.goto('/calculators/emi')
  await page.getByLabel('Loan type').selectOption('loan-against-property')
  await expect(box(page, 'Loan amount')).toHaveValue('30,00,000')
  await expect(box(page, 'Time to repay')).toHaveValue('120')
  await expect(page).toHaveURL(/loan=loan-against-property/)

  await type(page, 'Loan amount', '')
  await expect(box(page, 'Loan amount')).toHaveValue('30,00,000')
  await type(page, 'Interest rate a year', '0')
  await expect(box(page, 'Interest rate a year')).toHaveValue('7')
  await type(page, 'Loan amount', '999 crore')
  await type(page, 'Time to repay', '9999')
  await expect(box(page, 'Loan amount')).toHaveValue('15,00,00,000')
  await expect(box(page, 'Time to repay')).toHaveValue('360')
  await expect(page.getByRole('button', { name: 'Year 30' })).toBeVisible()
  await page.setViewportSize({ width: 360, height: 740 })
  await page.getByRole('button', { name: 'Year 1', exact: true }).click()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360)
})

test('sliders work with the keyboard and a tap', async ({ page, hasTouch }) => {
  await page.goto('/calculators/emi')
  const amount = slider(page, 'Loan amount')
  await amount.focus()
  await page.keyboard.press('ArrowRight')
  await expect(box(page, 'Loan amount')).toHaveValue('5,10,000')
  await page.keyboard.press('End')
  await expect(box(page, 'Loan amount')).toHaveValue('15,00,00,000')
  await page.keyboard.press('Home')
  await expect(box(page, 'Loan amount')).toHaveValue('1,00,000')
  await expect(amount).toHaveAttribute('aria-valuetext', '₹1 lakh')

  const rate = slider(page, 'Interest rate a year')
  await rate.focus()
  await page.keyboard.press('ArrowRight')
  await expect(box(page, 'Interest rate a year')).toHaveValue('10.05')

  const months = slider(page, 'Time to repay')
  const at = (await months.boundingBox())!
  const point = { x: at.width / 2, y: at.height / 2 }
  if (hasTouch) await months.tap({ position: point })
  else await months.click({ position: point })
  await expect.poll(async () => Number(await box(page, 'Time to repay').inputValue())).toBeGreaterThan(150)
  expect(at.height).toBeGreaterThanOrEqual(44)
})

test('eligibility: the steps, EMIs above income and a property limit', async ({ page }) => {
  await page.goto('/calculators/eligibility')
  await type(page, 'Monthly take-home pay', '75000')
  await type(page, 'EMIs you pay now, a month', '10000')
  await type(page, 'Interest rate a year', '12')
  await expect(panel(page)).toContainText('₹12.36 lakh')
  await expect(page.getByRole('region', { name: 'How we reached this' })).toContainText('₹27,500')

  await type(page, 'EMIs you pay now, a month', '2 lakh')
  await expect(panel(page)).toContainText('no room for a new EMI')
  await expect(page.locator('main').getByRole('link', { name: 'Check eligibility' })).toHaveAttribute('href', '/apply')

  await type(page, 'EMIs you pay now, a month', '0')
  await type(page, 'Your age', '62')
  await expect(panel(page)).toContainText('no repayment time is left')
  await page.getByRole('radio', { name: 'Self-employed or business' }).check()
  await expect(panel(page)).toContainText('ends the loan by age 65')

  await type(page, 'Your age', '30')
  await page.getByLabel('Loan type').selectOption('loan-against-property')
  await type(page, 'Property value', '20 lakh')
  await expect(panel(page)).toContainText('property value sets the limit')
  await expect(page.locator('main').getByRole('link', { name: 'Check eligibility' })).toHaveAttribute(
    'href',
    '/apply?loan=loan-against-property&amount=1200000&years=10',
  )
})

test('balance transfer: saving, break-even and a clear no', async ({ page }) => {
  await page.goto('/calculators/balance-transfer')
  await type(page, 'Original loan amount', '5 lakh')
  await type(page, 'Current rate a year', '14')
  await type(page, 'New rate a year', '11')
  await expect(panel(page)).toContainText('You could save after charges')
  await expect(panel(page)).toContainText('₹10,169')
  await expect(panel(page)).toContainText('by month 32')

  await type(page, 'Original time to repay', '120')
  await expect(box(page, 'New time to repay')).toHaveValue('108')

  await type(page, 'New rate a year', '14')
  await expect(panel(page)).toContainText('Not worth it on these figures')
  await expect(panel(page)).toContainText('Your EMI does not fall')

  await type(page, 'New rate a year', '13')
  await type(page, 'New time to repay', '240')
  await expect(panel(page)).toContainText('paying for longer costs')

  await type(page, 'Original time to repay', '12')
  await expect(box(page, 'EMIs already paid')).toHaveValue('11')
})
