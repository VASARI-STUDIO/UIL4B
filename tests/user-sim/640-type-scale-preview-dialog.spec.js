// The Type Scale preview dialog: the Preview button opens it, the scenes switch by tab and arrow,
// Check sizes draws size marks, pinning a step outlines its lines, "Not used here" is plain text,
// Escape gives focus back, and at every screen the dialog fits (only the stage may scroll) while
// the page behind it does not scroll.
//
// MUTATIONS (each should turn the named test red):
//   scenes          drop role="tab" from the rail buttons, or add a fifth scene: the scene-order test fails
//   check sizes     draw `.tsd-mk` at rest, or at under 12 px on screen: the Check sizes tests fail
//   pin             hide `.ps-ring`, or show `.ps-rtag`: the pin test fails
//   not used here   render the line as a `.ps-lg` chip or make it focusable: the plain-line test fails
//   fit             give `.tsd-card` a min-height taller than the screen, or let the page scroll again at 1366x768
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'
import { closeTypeScalePreview, openTypeScalePreview, settleTypeScaleView } from './type-scale-view.js'

const ROUTE = '/create/type-scale'
const SCENES = [/Editorial article/, /Docs page/, /Order tracking/, /Landing hero/]
const SCREENS = [
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 1024, height: 768 },
  { width: 1366, height: 768 },
  { width: 1440, height: 900 },
]

test.describe('Type Scale preview dialog', () => {
  test.use({ viewport: { width: 1440, height: 900 } })

  test('Preview opens a modal dialog on the first scene', async ({ page }) => {
    watch(page, 'someone opening the Type Scale preview')
    await go(page, ROUTE)
    await settleTypeScaleView(page)
    await expect(page.getByRole('dialog', { name: 'Type scale preview' }), 'shut until Preview is pressed').toHaveCount(0)
    const dialog = await openTypeScalePreview(page)
    await expect(dialog).toHaveAttribute('aria-modal', 'true')
    await expect(dialog.getByRole('tab', { name: /Editorial article/ })).toHaveAttribute('aria-selected', 'true')
  })

  test('the scenes are tabs in a "Previews" tablist, in rail order, and the arrows move between them', async ({ page }) => {
    watch(page, 'keyboard visitor switching scenes')
    await go(page, ROUTE)
    const dialog = await openTypeScalePreview(page)
    const tabs = dialog.getByRole('tablist', { name: 'Previews' }).getByRole('tab')
    await expect(tabs).toHaveText(SCENES)
    await tabs.first().focus()
    for (let i = 1; i < SCENES.length; i += 1) {
      await page.keyboard.press('ArrowDown')
      await expect(tabs.nth(i), `ArrowDown moves to scene ${i + 1}`).toBeFocused()
      await expect(tabs.nth(i)).toHaveAttribute('aria-selected', 'true')
    }
    // Clicking a tab switches the scene too.
    await tabs.nth(1).click()
    await expect(tabs.nth(1)).toHaveAttribute('aria-selected', 'true')
    await expect(tabs.nth(3)).toHaveAttribute('aria-selected', 'false')
  })

  test('Check sizes is off at rest, and on it draws size marks no smaller than 12px on screen', async ({ page }) => {
    watch(page, 'someone checking sizes')
    await go(page, ROUTE)
    const dialog = await openTypeScalePreview(page)
    const scene = dialog.locator('.tsd-scene')
    const toggle = dialog.getByRole('button', { name: 'Check sizes' })
    await expect(toggle).toHaveAttribute('aria-pressed', 'false')
    await expect(scene).toHaveAttribute('data-marks', 'off')
    await expect(dialog.locator('.tsd-mk:visible'), 'no marks at rest').toHaveCount(0)

    await toggle.click()
    await expect(toggle).toHaveAttribute('aria-pressed', 'true')
    await expect(scene).toHaveAttribute('data-marks', 'on')
    const marks = dialog.locator('.tsd-mk:visible')
    expect(await marks.count(), 'marks are drawn').toBeGreaterThan(0)
    // The stage may scale the scene to fit; what counts is the size a person sees.
    const onScreen = await dialog.locator('.tsd-mk').evaluateAll((els) => els.filter((el) => el.getBoundingClientRect().width > 0).map((el) => {
      const vp = el.closest('.tp-viewport')
      const scale = vp ? parseFloat(vp.dataset.fitScale || '1') : 1
      return parseFloat(getComputedStyle(el).fontSize) * scale
    }))
    expect(onScreen.length, 'some marks were measured').toBeGreaterThan(0)
    for (const px of onScreen) expect(px, 'a mark is at least 12px on screen').toBeGreaterThanOrEqual(11.5)

    await toggle.click()
    await expect(scene).toHaveAttribute('data-marks', 'off')
  })

  test('pinning a step outlines its lines with .ps-ring and shows no visible tag', async ({ page }) => {
    watch(page, 'someone pinning a step')
    await go(page, ROUTE)
    const dialog = await openTypeScalePreview(page)
    const chip = dialog.locator('.ps-lg').first()
    await expect(chip).toHaveAttribute('aria-pressed', 'false')
    await expect(dialog.locator('.ps-ring'), 'no outline at rest').toHaveCount(0)
    await chip.click()
    await expect(chip).toHaveAttribute('aria-pressed', 'true')
    await expect(dialog.locator('.ps-ring').first(), 'the pinned step is outlined').toBeVisible()
    // The tag is hidden by CSS, so nothing is announced twice or covers the text.
    for (const tag of await dialog.locator('.ps-rtag').all()) await expect(tag).toBeHidden()
    await chip.click()
    await expect(chip).toHaveAttribute('aria-pressed', 'false')
    await expect(dialog.locator('.ps-ring'), 'the outline goes with the pin').toHaveCount(0)
  })

  test('"Not used here" is a plain line: not a legend chip and not a tab stop', async ({ page }) => {
    watch(page, 'someone reading which steps a scene leaves out')
    await go(page, ROUTE)
    const dialog = await openTypeScalePreview(page)
    const tabs = dialog.getByRole('tablist', { name: 'Previews' }).getByRole('tab')
    let seen = 0
    for (let i = 0; i < SCENES.length; i += 1) {
      await tabs.nth(i).click()
      await expect(tabs.nth(i)).toHaveAttribute('aria-selected', 'true')
      const note = dialog.locator('.tsd-note-un')
      if (await note.count() === 0) continue
      seen += 1
      await expect(note).toContainText('Not used here:')
      const facts = await note.evaluate((el) => ({
        inChip: !!el.closest('.ps-lg'),
        focusable: el.tabIndex >= 0 || !!el.closest('button, a') || !!el.querySelector('button, a, [tabindex]:not([tabindex="-1"])'),
      }))
      expect(facts.inChip, 'it is not inside a legend chip').toBe(false)
      expect(facts.focusable, 'nothing in it takes focus').toBe(false)
      await expect(dialog.locator('.ps-lg').filter({ hasText: 'Not used here' }), 'no chip says it').toHaveCount(0)
    }
    expect(seen, 'at least one scene leaves a step out').toBeGreaterThan(0)
  })

  test('Escape closes the dialog and focus goes back to the Preview button', async ({ page }) => {
    watch(page, 'keyboard visitor leaving the preview')
    await go(page, ROUTE)
    await settleTypeScaleView(page)
    const button = page.locator('.tsc-preview-btn')
    await button.focus()
    await page.keyboard.press('Enter')
    await expect(page.getByRole('dialog', { name: 'Type scale preview' })).toBeVisible()
    await closeTypeScalePreview(page)
    await expect(button).toBeFocused()
  })
})

for (const scheme of ['light', 'dark']) {
  for (const { width, height } of SCREENS) {
    test.describe(`${width}x${height} ${scheme}`, () => {
      test.use({ viewport: { width, height }, colorScheme: scheme })

      test('the dialog and its card do not scroll, in every scene, and the page behind does not scroll', async ({ page }) => {
        watch(page, `someone opening the Type Scale preview at ${width}x${height}`)
        await go(page, ROUTE)
        await settleTypeScaleView(page)
        const pageOver = () => page.evaluate(() => document.documentElement.scrollHeight - innerHeight)
        if (width >= 1024) expect(await pageOver(), 'the page, dialog shut').toBeLessThanOrEqual(1)

        const dialog = await openTypeScalePreview(page)
        const over = () => dialog.evaluate((el) => {
          const card = el.querySelector('.tsd-card')
          return { body: el.scrollHeight - el.clientHeight, card: card.scrollHeight - card.clientHeight, bottom: card.getBoundingClientRect().bottom, vh: innerHeight }
        })
        const tabs = dialog.getByRole('tablist', { name: 'Previews' }).getByRole('tab')
        // A phone picks the scene in a sheet, so it checks the scene it opens on; wider screens walk every scene.
        const count = width < 768 ? 1 : SCENES.length
        for (let i = 0; i < count; i += 1) {
          if (count > 1) {
            await tabs.nth(i).click()
            await expect(tabs.nth(i)).toHaveAttribute('aria-selected', 'true')
          }
          const m = await over()
          expect(m.body, `${SCENES[i]}: the dialog body does not scroll`).toBeLessThanOrEqual(1)
          expect(m.card, `${SCENES[i]}: the card does not scroll`).toBeLessThanOrEqual(1)
          expect(m.bottom, `${SCENES[i]}: the card ends inside the screen`).toBeLessThanOrEqual(m.vh + 1)
        }
        await closeTypeScalePreview(page)
        if (width >= 1024) expect(await pageOver(), 'the page, dialog shut again').toBeLessThanOrEqual(1)
      })
    })
  }
}
