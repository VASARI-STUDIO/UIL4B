// /create/3d-converter under a thumb: the page scrolls past the empty uploader
// and past a loaded model, and the output format can be chosen without
// scrolling to the panel.
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'
import { swipe } from '../helpers/touch-swipe.js'

const PERSONA = 'a designer converting a 3D model on a phone'
const ROUTE = '/create/3d-converter'
const scrollY = (page) => page.evaluate(() => window.scrollY)

test.use({ hasTouch: true, isMobile: true })

for (const size of [{ width: 360, height: 640 }, { width: 390, height: 844 }]) {
  test.describe(`${size.width}x${size.height}`, () => {
    test.use({ viewport: size })

    test('a swipe up from the empty uploader scrolls the page and opens nothing', async ({ page }) => {
      watch(page, PERSONA)
      await go(page, ROUTE)
      let choosers = 0
      page.on('filechooser', () => { choosers += 1 })
      const box = await page.getByRole('button', { name: 'Choose a file' }).boundingBox()
      await swipe(page, { x: box.x + box.width / 2, y: box.y + box.height / 2 }, { dy: -250 })
      await expect.poll(() => scrollY(page)).toBeGreaterThan(100)
      expect(choosers).toBe(0)
    })

    test('the format is chosen from the dock, and Download takes over from Convert', async ({ page }) => {
      test.setTimeout(60_000)
      watch(page, PERSONA)
      await go(page, ROUTE)
      await page.getByRole('button', { name: 'Try a sample' }).click()
      await expect(page.getByTestId('v3d-facts')).toBeVisible({ timeout: 35_000 })
      await page.evaluate(() => window.scrollTo(0, 0))

      const format = page.getByRole('button', { name: /^Output format/ })
      await expect(format).toBeInViewport({ ratio: 1 })
      await format.tap()
      await page.getByRole('option', { name: 'OBJ' }).tap()
      await page.getByTestId('v3d-convert').tap()
      await expect(page.getByTestId('v3d-result')).toContainText('.obj')
      await expect(page.getByTestId('v3d-download')).toBeInViewport({ ratio: 1 })
    })

    test('a swipe up that starts on a loaded model scrolls the page', async ({ page }) => {
      test.setTimeout(60_000)
      watch(page, PERSONA)
      await go(page, ROUTE)
      await page.getByRole('button', { name: 'Try a sample' }).click()
      await expect(page.getByTestId('v3d-facts')).toBeVisible({ timeout: 35_000 })
      await page.evaluate(() => window.scrollTo(0, 0))
      const model = await page.locator('canvas').first().boundingBox()
      const from = { x: model.x + model.width / 2, y: model.y + model.height / 2 }
      await swipe(page, from, { dy: -250 })
      await expect.poll(() => scrollY(page)).toBeGreaterThan(100)
    })
  })
}
