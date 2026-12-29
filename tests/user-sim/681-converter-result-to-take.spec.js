// /create/file-converter on a phone: once something is made, Download leads and
// is fully on screen, and the Aspect link carries the picture's own size.
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'
import { SIZES, add, shown, png, serveCore, makeFrames, expectWhollyShown, expectLeads } from './converter-phone-helpers.js'

const PERSONA = 'someone converting a picture on a phone'
const ROUTE = '/create/file-converter'
test.use({ hasTouch: true, isMobile: true })

for (const viewport of SIZES) {
  test.describe(`${viewport.width}x${viewport.height}`, () => {
    test.use({ viewport })

    // BREAK: in FileConverter.jsx set `const done = false` (the `const done = oneColumn && …` line).
    test('Convert leads before, Download leads after, and Aspect gets the size', async ({ page }) => {
      watch(page, PERSONA)
      await go(page, ROUTE)
      await add(page, await png(page, 'shop.png', 1600, 1200))
      const convert = shown(page).getByRole('button', { name: 'Convert 1 image' })
      await expect(convert).toHaveClass(/fc-btn--primary/)
      await convert.tap()
      const bar = shown(page).locator('.fc-actionbar-row')
      const download = bar.getByRole('button', { name: /^Download/ })
      await expectLeads(download, bar.getByRole('button', { name: 'Convert again' }))
      await expectWhollyShown(download)

      // BREAK: drop `?w=…&h=…` from the Link in FileConverter.jsx `nextLinks`.
      await shown(page).getByRole('link', { name: 'resize with Aspect and Resolution' }).tap()
      await expect(page).toHaveURL(/\/create\/aspect-ratio\?w=1600&h=1200$/)
      await expect(page.getByRole('textbox', { name: 'Type width' })).toHaveValue(/1600/)
      await expect(page.getByRole('textbox', { name: 'Type height' })).toHaveValue(/1200/)
      await page.goBack()
      await expect(shown(page).locator('.fc-dl')).toBeVisible()
    })

    // BREAK: in AnimationBuilder.jsx set `const downloadInBar = false`.
    test('after a GIF build Download GIF leads and is on screen', async ({ page }) => {
      test.setTimeout(150_000)
      watch(page, PERSONA)
      await serveCore(page, { delayMs: 1500 })
      await go(page, ROUTE)
      await page.getByRole('tab', { name: 'Animation', exact: true }).tap()
      await shown(page).locator('input[type=file]').first().setInputFiles(await makeFrames(page))
      await shown(page).getByRole('button', { name: 'Build GIF' }).tap()
      // About 9 MB is downloaded; 32 MB is its unpacked size.
      // BREAK: say "about 31 MB" in JobStatus.jsx.
      await expect(shown(page).locator('.fc-status')).toContainText('about 9 MB')
      const bar = shown(page).locator('.fc-actionbar-row')
      const download = bar.getByRole('button', { name: /^Download GIF/ })
      await expect(download).toBeVisible({ timeout: 120_000 })
      await expectLeads(download, bar.getByRole('button', { name: 'Build again' }))
      await expectWhollyShown(download)
      await expect(shown(page).getByRole('button', { name: /^Download GIF/ })).toHaveCount(1)
    })
  })
}
