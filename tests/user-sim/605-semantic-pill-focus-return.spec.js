// CLOSING THE ROLES SHEET HANDS FOCUS BACK TO THE CONTROL THAT OPENED IT, ON /create/semantic-color.
//
// At the two tablet layouts (768x1024, 1024x768) the four role pills (`.stc-sum-btn`) sit above
// the preview and the Roles button sits in the dock. Open the Roles sheet from the Warning pill
// with the keyboard, close it three ways (Escape, the close button, a tap on the page behind),
// and check `document.activeElement` is that same pill each time. Open it from the Roles button
// and focus must go back to the Roles button, not to a pill left over from an earlier open.
//
// At 390x844 the pills are not rendered (the summary is `phone && !narrow`), so the phone has
// nothing to check here beyond that fact, which the last test pins.
//
// MUTATIONS (each turns the cases named red):
//   the close effect focuses rolesBtn only (drop rolesOpener)         -> the three pill cases
//   the Roles button's onClick stops clearing rolesOpener.current     -> "Roles button" case after a pill open
//   the pill's onClick stops storing rolesOpener                      -> the three pill cases
import { test, expect } from './base.js'
import { go } from './helpers.js'

const ROUTE = '/create/semantic-color'
const TABLETS = [
  { name: 'tablet portrait', width: 768, height: 1024 },
  { name: 'tablet landscape', width: 1024, height: 768 },
]

const pill = (page) => page.locator('.stc-sum-btn', { hasText: 'Warning' })
const sheet = (page) => page.getByRole('dialog', { name: 'Roles' })
const activeIs = (page, loc) => expect.poll(() => loc.evaluate((el) => el === document.activeElement))

async function openFromPill(page) {
  const p = pill(page)
  await expect(p).toBeVisible()
  await p.focus()
  await expect(p).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(sheet(page)).toBeVisible()
  return p
}

for (const vp of TABLETS) {
  test.describe(`${vp.name} ${vp.width}x${vp.height}`, () => {
    test.use({ viewport: { width: vp.width, height: vp.height } })
    test.beforeEach(async ({ page }) => { await go(page, ROUTE) })

    test('Escape closes the Roles sheet and focus returns to the Warning pill', async ({ page }) => {
      const p = await openFromPill(page)
      await page.keyboard.press('Escape')
      await expect(sheet(page)).toHaveCount(0)
      await activeIs(page, p).toBe(true)
    })

    test('the close button closes the Roles sheet and focus returns to the Warning pill', async ({ page }) => {
      const p = await openFromPill(page)
      await sheet(page).getByRole('button', { name: 'Close roles' }).click()
      await expect(sheet(page)).toHaveCount(0)
      await activeIs(page, p).toBe(true)
    })

    test('a tap on the page behind closes the Roles sheet and focus returns to the Warning pill', async ({ page }) => {
      const p = await openFromPill(page)
      await page.mouse.click(2, 2)
      await expect(sheet(page)).toHaveCount(0)
      await activeIs(page, p).toBe(true)
    })

    test('the Roles button opens and closes the sheet and focus returns to the Roles button', async ({ page }) => {
      const btn = page.locator('.stc-rolesbtn')
      await btn.click()
      await expect(sheet(page)).toBeVisible()
      await page.keyboard.press('Escape')
      await expect(sheet(page)).toHaveCount(0)
      await activeIs(page, btn).toBe(true)
    })

    test('after a pill open, the Roles button still gets its own focus back', async ({ page }) => {
      await openFromPill(page)
      await page.keyboard.press('Escape')
      await expect(sheet(page)).toHaveCount(0)
      const btn = page.locator('.stc-rolesbtn')
      await btn.click()
      await expect(sheet(page)).toBeVisible()
      await sheet(page).getByRole('button', { name: 'Close roles' }).click()
      await expect(sheet(page)).toHaveCount(0)
      await activeIs(page, btn).toBe(true)
    })
  })
}

test.describe('phone 390x844', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })
  test('the role pills are not shown, so the Roles button is the only opener', async ({ page }) => {
    await go(page, ROUTE)
    await expect(page.locator('.stc-rolesbtn')).toBeVisible()
    await expect(page.locator('.stc-sum-btn')).toHaveCount(0)
  })
})
