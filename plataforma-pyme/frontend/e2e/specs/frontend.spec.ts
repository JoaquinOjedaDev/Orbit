import { expect, test } from '@playwright/test'

test('personal navigation, sample businesses, and unavailable companies', async ({ page }) => {
  await page.goto('/inicio')
  await expect(page.getByRole('heading', { name: 'Welcome to your workspace' })).toBeVisible()

  await page.goto('/b/walos-demo/inicio')
  await expect(page.locator('.business-hero h2')).toHaveText('Harbor & Finch Coffee')

  await page.goto('/b/comercio-demo/inicio')
  await expect(page.locator('.business-hero h2')).toHaveText('Northline Outfitters')

  await page.goto('/b/servicios-demo/inicio')
  await expect(page.locator('.business-hero h2')).toHaveText('Juniper & Ink')

  await page.goto('/b/walos-demo/analisis')
  await expect(page.getByRole('heading', { name: 'We\'re preparing this section.' })).toBeVisible()

  await page.goto('/b/no-existe/ventas')
  await expect(page.getByRole('heading', { name: 'Company not available' })).toBeVisible()
})

test('Escape closes the drawer, restores focus, and pages fit the viewport', async ({ page }) => {
  await page.goto('/b/walos-demo/inicio')
  const trigger = page.getByRole('button', { name: 'Open Main Menu' })
  await trigger.click()
  await expect(page.getByRole('dialog', { name: 'Main menu' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog', { name: 'Main menu' })).toHaveCount(0)
  await expect(trigger).toBeFocused()

  for (const path of ['/b/walos-demo/catalogo', '/b/walos-demo/ventas', '/b/walos-demo/inventario']) {
    await page.goto(path)
    await expect(page.locator('#main-content')).toBeVisible()
    const overflow = await page.evaluate(() => ({
      documentWidth: document.documentElement.scrollWidth,
      viewportWidth: document.documentElement.clientWidth,
    }))
    expect(overflow.documentWidth, 'Horizontal overflow at ' + path).toBeLessThanOrEqual(overflow.viewportWidth + 2)
  }
})

test('company isolation and QR persistence, cancellation, and single approval with sample data', async ({ page }) => {
  const service = 'E2E sample service'
  const newQrRows = () => page.locator('.qr-demo-entry').filter({ hasText: /1,500\.00/ })
  await page.goto('/b/walos-demo/ventas')
  const salesTotal = () => page.locator('.sales-kpis > div').first().locator('strong')
  const baselineSales = Number(await salesTotal().textContent())
  const baselineQr = await page.locator('.qr-demo-entry').count()
  await page.goto('/b/walos-demo/catalogo')
  await page.getByRole('button', { name: 'Add article or service' }).click()
  await page.getByLabel('Name of article or service *').fill(service)
  await page.getByLabel('Type *').selectOption('SERVICIO')
  await page.getByLabel('List price (ARS, optional)').fill('1500,00')
  await page.getByRole('button', { name: 'Add to Catalogue' }).click()
  await expect(page.getByText(service, { exact: true })).toBeVisible()

  await page.goto('/b/comercio-demo/catalogo')
  await expect(page.getByText(service, { exact: true })).toHaveCount(0)

  async function createQr() {
    await page.goto('/b/walos-demo/ventas')
    await page.getByRole('button', { name: 'New sale' }).click()
    await page.getByLabel('Item or service 1').selectOption({ label: service + ' · Service' })
    await page.locator('.sales-payment-row').first().locator('select').first().selectOption('MERCADO_PAGO_DECLARADO')
    await page.getByLabel('Amount applied ARS').fill('1500')
    await page.getByRole('button', { name: 'Generate QR' }).click()
    await expect(page.getByRole('region', { name: 'local QR collection intent' })).toContainText('Outstanding (no charge)')
  }

  await createQr()
  await expect(page.getByRole('heading', { name: 'Sales receipt' })).toHaveCount(0)

  // The new request survives reload and stays isolated from the other company's sample requests.
  await page.reload()
  await newQrRows().getByRole('button', { name: 'See QR' }).click()
  await expect(page.getByRole('region', { name: 'local QR collection intent' })).toContainText('Outstanding (no charge)')
  await page.goto('/b/comercio-demo/ventas')
  await expect(page.getByRole('heading', { name: 'QR payments' })).toBeVisible()
  await expect(newQrRows()).toHaveCount(0)

  await page.goto('/b/walos-demo/ventas')
  await newQrRows().getByRole('button', { name: 'See QR' }).click()
  await page.getByRole('button', { name: 'Cancel Intent' }).click()
  await expect(page.getByRole('region', { name: 'local QR collection intent' })).toContainText('Canceled')
  await expect(salesTotal()).toHaveText(String(baselineSales))

  await createQr()
  await page.getByRole('button', { name: 'Simulate approval (no actual charge)' }).click()
  await expect(page.getByRole('heading', { name: 'Sales receipt' })).toBeVisible()
  await expect(salesTotal()).toHaveText(String(baselineSales + 1))
  await page.reload()
  await expect(salesTotal()).toHaveText(String(baselineSales + 1))
  await expect(page.locator('.qr-demo-entry')).toHaveCount(baselineQr + 2)
})
