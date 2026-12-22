// One unreadable file in a batch: the others finish, it is named as skipped with
// a retry, the counts are right and Crop still works.
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'
import { SIZES, add, shown, png, expectWhollyShown } from './converter-phone-helpers.js'

test.use({ hasTouch: true, isMobile: true })
const bad = { name: 'bad.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('not a picture') }

for (const viewport of SIZES) {
  test.describe(`${viewport.width}x${viewport.height}`, () => {
    test.use({ viewport })

    // BREAK: in FileConverter.jsx make `first` read `items[0]` again, or drop
    // the `fc-skipped` block from the action bar.
    test('a bad file first is skipped and named, and Crop still works', async ({ page }) => {
      watch(page, 'someone converting a folder of photos')
      await go(page, '/create/file-converter')
      await add(page, [bad, await png(page, 'one.png', 400, 300), await png(page, 'two.png', 300, 400)])
      await expect(shown(page).getByRole('button', { name: 'Crop the picture' })).toBeEnabled()
      await shown(page).getByRole('button', { name: 'Convert 2 images' }).tap()
      const skipped = shown(page).locator('.fc-skipped')
      await expect(skipped).toContainText('1 skipped: bad.jpg')
      await expect(page.locator('.toast.show')).toContainText('Converted 2 images. 1 skipped')
      const download = shown(page).getByRole('button', { name: /^Download ZIP \(2\)/ })
      await expect(download).toHaveClass(/fc-btn--primary/)
      await expectWhollyShown(download)
      const retry = skipped.getByRole('button', { name: 'Retry' })
      expect((await retry.boundingBox()).height).toBeGreaterThanOrEqual(44)
      await retry.tap()
      await expect(shown(page).locator('.fc-queue'), 'focus stays with the images').toBeFocused()
      await expect(skipped).toContainText('1 skipped: bad.jpg')
      await expect(download).toBeVisible()
    })
  })
}
