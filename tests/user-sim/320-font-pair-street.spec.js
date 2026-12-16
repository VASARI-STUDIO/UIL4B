// Font Pair opens on the Article scene of the shared preview, and the bar carries the type-tools switcher.
//   1  Article is the selected scene, "Show faces" is off and the preview sits inline in the page
//   2  typed Preview text replaces the Article title and lead
//   3  the switcher names the three tools and marks Font Pair as the current page
//
// MUTATIONS (each should fail the spec named):
//   - start the scene on 'app' in FontPairPreview.jsx          -> 1
//   - drop `text ||` from the Article title in scenes.jsx      -> 2
//   - drop aria-current from the Font Pair link                -> 3
// (File name kept from when the page opened on a Street preset; that preset is gone.)
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'

test.describe('Font Pair · opening view', () => {
  test('opens on the Article scene with Show faces off', async ({ page }) => {
    watch(page, 'designer opening Font Pair')
    await go(page, '/create/font-pair')
    const host = page.locator('.tpv-host[data-tool="font-pair"]')
    await expect(host).toHaveAttribute('data-scene', 'article')
    await expect(host.getByRole('tab', { name: /^Article/ })).toHaveAttribute('aria-selected', 'true')
    await expect(host.getByRole('button', { name: 'Show faces' })).toHaveAttribute('aria-pressed', 'false')
    await expect(page.getByRole('button', { name: 'Street' })).toHaveCount(0)
  })

  test('typed words replace the Article title and lead', async ({ page }) => {
    watch(page, 'designer trying brand words')
    await go(page, '/create/font-pair')
    await page.getByLabel('Preview text').fill('Ship interfaces that hold up')
    const scene = page.locator('.tpv-host[data-tool="font-pair"] .ps-pane-stage')
    await expect(scene.locator('.tv-h1').first()).toContainText('Ship interfaces that hold up')
    await expect(scene).not.toContainText('Modular type scales')
  })

  test('the switcher links the three type tools', async ({ page }) => {
    watch(page, 'designer moving between type tools')
    await go(page, '/create/font-pair')
    const nav = page.getByRole('navigation', { name: 'Type tools' })
    await expect(nav.getByRole('link')).toHaveCount(3)
    await expect(nav.getByRole('link', { name: /^Font Pair, body / })).toHaveAttribute('aria-current', 'page')
    await expect(nav.getByRole('link', { name: /^Font Gallery, heading / })).toHaveAttribute('href', '/create/font-gallery')
    await expect(nav.getByRole('link', { name: /^Type Scale, scale / })).toHaveAttribute('href', '/create/type-scale')
  })
})
