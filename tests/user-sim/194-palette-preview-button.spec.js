// The Palette Builder's Preview is a labelled toolbar button where there is
// room, just left of Save or share, and a row in the More menu on a phone.
//
// From 768 up it is on the row at every width; the row gives up Vision, then the
// words on Back and Add, then System and Explore before it. Under 768px it is only
// in More, and Randomise and Save or share are in the bar at the foot of the
// screen (`.pal-foot`). Preview is in exactly one place at every width.
//
// To make it fail: in src/components/palette/board/BoardToolbar.jsx add 'preview'
// to STEPS and drop its `!phone` guard, or remove the `preview` row from the phone's
// More menu in src/pages/PaletteBuilder.jsx.
// For the reopen test: make openingScene() in src/data/palettePreviewScenes.js return
// DEFAULT_SCENE and it reopens on Website (Kettlebird), not Social card.
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'
import { paletteToolbar } from './palette-helpers.js'

const PHONES = [320, 390, 640, 767]
const TABLETS = [768, 1024]
const LAPTOPS = [1280, 1440]
// Where Preview has room on the row.
const ON_ROW = [...TABLETS, ...LAPTOPS]
const LAPTOP = 1440

const settle = async (page) => {
  await expect(paletteToolbar(page)).not.toHaveClass(/is-measuring/)
  await page.waitForTimeout(120)
}

/** Every painted child of the toolbar row, left to right, with its box. */
const rowBoxes = (page) => paletteToolbar(page).evaluate((bar) => [...bar.children]
  .filter((el) => el.getBoundingClientRect().width > 0 && getComputedStyle(el).position !== 'absolute')
  .map((el) => {
    const r = el.getBoundingClientRect()
    return {
      id: el.matches('.pal-pv') ? 'preview' : el.matches('.pal-b--more') ? 'more' : el.matches('.plb-savewrap') ? 'primary' : (el.getAttribute('aria-label') || el.className || el.tagName),
      top: r.top, mid: r.top + r.height / 2, left: r.left, right: r.right, width: r.width,
    }
  }))

test.describe('Preview is a main toolbar button', () => {
  test.beforeEach(async ({ page }) => { watch(page, 'a designer who wants to see the palette on a real design') })

  for (const width of [...PHONES, ...TABLETS, ...LAPTOPS]) {
    test(`${width}px: one row, and Preview is in one place only`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 })
      await go(page, '/create/palette')
      await settle(page)

      const bar = paletteToolbar(page)
      const preview = bar.locator('.pal-pv')
      const onRow = (await preview.count()) > 0
      expect(onRow, `${width}px: Preview ${ON_ROW.includes(width) ? 'is' : 'is not'} on the row`).toBe(ON_ROW.includes(width))

      // Never doubled: on the row, or in the More menu.
      await bar.getByRole('button', { name: 'More tools', exact: true }).click()
      const panel = page.getByRole('menu', { name: 'More tools' })
      await expect(panel.getByRole('menuitem', { name: 'Preview', exact: true }), `${width}px: Preview is in the More menu exactly when it is off the row`).toHaveCount(onRow ? 0 : 1)
      await page.keyboard.press('Escape')
      await expect(panel).toHaveCount(0)
      await settle(page)

      if (!PHONES.includes(width)) {
        for (const name of ['Undo', 'Redo', 'Randomise']) {
          await expect(bar.getByRole('button', { name, exact: true }), `${width}px: ${name} stays on the row`).toBeVisible()
        }
      }
      if (onRow) {
        await expect(preview).toBeVisible()
        await expect(preview).toHaveAccessibleName('Preview')
        // The word shows: it is never an icon on its own.
        await expect(preview.getByText('Preview', { exact: true })).toBeVisible()
      }

      const boxes = await rowBoxes(page)
      // On a phone the primary is in the dock, not on the row.
      if (PHONES.includes(width)) {
        expect(boxes.map((b) => b.id), `${width}px: Save or share is in the dock, not on the row`).not.toContain('primary')
        await expect(page.locator('.pal-foot button').last(), `${width}px: the dock holds Save or share`).toHaveAccessibleName(/^Save or share/)
      }
      // Centre lines, not tops: the seed chip is 37px tall, the buttons 36px and the divider 24px,
      // and the row centres them, so their tops differ by up to 7px on one line. A wrapped item
      // would sit a whole row (36px or more) off the centre.
      const mids = boxes.map((b) => b.mid)
      expect(Math.max(...mids) - Math.min(...mids), `${width}px: every item on the row shares one line (${boxes.map((b) => b.id).join(', ')})`).toBeLessThanOrEqual(2)
      expect(await bar.evaluate((el) => el.scrollWidth > el.clientWidth + 1), `${width}px: the toolbar does not scroll`).toBe(false)

      // Left to right: Preview comes after every other action and before the primary.
      if (onRow) {
        const ids = boxes.map((b) => b.id)
        const at = ids.indexOf('preview')
        expect(at, `${width}px: order on the row is ${ids.join(' > ')}`).toBeGreaterThan(-1)
        expect(ids.at(-1), 'the primary ends the row').toBe('primary')
        expect(ids.slice(at + 1).filter((id) => id !== 'more' && id !== 'primary'), 'nothing but More and Save sits to the right of Preview').toEqual([])
      }
    })
  }

  test('on a phone Preview is a More menu row and opens the dialog', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await go(page, '/create/palette')
    await settle(page)
    const bar = paletteToolbar(page)
    await expect(bar.locator('.pal-pv')).toHaveCount(0)
    await bar.getByRole('button', { name: 'More tools', exact: true }).click()
    const panel = page.getByRole('menu', { name: 'More tools' })
    await expect(panel).toBeVisible()
    // Explore keeps its place on the phone row (it opens on Suggested), so it is not
    // repeated in the menu.
    await expect(bar.getByRole('button', { name: 'Explore palettes and brands', exact: true })).toBeVisible()
    await expect(panel.getByRole('menuitem', { name: 'Explore', exact: true })).toHaveCount(0)
    await panel.getByRole('menuitem', { name: 'Preview', exact: true }).click()
    await expect(page.locator('[role=dialog][aria-label="Palette preview"]')).toBeVisible()
  })

  test('on a laptop a click on the row button opens the dialog and the button says so', async ({ page }) => {
    await page.setViewportSize({ width: LAPTOP, height: 900 })
    await go(page, '/create/palette')
    await settle(page)
    const preview = paletteToolbar(page).locator('.pal-pv')
    await expect(preview).toHaveAttribute('aria-haspopup', 'dialog')
    await expect(preview).toHaveAttribute('aria-expanded', 'false')
    await preview.click()
    await expect(page.locator('[role=dialog][aria-label="Palette preview"]')).toBeVisible()
  })

  test('reopens on the last scene viewed, and no scene is locked for a free account', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await go(page, '/create/palette')
    await settle(page)
    const dialog = page.getByRole('dialog', { name: 'Palette preview' })
    const tabs = dialog.getByRole('tablist', { name: 'Previews' }).getByRole('tab')
    const tab = (name) => tabs.filter({ hasText: name })
    const open = () => paletteToolbar(page).locator('.pal-pv').click()

    await open()
    await expect(tabs, 'eight scenes').toHaveCount(8)
    await expect(tab(/^Website/)).toHaveAttribute('aria-selected', 'true')
    await tab(/^Social card/).click()
    await expect(tab(/^Social card/)).toHaveAttribute('aria-selected', 'true')
    await page.getByRole('button', { name: 'Close preview' }).click()
    await expect(dialog).toHaveCount(0)
    await open()
    await expect(tab(/^Social card/), 'it reopens on the last scene viewed').toHaveAttribute('aria-selected', 'true')
    await expect(tab(/^Website/)).toHaveAttribute('aria-selected', 'false')

    // Every scene is free: each opens in place, with no Pro prompt or lock.
    for (const name of [/^Website/, /^Hotel site/, /^Orders dashboard/, /^Poster/, /^Social post/, /^Web page/, /^App screen/, /^Social card/]) {
      await tab(name).click()
      await expect(tab(name)).toHaveAttribute('aria-selected', 'true')
      await expect(page.getByRole('dialog', { name: /Pro|Unlock|Upgrade/i })).toHaveCount(0)
      await expect(page.getByRole('button', { name: /Unlock/ })).toHaveCount(0)
    }
  })

  test('on a phone the system Back button closes the viewer and leaves the page where it was', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await go(page, '/create/palette')
    await settle(page)
    const before = page.url()
    // On a phone Preview is a More menu row.
    const openPreview = async () => {
      await paletteToolbar(page).getByRole('button', { name: 'More tools', exact: true }).click()
      await page.getByRole('menu', { name: 'More tools' }).getByRole('menuitem', { name: 'Preview', exact: true }).click()
    }
    const entries = await page.evaluate(() => window.history.length)
    await openPreview()
    const dialog = page.getByRole('dialog', { name: 'Palette preview' })
    await expect(dialog).toBeVisible()
    // The viewer adds its history entry once the page settles; a Back pressed
    // before that would leave the builder, which a person cannot do this fast.
    await expect.poll(() => page.evaluate(() => window.history.length), { message: 'the viewer never added its history entry' }).toBeGreaterThan(entries)
    await page.goBack()
    await expect(dialog).toHaveCount(0)
    expect(page.url()).toBe(before)

    // Closing with the X takes its history entry off again: Back then leaves the builder, not a dead entry.
    await openPreview()
    await expect(dialog).toBeVisible()
    await page.getByRole('button', { name: 'Close preview' }).click()
    await expect(dialog).toHaveCount(0)
    await page.waitForTimeout(150)
    expect(await page.evaluate(() => Boolean(window.history.state && window.history.state.dialogBack))).toBe(false)
  })
})
