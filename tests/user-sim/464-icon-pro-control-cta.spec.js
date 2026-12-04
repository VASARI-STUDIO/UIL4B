// A PRO CONTROL IN THE ICON CUSTOMISER IS PRESSABLE FOR A FREE VIEWER, AND SAYS WHAT IT IS.
//
// A free viewer who presses a Pro control (the Sharp or Crisp line style, an ends or corners option that
// makes a Pro pair, Custom export size, a PNG download) changes nothing: the control keeps its old value
// and the shared upgrade popup opens with the heading, one-line body and picture for THAT feature. The
// popup's link goes to /plans. Closing it returns focus to the control. A Pro viewer pressing the same
// control just gets the change, and no popup.
//
// Not covered: a Pro slider (the customiser has none; Stroke is free) and the Double line and Offset
// styles (no such styles exist in the customiser yet).
//
// HOW TO SEE EACH FAIL (src/pages/IconLibrary.jsx unless named):
//   pickLineStyle drops its `!isPro && s.pro` guard         -> "free: Sharp ..." (Sharp becomes checked)
//   tryCopy returns the same title for every key            -> "free: Crisp ..." (wrong heading)
//   pickCustom drops its `!isPro` guard                     -> "free: Custom size ..."
//   ProUpgradeModal drops the `pg-vr` class                 -> "free: the picture sits after the words"
//   the guard is inverted (Pro gets the popup)              -> "pro: Sharp just works ..."
import { test, expect } from './base.js'
import { go, signIn, watch } from './helpers.js'

const PERSONA = 'someone pressing a Pro control in the icon editor'

async function openAs(browser, plan, viewport = { width: 1440, height: 900 }) {
  const ctx = await browser.newContext({ colorScheme: 'dark', viewport })
  const page = await ctx.newPage()
  watch(page, PERSONA)
  await signIn(page, { plan })
  await go(page, '/create/icons')
  const cell = page.locator('.ig .ic').first()
  await expect(cell).toBeVisible({ timeout: 20_000 })
  await cell.click()
  await expect(page.locator('.ied-ground')).toBeVisible({ timeout: 20_000 })
  await expect(page.locator('.ied-tile svg').first()).toBeVisible({ timeout: 20_000 })
  await expect(page.locator('.ied-cell-s[data-s="16"] svg')).toBeVisible({ timeout: 20_000 })
  return { ctx, page }
}

const group = (page) => page.getByRole('radiogroup', { name: 'Line style' })
const tile = (page, name) => group(page).getByRole('radio', { name: new RegExp(`^${name}`) })
const sizeGroup = (page) => page.getByRole('radiogroup', { name: 'Export size' })
const customRadio = (page) => sizeGroup(page).getByRole('radio', { name: /^Custom(,|$)/ })
const popup = (page, title) => page.getByRole('dialog', { name: title, exact: true })
const capNow = (page) => page.locator('.ied-ground').evaluate((el) => el.style.getPropertyValue('--ig-cap'))

test.describe('free viewer', () => {
  test('Sharp: the popup names Sharp, nothing changes, the link goes to /plans, focus returns', async ({ browser }) => {
    const { ctx, page } = await openAs(browser, 'free')
    const before = await capNow(page)
    await tile(page, 'Sharp').click()
    const dialog = popup(page, 'The Sharp line style is Pro')
    await expect(dialog).toBeVisible()
    await expect(dialog.getByText('You just tried the Sharp line style, a Pro feature. Upgrade to keep using it.')).toBeVisible()
    await expect(dialog).toHaveAttribute('data-gate', 'icon-try-line-sharp')
    await expect(dialog.getByRole('link', { name: 'See all plans' })).toHaveAttribute('href', '/plans')
    await expect(tile(page, 'Round')).toHaveAttribute('aria-checked', 'true')
    await expect(tile(page, 'Sharp')).toHaveAttribute('aria-checked', 'false')
    expect(await capNow(page), 'the stroke ends changed').toBe(before)
    await page.keyboard.press('Escape')
    await expect(dialog).toHaveCount(0)
    await expect(tile(page, 'Sharp'), 'focus did not return to the control').toBeFocused()
    await ctx.close()
  })

  for (const width of [768, 1024]) {
    test(`at ${width} the popup and its picture fit inside the window`, async ({ browser }) => {
      const { ctx, page } = await openAs(browser, 'free', { width, height: 900 })
      await tile(page, 'Sharp').click()
      const dialog = popup(page, 'The Sharp line style is Pro')
      await expect(dialog).toBeVisible()
      const box = await dialog.boundingBox()
      expect(box.x, 'the popup starts off screen').toBeGreaterThanOrEqual(0)
      expect(box.x + box.width, 'the popup runs past the right edge').toBeLessThanOrEqual(width)
      await expect(dialog.getByRole('button', { name: /close/i }).first()).toBeInViewport({ ratio: 1 })
      await ctx.close()
    })
  }

  test('Crisp has its own heading', async ({ browser }) => {
    const { ctx, page } = await openAs(browser, 'free')
    await tile(page, 'Crisp').click()
    await expect(popup(page, 'The Crisp line style is Pro')).toBeVisible()
    await expect(tile(page, 'Round')).toHaveAttribute('aria-checked', 'true')
    await ctx.close()
  })

  test('keyboard: arrowing onto a Pro tile does the same', async ({ browser }) => {
    const { ctx, page } = await openAs(browser, 'free')
    await tile(page, 'Round').focus()
    await page.keyboard.press('ArrowRight')
    await expect(popup(page, 'The Sharp line style is Pro')).toBeVisible()
    await expect(tile(page, 'Round')).toHaveAttribute('aria-checked', 'true')
    await ctx.close()
  })

  test('ends and corners: a Pro pair opens its own popup and the options stay put', async ({ browser }) => {
    const { ctx, page } = await openAs(browser, 'free')
    await page.getByRole('button', { name: /^Ends and corners/ }).click()
    const grid = page.getByRole('radiogroup', { name: 'Ends across, corners down' })
    await grid.getByRole('radio', { name: 'Square ends, round corners, Pro' }).click()
    await expect(popup(page, 'Custom ends and corners are Pro')).toBeVisible()
    await expect(grid.getByRole('radio', { name: 'Round ends, round corners' })).toHaveAttribute('aria-checked', 'true')
    await ctx.close()
  })

  test('Custom size: the popup names custom sizes and the size is unchanged', async ({ browser }) => {
    const { ctx, page } = await openAs(browser, 'free')
    await customRadio(page).click()
    const dialog = popup(page, 'Custom export sizes are Pro')
    await expect(dialog).toBeVisible()
    await expect(page.getByRole('textbox', { name: 'Custom size' })).toHaveCount(0)
    await expect(sizeGroup(page).getByRole('radio', { name: '24 pixels' })).toHaveAttribute('aria-checked', 'true')
    await ctx.close()
  })

  test('the picture sits after the words on a wide screen', async ({ browser }) => {
    const { ctx, page } = await openAs(browser, 'free')
    await tile(page, 'Sharp').click()
    const dialog = popup(page, 'The Sharp line style is Pro')
    const words = await dialog.locator('.pg-main').boundingBox()
    const picture = await dialog.locator('.pg-pane').boundingBox()
    expect(picture.x, 'the picture is not to the right of the words').toBeGreaterThan(words.x)
    await ctx.close()
  })

  test('phone: the popup still names the feature and links to /plans', async ({ browser }) => {
    const { ctx, page } = await openAs(browser, 'free', { width: 390, height: 844 })
    await tile(page, 'Sharp').click()
    const dialog = popup(page, 'The Sharp line style is Pro')
    await expect(dialog).toBeVisible()
    await expect(dialog.getByRole('link', { name: 'See all plans' }).first()).toHaveAttribute('href', '/plans')
    await ctx.close()
  })
})

test.describe('pro viewer', () => {
  test('pro: Sharp just works with no popup', async ({ browser }) => {
    const { ctx, page } = await openAs(browser, 'pro')
    await tile(page, 'Sharp').click()
    await expect(tile(page, 'Sharp')).toHaveAttribute('aria-checked', 'true')
    await expect(page.getByRole('dialog', { name: /is Pro$/ })).toHaveCount(0)
    await ctx.close()
  })

  test('pro: Custom size opens the field with no popup', async ({ browser }) => {
    const { ctx, page } = await openAs(browser, 'pro')
    await customRadio(page).click()
    await expect(page.getByRole('textbox', { name: 'Custom size' })).toBeVisible()
    await expect(page.getByRole('dialog', { name: /is Pro$/ })).toHaveCount(0)
    await ctx.close()
  })
})
