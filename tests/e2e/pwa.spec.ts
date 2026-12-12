import { expect, test } from '@playwright/test'

test('the installed game can start from its manifest URL while offline', async ({
  page,
  context,
  browserName,
}) => {
  await page.goto('/')
  const manifestHref = await page.locator('link[rel="manifest"]').getAttribute('href')
  if (!manifestHref) throw new Error('Missing web app manifest')
  const manifestUrl = new URL(manifestHref, page.url())
  const response = await page.request.get(manifestUrl.href)
  expect(response.ok()).toBe(true)
  const manifest = await response.json()
  expect(manifest.display).toBe('standalone')
  const start = new URL(manifest.start_url, manifestUrl).href
  expect(start).toBe(page.url())
  for (const size of ['192x192', '512x512']) {
    const icon = manifest.icons.find((icon: { sizes: string }) => icon.sizes === size)
    expect(icon).toBeDefined()
    const artwork = await page.request.get(new URL(icon.src, manifestUrl).href)
    expect(artwork.headers()['content-type']).toContain('image/png')
    expect(artwork.ok()).toBe(true)
  }

  await page.waitForFunction(() => navigator.serviceWorker.controller !== null)
  expect(await page.evaluate(() => navigator.serviceWorker.controller?.scriptURL)).toBe(
    new URL('sw.js', start).href,
  )
  if (browserName === 'chromium') {
    const cdp = await context.newCDPSession(page)
    const result = await cdp.send('Page.getInstallabilityErrors')
    expect(result.installabilityErrors).toEqual([])
    await cdp.detach()
  }
  await context.setOffline(true)
  const installed = await context.newPage()
  await installed.goto(start)
  await installed.getByRole('button', { name: 'ゲームを始める' }).click()
  await expect(installed.getByRole('button', { name: '入学する' })).toBeVisible()
})
