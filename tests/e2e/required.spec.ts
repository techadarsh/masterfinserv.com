import { expect, request, test, type Page } from '@playwright/test'
import { DETAIL_GROUPS } from '../../src/lib/documents/form'
import { DETAILS, PAGE, pdfFile, q, split, uploadTo } from '../support/documents'

/** A star stands on every question and paper that the server insists on, and on nothing else. */
const MOBILE = '9000000084'
const octet = () => 1 + Math.floor(Math.random() * 254)
const address = () => ({ 'X-Forwarded-For': `10.${octet()}.${octet()}.${octet()}` })
test.use({ extraHTTPHeaders: address(), actionTimeout: 10_000 })

type Asked = { name: string; star: boolean; required: boolean; wrong: boolean }
/** Every question on the screen. Buttons with one name are one question. The star must be hidden from screen readers. */
const questions = (page: Page, inside = 'body'): Promise<Asked[]> =>
  page.locator(inside).first().evaluate((root) => {
    const found = new Map<string, { name: string; star: boolean; required: boolean; wrong: boolean }>()
    for (const el of root.querySelectorAll<HTMLInputElement>('input:not([type=hidden], [type=file], [tabindex="-1"]), select, textarea')) {
      if (!el.offsetParent) continue
      const label = el.type === 'radio' ? el.closest('fieldset')!.querySelector('legend')! : el.labels![0]!
      const stars = [...label.querySelectorAll('span')].filter((s) => /^\s*\*$/.test(s.textContent!))
      const spoken = label.cloneNode(true) as HTMLElement
      spoken.querySelectorAll('[aria-hidden=true]').forEach((s) => s.remove())
      if (spoken.textContent!.includes('*')) throw new Error(`The star of "${label.textContent}" is read out`)
      found.set(el.type === 'radio' ? el.name : el.id || label.textContent!, {
        name: spoken.textContent!.trim(), star: stars.length === 1, required: el.required || el.ariaRequired === 'true',
        wrong: el.ariaInvalid === 'true' || el.dataset.invalid === 'true',
      })
    }
    return [...found.values()]
  })
const agree = (list: Asked[]) => {
  expect(list.length).toBeGreaterThan(0)
  for (const { name, star, required } of list) expect({ name, star }).toEqual({ name, star: required })
}
const note = (page: Page, inside = 'body') => expect(page.locator(inside).first().getByText(/^\* means/).filter({ visible: true })).toBeVisible()

for (const path of ['/', '/apply', '/contact', '/offers', '/loans/personal-loan', '/lenders'])
  test(`enquiry form on ${path}`, async ({ page }) => {
    await page.goto(path)
    const form = 'form[aria-label="Loan enquiry"]'
    const next = async (button: string) => {
      await note(page, form)
      agree(await questions(page, form))
      await page.locator(form).getByRole('button', { name: button }).click()
      await expect(page.locator(form).locator(':is([aria-invalid], [data-invalid])').first()).toBeFocused()
      const list = await questions(page, form)
      expect(list.filter((x) => x.wrong)).toEqual(list.filter((x) => x.star))
    }
    await page.getByLabel('Loan type').selectOption('') // a loan's own page has it filled in
    await next('Continue')
    await page.getByLabel('Loan type').selectOption('personal-loan')
    await page.getByLabel('Amount needed').fill('25,000')
    await page.getByLabel('City').fill('Indore')
    await page.getByRole('radio', { name: 'Salaried' }).check()
    await page.getByRole('button', { name: 'Continue' }).click()
    await expect(page.getByText('Loans start at ₹1 lakh.', { exact: true })).toBeVisible()
    await expect(page.getByLabel('Amount needed')).toBeFocused()
    await page.getByLabel('Loan type').selectOption('credit-card')
    await page.getByRole('button', { name: 'Continue' }).click()
    await expect(page.getByLabel('Full name')).toBeVisible()
    await next('Send enquiry')
  })

test('customer, bank and staff screens', async ({ page, browser, baseURL }) => {
  test.setTimeout(120_000)
  const headers = { Origin: baseURL! }
  await q("delete from enquiry_attempts where ip_hash like 'docs:%'")
  await q('delete from authenticators')
  await page.goto('/admin/login')
  await page.fill('#field-email', process.env.ADMIN_EMAIL!)
  await page.fill('#field-password', process.env.ADMIN_PASSWORD!)
  await page.click('button[type=submit]')
  await expect(page.locator('.mf-home')).toBeVisible()
  const made = await page.request.post('/api/leads', { headers, data: { name: 'Star Test', phone: MOBILE, employmentType: 'Salaried' } })
  const { id } = (await made.json()).doc
  const customer = await browser.newContext({ viewport: page.viewportSize()!, baseURL, extraHTTPHeaders: address() })
  customer.setDefaultTimeout(10_000)
  const visitor = await request.newContext({ baseURL, extraHTTPHeaders: { ...address(), ...PAGE } })
  try {
    // Staff: each box they fill in.
    const dialog = page.getByRole('dialog')
    const staffBox = async () => {
      await note(page, 'dialog')
      agree((await questions(page, 'dialog')).filter((x) => !/^(PAN|Masked|Salary|Bank statement|Proof|Income|GST|Details:)/.test(x.name)))
    }
    await page.goto(`/admin/collections/leads/${id}`)
    await page.locator('.mf-stages').getByRole('button', { name: 'Closed' }).click()
    await dialog.getByRole('radio', { name: 'Other' }).check()
    await staffBox()
    await page.keyboard.press('Escape')
    await page.locator('.mf-stages').getByRole('button', { name: 'Disbursed' }).click()
    await staffBox()
    await dialog.getByRole('button', { name: 'Mark as disbursed' }).click()
    await expect(dialog.getByLabel('Amount paid out')).toBeFocused()
    await expect(dialog.getByLabel('Amount paid out')).toHaveAccessibleDescription(/Write the amount/)
    await dialog.getByLabel('Amount paid out').fill('5 lakh')
    await dialog.getByRole('button', { name: 'Mark as disbursed' }).click()
    await expect(page.locator('.mf-lead__result')).toContainText('Paid out ₹5 lakh')
    await page.locator('.mf-stages').getByRole('button', { name: 'Closed' }).click()
    await dialog.getByRole('radio', { name: 'Not eligible' }).check()
    await dialog.getByRole('button', { name: 'Close lead' }).click()
    await expect(page.locator('.mf-lead__result')).toContainText('Closed: Not eligible')
    await page.locator('.mf-stages').getByRole('button', { name: 'New' }).click()
    await expect(page.locator('.mf-lead__result')).toHaveCount(0)
    const box = page.locator('.mf-docs')
    await box.getByRole('button', { name: 'Ask for documents' }).click()
    await note(page, 'dialog')
    await expect(dialog.locator('legend .mf-star')).toHaveCount(2)
    await dialog.getByRole('button', { name: 'Make the link' }).click()
    const url = (await dialog.locator('pre').innerText()).match(/https?:\/\/\S+\/documents\/\S+/)![0]
    // One paper that the customer may leave out.
    await q(`update document_requests set papers = (select jsonb_agg(case when p->>'key' = 'salary-slip' then p || '{"required":false}' else p end) from jsonb_array_elements(papers::jsonb) p) where lead_id = $1`, id)

    // Customer: the star on the page against the answer of the server to an empty page.
    const c = await customer.newPage()
    await c.goto(url)
    await expect(c.getByLabel('Your mobile number')).toBeVisible()
    await note(c)
    agree(await questions(c))
    await c.getByLabel('Your mobile number').fill(MOBILE)
    await c.keyboard.press('Enter')
    await c.getByRole('button', { name: 'Start' }).waitFor()
    await note(c)
    const { secret, path } = split(url)
    expect((await visitor.post(`${path}/open`, { data: { secret, mobile: MOBILE } })).status()).toBe(200)
    const { steps }: { steps: { key: string; title: string }[] } = await (await visitor.get(`${path}/state`)).json()
    const missing: string[] = (await (await visitor.post(`${path}/submit`, { data: { agree: true } })).json()).missing
    const rows = await c.locator('ol li').evaluateAll((all) => all.map((li) => ({ name: li.querySelector('.flex-1')!.textContent!, state: li.querySelector('.flex-1')!.nextElementSibling!.textContent })))
    expect(rows.filter((r) => r.name.endsWith('*')).map((r) => r.name.replace(/\s*\*$/, ''))).toEqual(missing.map((key) => steps.find((s) => s.key === key)!.title))
    expect(rows.filter((r) => !r.name.endsWith('*'))).toEqual([{ name: 'Salary slips, last 3 months', state: 'If you have it' }])
    await c.getByRole('button', { name: 'Start' }).click()
    for (const group of DETAIL_GROUPS) {
      await expect(c.getByRole('heading', { name: group.title })).toBeFocused()
      await note(c)
      agree(await questions(c))
      const { fields } = await (await visitor.post(`${path}/details`, { data: { group: group.key, values: {} } })).json()
      await c.getByRole('button', { name: 'Save and continue' }).click()
      await expect(c.locator(':is([aria-invalid], [data-invalid])').first()).toBeFocused()
      const list = await questions(c)
      expect(list.filter((x) => x.wrong)).toEqual(list.filter((x) => x.star))
      expect(list.filter((x) => x.star)).toHaveLength(Object.keys(fields).length)
      if (group.key === 'loan') {
        // A last answer that is wrong must not swallow the press on the button.
        await c.getByLabel(/How much money/).fill('5 lakh')
        await c.getByLabel(/how many years/i).fill('50')
        await c.getByRole('button', { name: 'Save and continue' }).click()
        await expect(c.getByLabel(/how many years/i)).toBeFocused()
      }
      await visitor.post(`${path}/details`, { data: { group: group.key, values: DETAILS()[group.key as keyof ReturnType<typeof DETAILS>] } })
      await c.reload()
      await c.getByRole('button', { name: 'Continue without changes' }).click()
    }
    for (const paper of rows.slice(DETAIL_GROUPS.length)) {
      await expect(c.locator('h1')).toHaveText(paper.name)
      await expect(c.getByText(paper.name.endsWith('*') ? '* means we need this paper.' : 'You can leave this out')).toBeVisible()
      await c.getByRole('button', { name: 'Skip for now' }).click()
    }
    await expect(c.getByRole('heading', { name: '4 things are still missing' })).toBeVisible()
    await expect(c.locator('ol li', { hasText: '*' })).toHaveCount(4)
    for (const type of ['pan', 'aadhaar', 'bank-statement', 'address-proof']) expect((await uploadTo(visitor, path, type, `star-${type}`, pdfFile(type))).status()).toBe(200)
    await c.reload()
    agree(await questions(c))
    await c.getByRole('checkbox').check()
    await c.getByRole('button', { name: 'Send my documents' }).click()
    await expect(c.getByRole('heading', { name: 'We have everything' })).toBeVisible()

    // Staff again: the code box. Then the missing papers.
    await page.reload()
    await box.getByRole('button', { name: 'See details and files' }).click()
    await expect(dialog.getByLabel('Code')).toBeVisible()
    await staffBox()
    await page.keyboard.press('Escape')
    await box.getByRole('button', { name: 'New link for another bank' }).click()
    await staffBox()
    await page.keyboard.press('Escape')
    await box.getByRole('button', { name: /^Change/ }).click()
    await staffBox()
    await page.keyboard.press('Escape')
    await box.getByRole('button', { name: 'Ask for missing papers' }).click()
    await note(page, 'dialog')
    await expect(dialog.locator('legend .mf-star')).toHaveCount(1)
    await dialog.getByRole('checkbox', { name: 'PAN card' }).check()
    await dialog.getByRole('button', { name: 'Save and get the link' }).click()
    await expect(dialog).toContainText('Send the link to the customer')
    await customer.clearCookies()
    await c.goto('about:blank')
    await c.goto(url)
    await c.getByLabel('Your mobile number').fill(MOBILE)
    await c.keyboard.press('Enter')
    await expect(c.locator('ol li')).toHaveText([/PAN card\s\*/])

    // The bank's page asks for everything on it.
    await c.goto(url.replace(/\/documents\/.*/, '/lender/MFS-222222#nothing'))
    await expect(c.getByLabel('Access code')).toBeVisible()
    await note(c)
    agree(await questions(c))
    await c.getByRole('button', { name: 'Open the documents' }).click()
    await expect(c.getByLabel('Access code')).toBeFocused()
    expect((await questions(c)).every((x) => x.star && x.wrong)).toBe(true)
  } finally {
    await customer.close()
    await visitor.dispose()
    await page.request.delete(`/api/leads/${id}`, { headers })
  }
})
