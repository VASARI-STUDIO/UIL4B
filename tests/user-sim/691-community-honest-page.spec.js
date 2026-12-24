// While uploading is off (src/config/communityUploads.js), Community offers no way into it, says plainly
// whose work is on show, and leaves no hole where the button was.
//
// MUTATION: set UPLOADS_OPEN to true. The first two tests skip, and 409 runs instead. Remove one of the two
// `UPLOADS_OPEN &&` guards and the matching test fails.
import { test, expect } from './base.js'
import { go, signIn, watch } from './helpers.js'
import { UPLOADS_OPEN } from '../../src/config/communityUploads.js'
import { SHOWCASE_PIECES } from '../../src/data/communityShowcase.js'

const LINE = 'Every piece here is a sample made by UI L4B; members\u2019 work isn\u2019t shown yet.'

for (const [width, height] of [[320, 568], [390, 664], [1440, 900]]) {
  test.describe(`Community at ${width}`, () => {
    test.use({ viewport: { width, height }, ...(width < 768 && { hasTouch: true, isMobile: true }) })

    test('no upload button, and the header closes up around Share your work', async ({ page }) => {
      test.skip(UPLOADS_OPEN, 'uploading is on')
      watch(page, 'a visitor reading Community')
      await go(page, '/community')
      await expect(page.locator('.cm-page')).toBeVisible()
      await expect(page.locator('main')).not.toContainText(/upload/i)
      const buttons = page.locator('.cm-head-actions > *')
      await expect(buttons).toHaveCount(1)
      const row = await page.locator('.cm-head-actions').boundingBox()
      const share = await buttons.first().boundingBox()
      expect(Math.round(row.width - share.width), 'Share your work fills its row').toBe(0)
      expect(Math.round(row.height - share.height)).toBe(0)
    })

    test('an empty profile does not point to uploading', async ({ page }) => {
      test.skip(UPLOADS_OPEN, 'uploading is on')
      watch(page, 'a member with nothing shared')
      await signIn(page, { plan: 'free' })
      await go(page, '/u/me')
      await expect(page.locator('#your-submissions')).toContainText('Share a project from your dashboard.')
      await expect(page.locator('main')).not.toContainText(/upload/i)
    })
  })
}

test('the page says whose work it is, and that is true of every piece', async ({ page }) => {
  watch(page, 'a visitor asking whose work this is')
  await go(page, '/community')
  await expect(page.locator('.cm-head .cm-sample-line')).toHaveText(LINE)
  expect([...new Set(SHOWCASE_PIECES.map((p) => p.maker))], 'someone else has a piece on show: the line is no longer true').toEqual(['uil4b'])
})
