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

for (const [width, height] of [[390, 664], [1440, 900]]) {
  test.describe(`small links at ${width}`, () => {
    test.use({ viewport: { width, height }, ...(width < 768 && { hasTouch: true, isMobile: true }) })
    // MUTATION: delete the `.cm-hit::before` or `.cm-back::before` rule in community.css and this fails.
    test('the maker link and the back link take a press 24px high, and leave the title its own', async ({ page }) => {
      watch(page, 'a visitor pressing a small link')
      const reach = (sel) => page.locator(sel).first().evaluate((el) => {
        el.scrollIntoView({ block: 'center' })
        const b = el.getBoundingClientRect()
        const x = b.x + b.width / 2
        const hits = (y) => { const at = document.elementFromPoint(x, y); return !!at && el.contains(at) }
        let up = 0, down = 0
        const mid = b.y + b.height / 2
        while (up < 40 && hits(mid - up - 1)) up += 1
        while (down < 40 && hits(mid + down + 1)) down += 1
        return up + down + 1
      })
      await go(page, '/community')
      await expect(page.locator('.cm-grid .cm-tile').first()).toBeVisible()
      expect(await reach('.cm-maker-link'), 'maker link').toBeGreaterThanOrEqual(24)
      expect(await page.locator('.cm-tile-title').first().evaluate((el) => {
        const b = el.getBoundingClientRect()
        return el.contains(document.elementFromPoint(b.x + 20, b.bottom - 3))
      }), 'the title keeps its own area').toBe(true)
      await go(page, '/u/uil4b')
      await expect(page.locator('.cm-back')).toBeVisible()
      expect(await reach('.cm-back'), 'back link').toBeGreaterThanOrEqual(24)
    })
  })
}
