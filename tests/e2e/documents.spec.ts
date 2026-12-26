import { existsSync, mkdirSync } from 'node:fs'
import { expect, test, type Browser, type BrowserContext, type Page } from '@playwright/test'
import { codeFor, db, DETAILS, pdfFile, pngFile, q } from '../support/documents'

/** The whole journey in browsers: staff ask, the customer sends, the bank downloads, staff ask for more and switch off. */
/** DOC_SHOTS=<folder> saves a picture of every screen, DOC_SIZE=360x740 sets the size of the window. */
const SHOTS = process.env.DOC_SHOTS
const [width, height] = (process.env.DOC_SIZE ?? '').split('x').map(Number)
const shot = async (page: Page, name: string, full = true) => {
  if (!SHOTS) return
  if (!existsSync(SHOTS)) mkdirSync(SHOTS, { recursive: true })
  await page.waitForTimeout(250)
  await page.screenshot({ path: `${SHOTS}/doc-${name}-${page.viewportSize()!.width}.png`, fullPage: full })
}

/** Notes every address this browser asks for, and every message in its console. */
function watch(context: BrowserContext) {
  const urls: string[] = []
  const complaints: string[] = []
  context.on('request', (r) => urls.push(r.url()))
  context.on('page', (p) => {
    p.on('console', (m) => m.type() === 'error' && complaints.push(m.text()))
    p.on('pageerror', (e) => complaints.push(String(e)))
  })
  return { urls, complaints }
}

/** Everything that can be pressed is at least 44 px high, and nothing sticks out at the side. */
async function comfortable(page: Page) {
  const small = await page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('button, a, input:not([type=file]), select, textarea')]
      .map((el) => ({ el, box: (el.closest('label') ?? el).getBoundingClientRect() }))
      .filter(({ box, el }) => box.height > 0 && box.height < 43.5 && !el.closest('.sr-only') && !el.classList.contains('sr-only'))
      .map(({ el, box }) => `${el.tagName} "${el.textContent?.slice(0, 40)}" ${box.height}`))
  expect(small).toEqual([])
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0)
}

async function fillScreen(page: Page, group: keyof ReturnType<typeof DETAILS>, mark: string) {
  const v = DETAILS(mark)[group] as Record<string, string>
  for (const [key, value] of Object.entries(v)) {
    const box = page.locator(`#f-${key}`)
    if (value === 'yes') await page.getByRole('checkbox', { name: key === 'aadhaarSame' ? /linked to my Aadhaar/ : /same/ }).check()
    else if (['maritalStatus', 'residence'].includes(key)) await page.getByRole('radio', { name: value }).check()
    else if (['qualification', 'sinceMonth'].includes(key)) await box.selectOption(value)
    else await box.fill(value)
  }
}
const small = async (browser: Browser, page: Page) => browser.newContext({ viewport: page.viewportSize()!, baseURL: test.info().project.use.baseURL, extraHTTPHeaders: { 'X-Forwarded-For': `192.0.2.${1 + Math.floor(Math.random() * 250)}` } })

test.describe('customers\' documents', () => {
  test.setTimeout(180_000)
  test.afterAll(() => db.end())

  test('from the first question to the bank', async ({ page, browser, baseURL }) => {
    if (width && height) await page.setViewportSize({ width, height })
    const mark = `Tarkova${Date.now()}`
    const headers = { Origin: baseURL! }
    await q("delete from enquiry_attempts where ip_hash like 'docs:%'")
    await q('delete from authenticators where user_id = (select id from users where email = $1)', process.env.ADMIN_EMAIL)
    await q("delete from authenticators where confirmed_at is not null")
    page.on('dialog', (d) => void d.accept())
    await page.goto('/admin/login')
    await page.fill('#field-email', process.env.ADMIN_EMAIL!)
    await page.fill('#field-password', process.env.ADMIN_PASSWORD!)
    await page.click('button[type=submit]')
    await expect(page.locator('.mf-home')).toBeVisible()
    const { id } = (await (await page.request.post('/api/leads', { headers, data: { name: `Asha ${mark}`, phone: '9000000081', employmentType: 'Salaried' } })).json()).doc
    const contexts: BrowserContext[] = []
    try {
      // Staff ask.
      await page.goto(`/admin/collections/leads/${id}`)
      const box = page.locator('.mf-docs')
      await box.getByRole('button', { name: 'Ask for documents' }).click()
      const dialog = page.getByRole('dialog')
      await expect(dialog.getByRole('checkbox', { name: 'PAN card' })).toBeChecked()
      await shot(page, 'admin-1-ask', false)
      await dialog.getByRole('checkbox', { name: /Salary slips/ }).uncheck()
      await dialog.getByRole('checkbox', { name: /present address/ }).uncheck()
      await dialog.getByLabel('Message to the customer').fill('Please use the bank account where your salary comes in.')
      await dialog.getByRole('button', { name: 'Make the link' }).click()
      await expect(dialog).toContainText('Send the link to the customer')
      await shot(page, 'admin-2-link', false)
      const message = await dialog.locator('.mf-share__text, pre, p, textarea').allInnerTexts()
      const url = (message.join('\n').match(/https?:\/\/\S+\/documents\/\S+/) ?? [''])[0]
      expect(url).toContain('/documents/MFS-')
      await expect(dialog.getByRole('link', { name: /WhatsApp/ })).toHaveAttribute('href', /^whatsapp:\/\/send/)
      await page.keyboard.press('Escape')
      await expect(box).toContainText('0 of 8 done')

      // The customer, on another phone.
      const phone = await small(browser, page)
      contexts.push(phone)
      const seen = watch(phone)
      const c = await phone.newPage()
      await c.goto(url)
      await expect(c.getByRole('heading', { name: 'Send your documents for your loan' })).toBeFocused()
      expect(new URL(c.url()).hash).toBe('')
      await shot(c, 'customer-01-confirm')
      await comfortable(c)
      await c.getByRole('button', { name: 'Continue' }).click()
      await expect(c.getByText('Write your 10-digit mobile number')).toBeVisible()
      await expect(c.getByLabel('Your mobile number')).toBeFocused()
      await c.getByLabel('Your mobile number').fill('9111111111')
      await c.keyboard.press('Enter')
      await expect(c.getByText('do not fit together')).toBeVisible()
      await shot(c, 'customer-02-wrong')
      await c.getByLabel('Your mobile number').fill('90000 00081')
      await c.keyboard.press('Enter')
      await expect(c.getByRole('heading', { name: 'This is what we need' })).toBeVisible()
      await expect(c.getByText('where your salary comes in')).toBeVisible()
      await shot(c, 'customer-03-list')
      await comfortable(c)

      await c.getByRole('button', { name: 'Start' }).click()
      await c.getByRole('button', { name: 'Save and continue' }).click()
      await expect(c.getByText('5 answers need a correction.')).toBeVisible()
      await expect(c.getByLabel('Your full name')).toBeFocused()
      await shot(c, 'customer-04-errors')
      for (const group of ['about', 'contact', 'home', 'work', 'loan'] as const) {
        await fillScreen(c, group, mark)
        await comfortable(c)
        await shot(c, `customer-05-${group}`)
        if (group === 'contact') {
          // The connection breaks: the answers stay. A reload loses nothing either.
          await phone.setOffline(true)
          await c.getByRole('button', { name: 'Save and continue' }).click()
          await expect(c.getByText('Your answers are still here on your phone')).toBeVisible()
          await phone.setOffline(false)
          await c.reload()
          await expect(c.getByLabel('Your personal email')).toHaveValue('asha.test@example.com')
        }
        await c.getByRole('button', { name: 'Save and continue' }).click()
      }

      // Files: a photo, a wrong file, a lost connection, a PDF with a password.
      await expect(c.getByRole('heading', { name: 'PAN card' })).toBeFocused()
      await shot(c, 'customer-06-pan')
      await c.getByTestId('chooser').setInputFiles({ name: 'letter.docx', mimeType: 'application/msword', buffer: Buffer.from('PK\u0003\u0004'.padEnd(500)) })
      await expect(c.getByText('We can only take a PDF or a photo')).toBeVisible()
      await shot(c, 'customer-07-wrong-file')
      await c.getByRole('button', { name: 'Remove letter.docx' }).click()
      const [picker] = await Promise.all([c.waitForEvent('filechooser'), c.getByRole('button', { name: 'Take a photo' }).click()])
      expect(await picker.element().getAttribute('capture')).toBe('environment')
      await picker.setFiles({ name: 'camera.png', mimeType: 'image/png', buffer: pngFile() })
      await expect(c.getByText('Saved, Picture')).toBeVisible()
      await comfortable(c)
      await c.getByRole('button', { name: 'Continue' }).click()

      await expect(c.getByRole('heading', { name: 'Masked Aadhaar' })).toBeVisible()
      await shot(c, 'customer-08-aadhaar')
      await phone.setOffline(true)
      await c.getByTestId('chooser').setInputFiles({ name: 'masked.pdf', mimeType: 'application/pdf', buffer: pdfFile(`Aadhaar ${mark}`, 300_000) })
      await expect(c.getByText('No internet. We will try again by ourselves.')).toBeVisible()
      await shot(c, 'customer-09-offline')
      // The next screen is open meanwhile; the file goes out as soon as the network is back.
      await c.getByRole('button', { name: 'Continue' }).click()
      await expect(c.getByRole('heading', { name: 'Bank statement' })).toBeVisible()
      await phone.setOffline(false)
      await c.getByTestId('chooser').setInputFiles([
        { name: 'April to June.pdf', mimeType: 'application/pdf', buffer: pdfFile(`Bank one ${mark}`, 900_000) },
        { name: 'July to September.pdf', mimeType: 'application/pdf', buffer: pdfFile(`Bank two ${mark}`, 0, true) },
      ])
      await expect(c.getByLabel('Password of this PDF')).toBeVisible()
      await shot(c, 'customer-10-password')
      await comfortable(c)
      await c.getByLabel('Password of this PDF').fill('test-pdf-word')
      await c.keyboard.press('Enter')
      await expect(c.getByText('Password saved')).toBeVisible()
      // The phone closed the page: the same tab goes on where it was.
      await c.reload()
      await expect(c.getByRole('heading', { name: 'Bank statement' })).toBeVisible()
      await expect(c.getByText('Saved, PDF')).toHaveCount(2)
      await c.goBack()
      await c.goForward()
      await c.getByRole('button', { name: 'Continue' }).click()

      await expect(c.getByRole('heading', { name: 'Check and send' })).toBeVisible()
      await shot(c, 'customer-11-send')
      await comfortable(c)
      await c.getByRole('button', { name: 'Send my documents' }).click()
      await expect(c.getByText('Please tick this box so that')).toBeVisible()
      await c.getByRole('checkbox').check()
      await c.getByRole('button', { name: 'Send my documents' }).click()
      await expect(c.getByRole('heading', { name: 'We have everything' })).toBeVisible()
      await shot(c, 'customer-12-done')
      expect(await c.evaluate(() => Object.keys(sessionStorage).length + Object.keys(localStorage).length)).toBe(0)
      await c.reload()
      await expect(c.getByRole('heading', { name: 'We have everything' })).toBeVisible()
      const second = await (await small(browser, page)).newPage()
      contexts.push(second.context())
      await second.goto(url)
      await second.getByLabel('Your mobile number').fill('9000000081')
      await second.getByRole('button', { name: 'Continue' }).click()
      await expect(second.getByText('If you have already sent everything')).toBeVisible()

      // Staff: set up the authenticator, read, and get the bank's link.
      await page.reload()
      await expect(box).toContainText('Everything is here')
      await box.getByRole('button', { name: 'See details and files' }).click()
      await expect(dialog).toContainText('Set up your authenticator app')
      await shot(page, 'admin-3-setup', false)
      const key = await dialog.locator('ol code').innerText()
      await dialog.getByLabel('Code').fill('000000')
      await dialog.getByRole('button', { name: 'Finish' }).click()
      await expect(dialog.getByRole('alert')).toContainText('not right')
      await dialog.getByLabel('Code').fill(codeFor(key))
      await page.keyboard.press('Enter')
      await expect(dialog.locator('.mf-code__recovery li')).toHaveCount(10)
      await shot(page, 'admin-4-recovery', false)
      await expect(dialog.getByRole('button', { name: 'Go on' })).toBeDisabled()
      await dialog.getByLabel('I have saved these codes').check()
      await dialog.getByRole('button', { name: 'Go on' }).click()
      const details = box.locator('.mf-docs__details')
      await expect(details).toContainText(`Asha ${mark}`)
      await expect(details).toContainText('test-pdf-word')
      await shot(page, 'admin-5-details')
      const [pan] = await Promise.all([page.waitForEvent('download'), details.getByRole('button', { name: 'Download PAN.png' }).click()])
      expect(pan.suggestedFilename()).toBe('PAN.png')
      const [pdf] = await Promise.all([page.waitForEvent('download'), details.getByRole('button', { name: 'Details as PDF' }).click()])
      if (SHOTS) await pdf.saveAs(`${SHOTS}/details.pdf`)
      await box.getByRole('button', { name: 'New link for another bank' }).click()
      await dialog.getByLabel('Bank and person').fill('Test Bank, Vijay Nagar')
      await shot(page, 'admin-6-new-link', false)
      await dialog.getByRole('button', { name: 'Make the link' }).click()
      await expect(dialog).toContainText('Send to Test Bank, Vijay Nagar')
      await shot(page, 'admin-7-share', false)
      const share = await dialog.innerText()
      const bankUrl = share.match(/https?:\/\/\S+\/lender\/\S+/)![0]
      const code = share.match(/[2-9A-Z]{4}-[2-9A-Z]{4}(?!\S)/)![0]
      await page.keyboard.press('Escape')

      // The bank officer.
      const desk = await small(browser, page)
      contexts.push(desk)
      const bankSeen = watch(desk)
      const b = await desk.newPage()
      await b.goto(bankUrl)
      expect(new URL(b.url()).hash).toBe('')
      await shot(b, 'lender-1-open')
      await comfortable(b)
      await b.getByLabel(/code/i).fill('AAAA-AAAA')
      await b.getByLabel(/your name/i).fill('Nina Officer')
      await b.getByLabel(/^(your )?bank/i).fill('Test Bank')
      await b.getByLabel(/email/i).fill('nina@testbank.example')
      await b.keyboard.press('Enter')
      await expect(b.getByText('do not fit together')).toBeVisible()
      await shot(b, 'lender-2-wrong')
      await b.getByLabel(/code/i).fill(code.toLowerCase())
      await b.keyboard.press('Enter')
      await expect(b.getByText(`Asha ${mark}`)).toBeVisible()
      await shot(b, 'lender-3-file')
      await comfortable(b)
      const [zip] = await Promise.all([b.waitForEvent('download'), b.getByRole('link', { name: /ZIP/ }).click()])
      expect(zip.suggestedFilename()).toMatch(/^MFS-[2-9A-Z]{6}\.zip$/)
      const [statement] = await Promise.all([b.waitForEvent('download'), b.getByRole('link', { name: /Bank-statement-1\.pdf/ }).click()])
      expect(statement.suggestedFilename()).toBe('Bank-statement-1.pdf')

      // Staff see it, switch the link off, and ask for one more paper.
      await page.reload()
      await expect(box).toContainText('Nina Officer')
      const link = box.locator('.mf-docs__links li', { hasText: 'Vijay Nagar' })
      await expect(link).toContainText('2 downloads')
      await shot(page, 'admin-8-after')
      await link.getByRole('button', { name: /Change/ }).click()
      await shot(page, 'admin-9-change', false)
      await dialog.getByRole('button', { name: /Switch off/ }).click()
      await expect(link).toContainText('Switched off')
      await b.reload()
      await expect(b.getByText(`Asha ${mark}`)).toHaveCount(0)
      await box.getByRole('button', { name: 'Ask for missing papers' }).click()
      await dialog.getByRole('checkbox', { name: /Bank statement/ }).check()
      await dialog.getByRole('button', { name: 'Save and get the link' }).click()
      await expect(dialog).toContainText('Send the link to the customer')
      await page.keyboard.press('Escape')
      await second.goto('about:blank')
      await second.goto(url)
      await second.getByLabel('Your mobile number').fill('9000000081')
      await second.getByRole('button', { name: 'Continue' }).click()
      await expect(second.getByRole('heading', { name: 'We need a few more papers' })).toBeVisible()
      await second.getByRole('button', { name: /Start|Continue/ }).click()
      await expect(second.getByText('Sent earlier')).toHaveCount(2)
      await shot(second, 'customer-13-again')

      // No other website was asked for anything, no address held a secret, and no script or style was refused.
      const secrets = [url, bankUrl].map((u) => new URL(u).hash.slice(1))
      for (const { urls, complaints } of [seen, bankSeen]) {
        expect(urls.filter((u) => !u.startsWith(baseURL!) && !/^(blob|data):/.test(u))).toEqual([])
        expect(urls.filter((u) => secrets.some((s) => u.includes(s)) || u.includes(mark) || u.includes(code))).toEqual([])
        expect(complaints.filter((t) => /Content.Security|Error:|hydrat/i.test(t))).toEqual([])
      }
    } finally {
      for (const c of contexts) await c.close()
      await page.request.delete(`/api/leads/${id}`, { headers })
    }
  })
})
