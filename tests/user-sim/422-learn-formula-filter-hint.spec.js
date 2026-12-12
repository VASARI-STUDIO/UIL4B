// Two accessibility fixes from the axe sweep, checked on the rendered pages.
//
//   1  A Learn formula block that scrolls sideways on a phone takes keyboard focus and is named by its caption,
//      so a keyboard can scroll it and a screen reader says what it is.
//   2  The retired "Shift-click to combine types" hint stays gone from the Gradient Library (was: drawn in --t2).
//
// MUTATION (make the change, the named test goes red, put it back):
//   src/components/LearnParts.jsx Formula: drop tabIndex={0} from the <pre>     -> "390px: a formula that scrolls ..."
//   the same <pre>: drop aria-labelledby                                       -> the same test (no name)
//   src/pages/GradientGallery.jsx: pass a `hint` prop to the type tray again -> "1440px: the retired ... hint is not drawn"
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'

test('390px: a formula that scrolls sideways takes focus and is named by its caption', async ({ page }) => {
  watch(page, 'a phone reader using the keyboard on a Learn article')
  await page.setViewportSize({ width: 390, height: 844 })
  await go(page, '/learn/type-scales')

  const pre = page.locator('#two-scales .lart-formula pre')
  await expect(pre).toHaveCount(1)
  const box = await pre.evaluate((el) => ({ scroll: el.scrollWidth, client: el.clientWidth }))
  expect(box.scroll, 'the formula no longer overflows at 390px; this check is moot').toBeGreaterThan(box.client)

  await expect(pre).toHaveAttribute('tabindex', '0')
  await expect(pre).toHaveAccessibleName(/fluidClamp\(\)/)

  await pre.focus()
  await expect(pre).toBeFocused()
  await page.keyboard.press('ArrowRight')
  await expect.poll(() => pre.evaluate((el) => el.scrollLeft)).toBeGreaterThan(0)
})

// Was "the filter hint is drawn in --t2". The "Shift-click to combine types" hint was retired with the
// shift-click gesture (9a935de7e: a plain press now toggles a type), so nothing is left to colour. What this
// still guards: the retired hint does not come back on the page, and no chip is named for a modifier key.
test('1440px: the retired "Shift-click to combine types" hint is not drawn', async ({ page }) => {
  watch(page, 'someone combining gradient types with the mouse')
  await page.setViewportSize({ width: 1440, height: 900 })
  await go(page, '/discover/gradients')

  await expect(page.getByRole('button', { name: 'Linear', exact: true })).toBeVisible()
  await expect(page.locator('.lbry-filter-hint')).toHaveCount(0)
  await expect(page.getByText(/shift-click/i)).toHaveCount(0)
})
