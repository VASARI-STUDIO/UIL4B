import { createServer } from 'vite'
import { test, expect } from './base.js'
import { watch } from './helpers.js'

// A test-local Vite page: no app route, registry or production build input.
// The repo's normal Playwright preview can keep running independently.
let fixtureServer
let fixtureUrl
test.beforeAll(async () => {
  fixtureServer = await createServer({
    configFile: false,
    root: process.cwd(),
    cacheDir: 'tests/user-sim/fixtures/.tool-previews-vite',
    server: { host: '127.0.0.1', port: 0, hmr: false },
    optimizeDeps: { include: ['react', 'react-dom/client'] },
  })
  await fixtureServer.listen()
  fixtureUrl = `${fixtureServer.resolvedUrls.local[0]}tests/user-sim/fixtures/tool-previews-shell.html`
})
test.afterAll(async () => { await fixtureServer?.close() })
test.beforeEach(async ({ page }) => {
  watch(page, 'creator inspecting the shared preview')
  // Deterministic clipboard transport; the real page callback still awaits it.
  await page.addInitScript(() => {
    window.previewClipboard = ''
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: {
      writeText: async (text) => { window.previewClipboard = text },
    } })
  })
  await page.goto(fixtureUrl)
  await expect(page.getByRole('heading', { name: 'Shared preview fixture' })).toBeVisible()
})

async function expectRatio(page, width, height) {
  const viewport = page.locator('.tp-viewport')
  await expect(viewport).toHaveAttribute('data-logical-width', String(width))
  await expect(viewport).toHaveAttribute('data-logical-height', String(height))
  await expect.poll(async () => Number(await viewport.getAttribute('data-fit-scale'))).toBeGreaterThan(0)
  const bounds = await viewport.boundingBox()
  expect(Math.abs(bounds.width / bounds.height - width / height)).toBeLessThan(0.002)
  const stage = await page.locator('.tp-stage').boundingBox()
  expect(bounds.width).toBeLessThanOrEqual(stage.width + 1)
  expect(bounds.height).toBeLessThanOrEqual(stage.height + 1)
}

test('keyboard use selection preserves edits, fits true ratios and keeps one live scene', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.getByLabel('Edited text').fill('Save changes')
  await expectRatio(page, 1440, 900)
  const app = page.getByRole('navigation', { name: 'Preview uses' }).getByRole('button', { name: 'App screen' })
  await app.focus()
  await expect(app).toBeFocused()
  expect(await app.evaluate((element) => getComputedStyle(element).outlineStyle)).not.toBe('none')
  await page.keyboard.press('Enter')
  await expect(app).toHaveAttribute('aria-current', 'true')
  await expect(app).toBeFocused()
  await expectRatio(page, 390, 844)
  await expect(page.getByTestId('live-scene')).toHaveCount(1)
  await expect(page.getByTestId('live-scene')).toContainText('Save changes')
  await expect(page.locator('body')).toHaveAttribute('data-live-scenes', '1')
  await expect(page.getByLabel('Page callback calls')).toHaveText('0')
  await page.getByRole('button', { name: 'Square proof' }).focus()
  await page.keyboard.press('Space')
  await expectRatio(page, 1000, 1000)
})

test('phone list and back restore focus without changing the logical desktop ratio', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  const nav = page.getByRole('navigation', { name: 'Preview uses' })
  await expect(nav).toBeVisible()
  await expect(page.locator('.tp-content')).toBeHidden()
  await nav.getByRole('button', { name: 'Website hero' }).click()
  await expect(nav).toBeHidden()
  await expect(page.getByRole('heading', { name: 'Website hero', exact: true })).toBeFocused()
  await expectRatio(page, 1440, 900)
  await page.getByRole('button', { name: 'Inspect at logical size' }).click()
  await expect(page.locator('.tp-viewport')).toHaveAttribute('data-fit-scale', '1')
  await expect(page.locator('.tp-stage')).toHaveCSS('overflow', 'auto')
  await page.getByRole('button', { name: 'Fit preview' }).click()
  await page.getByRole('button', { name: 'Back to uses' }).click()
  await expect(nav.getByRole('button', { name: 'Website hero' })).toBeFocused()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
})

test('interactive scene receives pointer and keyboard input across use switches', async ({ page }) => {
  const rotate = page.getByRole('button', { name: 'Rotate model' })
  await rotate.click()
  await page.keyboard.press('ArrowRight')
  await expect(page.getByLabel('Viewer interactions')).toHaveText('2')
  await page.getByRole('button', { name: 'App screen', exact: true }).click()
  await expect(page.getByLabel('Viewer interactions')).toHaveText('2')
  await rotate.focus()
  await page.keyboard.press('Enter')
  await expect(page.getByLabel('Viewer interactions')).toHaveText('3')
})

test('export waits, prevents duplicate callbacks and reports clipboard success', async ({ page }) => {
  await page.getByLabel('Edited text').fill('Edit delivery details')
  await page.getByLabel('Result ready').uncheck()
  await expect(page.getByRole('button', { name: 'Copy text' })).toBeDisabled()
  await page.getByLabel('Result ready').check()
  await page.getByLabel('Page busy').check()
  await expect(page.getByRole('button', { name: 'Exporting...' })).toBeDisabled()
  await page.getByLabel('Page busy').uncheck()
  await page.getByRole('button', { name: 'Copy text' }).dblclick()
  await expect(page.getByRole('button', { name: 'Exporting...' })).toBeDisabled()
  await expect(page.locator('.tp-status')).toHaveText('Export in progress.')
  await expect(page.getByLabel('Page callback calls')).toHaveText('1')
  await page.getByRole('button', { name: 'Finish export' }).click()
  await expect(page.locator('.tp-status')).toHaveText('Export complete.')
  await expect(page.getByLabel('Exported text')).toHaveText('Edit delivery details')
  expect(await page.evaluate(() => window.previewClipboard)).toBe('Edit delivery details')
})

test('failed export retains edits, can retry and does not claim gate cancellation succeeded', async ({ page }) => {
  await page.getByLabel('Edited text').fill('Choose a pickup address')
  await page.getByRole('button', { name: 'Copy text' }).click()
  await page.getByRole('button', { name: 'Fail export' }).click()
  await expect(page.locator('.tp-status')).toContainText('Export failed.')
  await expect(page.getByLabel('Edited text')).toHaveValue('Choose a pickup address')
  await page.getByRole('button', { name: 'Copy text' }).click()
  await page.getByRole('button', { name: 'Cancel export' }).click()
  await expect(page.locator('.tp-status')).toBeEmpty()
  await page.getByRole('button', { name: 'Copy text' }).click()
  await page.getByRole('button', { name: 'Finish export' }).click()
  await expect(page.locator('.tp-status')).toHaveText('Export complete.')
  await expect(page.getByLabel('Page callback calls')).toHaveText('3')
})

test('switching destination during export stays busy and does not show stale success', async ({ page }) => {
  await page.getByRole('button', { name: 'Copy text' }).click()
  await page.getByRole('button', { name: 'App screen', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Exporting...' })).toBeDisabled()
  await page.getByRole('button', { name: 'Finish export' }).click()
  await expect(page.getByRole('button', { name: 'Copy text' })).toBeEnabled()
  await expect(page.locator('.tp-status')).toBeEmpty()
  await expect(page.getByLabel('Page callback calls')).toHaveText('1')
})

test('loading, error and reduced motion retain the live child', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.getByRole('button', { name: 'Toggle loading' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Loading preview...' })).toBeVisible()
  await expect(page.getByTestId('live-scene')).toHaveCount(1)
  await page.getByRole('button', { name: 'Toggle loading' }).click()
  await page.getByRole('button', { name: 'Toggle error' }).click()
  await expect(page.getByRole('alert')).toHaveText('Preview unavailable. Try again.')
  await page.getByRole('button', { name: 'Toggle error' }).click()
  await expect(page.getByTestId('live-scene')).toBeVisible()
  expect(await page.getByRole('button', { name: 'Copy text' }).evaluate((element) => getComputedStyle(element).transitionDuration)).toBe('0s')
})
