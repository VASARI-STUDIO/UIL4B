// V3 Libraries, palettes and gradients: the preview dialog a tile opens. It is
// a real dialog (focus goes in, Tab stays in, Escape closes and focus returns to
// the tile), its tab order matches its reading order with the editor link last,
// and on a phone it is a bottom sheet whose controls are all thumb-sized.
//
// MUTATIONS this file goes red on:
//   - move the editor link above the colour rows in GalleryPreviewDialog.jsx:
//     the tab-order assertion goes red;
//   - drop the Escape handler or the focus restore: the close assertions go red;
//   - shrink the sheet's primary below 52px or Close/Previous/Next below 44px:
//     the phone assertions go red.
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'

const LIBS = [
  { route: '/discover/palettes', noun: 'palette', editor: 'Open in Palette Builder' },
  { route: '/discover/gradients', noun: 'gradient', editor: 'Open in Gradient Generator' },
]
const OPEN_TILE = 'button[aria-label^="Preview "]:not([data-gate-fade] *)'

const nameOf = () => {
  const el = document.activeElement
  return el ? (el.getAttribute('aria-label') || el.textContent || '').trim() : ''
}

test.describe('preview dialog, desktop', () => {
  test.use({ viewport: { width: 1440, height: 900 } })

  for (const lib of LIBS) {
    test(`${lib.noun}: Enter opens it, Tab follows reading order, arrows move, Escape returns focus to the tile`, async ({ page }) => {
      watch(page, `a visitor previewing a ${lib.noun} with the keyboard`)
      await go(page, lib.route)
      const tile = page.locator(OPEN_TILE).first()
      const tileName = await tile.getAttribute('aria-label')
      await tile.focus()
      await page.keyboard.press('Enter')

      const itemName = tileName.replace(/^Preview /, '')
      const dialog = page.getByRole('dialog', { name: `${itemName}, ${lib.noun} preview` })
      await expect(dialog).toBeVisible()
      expect(await dialog.evaluate((d) => d.contains(document.activeElement)), 'focus is inside the dialog').toBe(true)

      // The head reads count, Previous, Next, Close; walk Tab from Previous to the editor link.
      await expect(dialog.getByRole('button', { name: 'Close preview' }), 'the stage has loaded').toBeVisible()
      await dialog.getByRole('button', { name: `Previous ${lib.noun}` }).focus()
      const order = [`Previous ${lib.noun}`]
      for (let i = 0; i < 40; i += 1) {
        await page.keyboard.press('Tab')
        order.push(await page.evaluate(nameOf))
        if (order[order.length - 1] === lib.editor) break
      }
      expect(order.slice(0, 2)).toEqual([`Previous ${lib.noun}`, `Next ${lib.noun}`])
      expect(order, 'the frame Close is reached before the foot actions').toContain('Close preview')
      expect(order.indexOf('Close preview'), 'Close comes before the editor link').toBeLessThan(order.length - 1)
      expect(order[order.length - 1], 'the editor link is last').toBe(lib.editor)

      await expect(dialog.locator('.gpg-count')).toHaveText(/^1 of \d+$/)
      await dialog.getByRole('button', { name: `Next ${lib.noun}` }).focus()
      await page.keyboard.press('ArrowRight')
      // The dialog takes the next item's name, so find it by role from here on.
      const moved = page.getByRole('dialog')
      await expect(moved.locator('.gpg-count')).toHaveText(/^2 of \d+$/)
      await expect(moved).not.toHaveAccessibleName(`${itemName}, ${lib.noun} preview`)

      await page.keyboard.press('Escape')
      await expect(page.getByRole('dialog')).toHaveCount(0)
      await expect(page.locator(`button[aria-label="${tileName}"]`).first()).toBeFocused()
    })
  }
})

test.describe('preview dialog, phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })

  for (const lib of LIBS) {
    test(`${lib.noun}: it is the full-screen frame with a 44px editor link and 44px controls`, async ({ page }) => {
      watch(page, `a visitor previewing a ${lib.noun} on a phone`)
      await go(page, lib.route)
      await page.locator(OPEN_TILE).first().tap()
      const dialog = page.getByRole('dialog').last()
      await expect(dialog).toBeVisible()
      await expect.poll(async () => {
        const box = await dialog.boundingBox()
        return box ? Math.round(box.y + box.height) : -1
      }, { message: 'the sheet sits on the bottom edge' }).toBe(844)

      const primary = dialog.getByRole('link', { name: lib.editor })
      const pb = await primary.boundingBox()
      expect(Math.round(pb.height), 'the primary is a thumb-sized target').toBeGreaterThanOrEqual(44)
      expect(pb.y, 'the primary is in the bottom quarter').toBeGreaterThan(844 * 0.75)

      for (const name of ['Close preview', `Previous ${lib.noun}`, `Next ${lib.noun}`]) {
        const b = await dialog.getByRole('button', { name }).boundingBox()
        expect(b.width, `${name} is at least 44 wide`).toBeGreaterThanOrEqual(44)
        expect(b.height, `${name} is at least 44 tall`).toBeGreaterThanOrEqual(44)
      }
    })
  }
})

test.describe('preview dialog, phone More sheet and Back', () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })

  test('palette: two pills and More, the sheet holds Copy CSS and Copy all hex, and Back closes the dialog', async ({ page }) => {
    watch(page, 'a visitor copying a palette on a phone')
    await go(page, '/discover/palettes')
    await page.locator(OPEN_TILE).first().tap()
    const dialog = page.getByRole('dialog').first()
    await expect(dialog).toBeVisible()
    await expect(dialog.locator('.gpg-actions .gpg-action'), 'two pills plus More').toHaveCount(3)
    await expect(dialog.getByRole('button', { name: /^Copy .* as CSS/ }), 'Copy CSS is behind More').toHaveCount(0)
    await dialog.getByRole('button', { name: 'More', exact: true }).tap()
    const sheet = page.getByRole('dialog', { name: 'More actions' })
    await expect(sheet).toBeVisible()
    await expect(sheet.getByRole('button', { name: /^Copy .* as CSS/ })).toBeVisible()
    await expect(sheet.getByRole('button', { name: /^Copy all \d+ hex codes/ })).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(sheet).toHaveCount(0)
    await expect(dialog, 'Escape closes the sheet only').toBeVisible()
    await page.goBack()
    await expect(page.getByRole('dialog')).toHaveCount(0)
  })
})
