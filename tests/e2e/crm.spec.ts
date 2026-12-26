import { expect, test } from '@playwright/test'

/** The daily path of the lead desk in a browser, on a phone and on a computer. */
test('move a lead from the menu, then note and follow up on its page', async ({ page, baseURL }) => {
  const headers = { Origin: baseURL! }
  const name = `Desk lead ${Date.now()}`
  await page.goto('/admin/login')
  await page.fill('#field-email', process.env.ADMIN_EMAIL!)
  await page.fill('#field-password', process.env.ADMIN_PASSWORD!)
  await page.click('button[type=submit]')
  await expect(page.locator('.mf-home')).toBeVisible()
  const made = await page.request.post('/api/leads', { headers, data: { name, phone: '9000000078' } })
  const { id } = (await made.json()).doc
  try {
    await page.goto(`/admin/collections/leads?view=board&q=${encodeURIComponent(name)}`)
    const contacted = page.locator('.mf-column[data-stage=contacted]')
    await page.getByRole('button', { name: `Move ${name}` }).click()
    await page.getByRole('dialog').getByRole('button', { name: 'Contacted' }).click()
    await expect(contacted.locator(`[data-lead="${id}"]`)).toHaveCount(1)
    await expect(page.getByText(`${name}: Contacted`)).toBeVisible()

    await page.goto(`/admin/collections/leads/${id}`)
    const panel = page.locator('.mf-lead')
    await expect(panel.getByRole('button', { name: 'Contacted' })).toHaveAttribute('aria-pressed', 'true')
    await panel.getByLabel('Quick note').fill('Send the list')
    await panel.getByRole('button', { name: 'Add note' }).click()
    await expect(panel.locator('.mf-timeline')).toContainText('Send the list')
    await panel.getByRole('button', { name: 'Tomorrow' }).click()
    await expect(panel.locator('.mf-due')).toHaveText('Tomorrow')
    await panel.getByRole('button', { name: 'WhatsApp' }).click()
    await expect(page.getByRole('dialog').getByRole('link').first()).toHaveAttribute('href', /^https:\/\/wa\.me\/919000000078/)
  } finally {
    await page.request.delete(`/api/leads/${id}`, { headers })
  }
})
