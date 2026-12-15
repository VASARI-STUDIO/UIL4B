// THE ICON EDITOR'S STAGE CARD, SIZE CHIPS, WEIGHT CONTROL, ENDS POPOVER AND PHONE TABS.
//
// What a person relies on:
//   1. The ground chips (Page, Light, Dark, Checker) sit on the stage card and switch its ground.
//   2. The size chips select an export size; Custom opens the Pro prompt for a Free viewer.
//   3. Weight is Fine / Light / Regular / Custom; a preset changes the stroke and the slider only
//      appears under Custom.
//   4. Ends and corners is a popover beside its row at 1440 and a bottom sheet with a Done button
//      at 390; Escape closes it and leaves the editor open.
//   5. On a phone the tabs under the card move the sheet to their section.
import { test, expect } from './base.js'
import { go, signIn, watch } from './helpers.js'

const PERSONA = 'a designer restyling an icon'

async function open(browser, { width = 1440, height = 900, plan = 'free' } = {}) {
  const touch = width < 768
  const ctx = await browser.newContext({ colorScheme: 'dark', viewport: { width, height }, hasTouch: touch, isMobile: touch })
  const page = await ctx.newPage()
  watch(page, PERSONA)
  if (plan) await signIn(page, { plan })
  await go(page, '/create/icons')
  const cell = page.locator('.ig .ic').first()
  await expect(cell).toBeVisible({ timeout: 20_000 })
  await cell.click()
  await expect(page.locator('.ied-card')).toBeVisible({ timeout: 20_000 })
  await expect(page.locator('.ied-cell-s[data-s="16"]')).toBeVisible({ timeout: 20_000 })
  await expect(page.locator('.ied-tile svg').first()).toBeVisible({ timeout: 20_000 })
  return { ctx, page }
}

const card = (page) => page.locator('.ied-card')
const sizes = (page) => page.getByRole('radiogroup', { name: 'Export size' })
const weight = (page) => page.locator('#ied-stroke')
const endsRow = (page) => page.getByRole('button', { name: /^Ends and corners/ })

test.describe('ground chips', () => {
  test('Page, Light, Dark and Checker are text chips on the card and each one sets the card ground', async ({ browser }) => {
    const { ctx, page } = await open(browser)
    const chips = page.getByRole('radiogroup', { name: 'Background' })
    await expect(chips.getByRole('radio')).toHaveText(['Page', 'Light', 'Dark', 'Checker'])
    await expect(card(page)).toHaveAttribute('data-g', 'page')
    for (const [name, g] of [['Light', 'light'], ['Dark', 'dark'], ['Checker', 'checker'], ['Page', 'page']]) {
      await chips.getByRole('radio', { name, exact: true }).click()
      await expect(chips.getByRole('radio', { name, exact: true })).toHaveAttribute('aria-checked', 'true')
      await expect(card(page), `${name} did not set the card ground`).toHaveAttribute('data-g', g)
    }
    await ctx.close()
  })

  test('the card paints a different colour for Light than for Dark', async ({ browser }) => {
    const { ctx, page } = await open(browser)
    const chips = page.getByRole('radiogroup', { name: 'Background' })
    // On the wide dialog the ground is painted by the stage column the card sits in, so read the first painted layer from the card outwards.
    const paint = () => card(page).evaluate((el) => { for (let n = el; n; n = n.parentElement) { const c = getComputedStyle(n).backgroundColor; if (c !== 'rgba(0, 0, 0, 0)') return c } return 'rgba(0, 0, 0, 0)' })
    await chips.getByRole('radio', { name: 'Light', exact: true }).click()
    const light = await paint()
    await chips.getByRole('radio', { name: 'Dark', exact: true }).click()
    expect(await paint(), 'Light and Dark paint the same').not.toBe(light)
    await ctx.close()
  })
})

test.describe('size chips', () => {
  test('a preset chip selects that size and the caption follows', async ({ browser }) => {
    const { ctx, page } = await open(browser)
    await expect(sizes(page).getByRole('radio', { name: '24 pixels' })).toHaveAttribute('aria-checked', 'true')
    await sizes(page).getByRole('radio', { name: '32 pixels' }).click()
    await expect(sizes(page).getByRole('radio', { name: '32 pixels' })).toHaveAttribute('aria-checked', 'true')
    await expect(sizes(page).getByRole('radio', { name: '24 pixels' })).toHaveAttribute('aria-checked', 'false')
    await expect(page.locator('.ied-cap')).toContainText('Exports at 32px')
    await ctx.close()
  })

  test('Custom opens the Pro prompt for a Free viewer and the size stays', async ({ browser }) => {
    const { ctx, page } = await open(browser)
    await sizes(page).getByRole('radio', { name: /^Custom/ }).click()
    await expect(page.getByRole('dialog', { name: 'Custom export sizes are Pro', exact: true })).toBeVisible()
    await expect(page.locator('.ied-cus'), 'no field for a Free viewer').toHaveCount(0)
    await page.keyboard.press('Escape')
    await expect(sizes(page).getByRole('radio', { name: '24 pixels' })).toHaveAttribute('aria-checked', 'true')
    await ctx.close()
  })

  test('Custom opens the inline field for a Pro viewer', async ({ browser }) => {
    const { ctx, page } = await open(browser, { plan: 'pro' })
    await sizes(page).getByRole('radio', { name: /^Custom/ }).click()
    await expect(page.locator('.ied-cus')).toBeVisible()
    await expect(page.getByRole('textbox', { name: 'Custom size' })).toBeFocused()
    await ctx.close()
  })
})

test.describe('weight', () => {
  test('Weight offers Fine, Light, Regular and Custom, opens on Regular, and hides the slider', async ({ browser }) => {
    const { ctx, page } = await open(browser)
    await expect(weight(page).getByRole('radio')).toHaveText(['Fine', 'Light', 'Regular', 'Custom'])
    await expect(weight(page).getByRole('radio', { name: 'Regular' })).toHaveAttribute('aria-checked', 'true')
    await expect(page.locator('#ied-stroke-range')).toHaveCount(0)
    await ctx.close()
  })

  test('a preset changes the stroke and Custom reveals the slider', async ({ browser }) => {
    const { ctx, page } = await open(browser)
    const value = page.locator('#ied-sec-stroke .ied-val')
    const regular = await value.innerText()
    await weight(page).getByRole('radio', { name: 'Fine' }).click()
    await expect(weight(page).getByRole('radio', { name: 'Fine' })).toHaveAttribute('aria-checked', 'true')
    await expect(value, 'Fine left the stroke where it was').not.toHaveText(regular)
    await expect(page.locator('#ied-stroke-range')).toHaveCount(0)
    await weight(page).getByRole('radio', { name: 'Custom' }).click()
    await expect(page.locator('#ied-stroke-range')).toBeVisible()
    await ctx.close()
  })
})

test.describe('ends and corners', () => {
  test('at 1440 it is a popover with no Done button, and Escape closes it but not the editor', async ({ browser }) => {
    const { ctx, page } = await open(browser)
    await endsRow(page).scrollIntoViewIfNeeded()
    await endsRow(page).click()
    const grid = page.locator('#ied-line-split')
    await expect(grid).toBeVisible()
    await expect(grid.getByRole('radio').first()).toBeVisible()
    await expect(page.getByRole('button', { name: 'Done', exact: true }), 'a popover has no Done button').toHaveCount(0)
    expect(await grid.getAttribute('role'), 'a popover is not a modal dialog').toBeNull()
    await page.keyboard.press('Escape')
    await expect(grid).toBeHidden()
    await expect(card(page), 'Escape closed the whole editor').toBeVisible()
    await expect(endsRow(page)).toBeFocused()
    await ctx.close()
  })

  test('at 390 it is a bottom sheet with a Done button, and Escape closes it but not the editor', async ({ browser }) => {
    const { ctx, page } = await open(browser, { width: 390, height: 844 })
    await endsRow(page).scrollIntoViewIfNeeded()
    await endsRow(page).tap()
    const sheet = page.getByRole('dialog', { name: 'Ends and corners', exact: true })
    await expect(sheet).toBeVisible()
    const done = sheet.getByRole('button', { name: 'Done', exact: true })
    await expect(done).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(sheet).toBeHidden()
    await expect(card(page), 'Escape closed the whole editor').toBeVisible()
    await endsRow(page).tap()
    await expect(sheet).toBeVisible()
    await done.tap()
    await expect(sheet).toBeHidden()
    await ctx.close()
  })
})

test.describe('phone tabs', () => {
  test('a tab moves the sheet to its section and marks itself current', async ({ browser }) => {
    const { ctx, page } = await open(browser, { width: 390, height: 844 })
    const tabs = page.getByRole('group', { name: 'Jump to a setting' })
    const rotate = tabs.getByRole('button', { name: /^Go to Rotate/ })
    // Sample the tab on every frame through the scroll it starts: the sections it passes must not take
    // "current" from it, and it keeps it once the scroll stops at the foot of the sheet.
    const watchCurrent = page.evaluate(() => new Promise((resolve) => {
      const seen = []
      const end = performance.now() + 1500
      const tick = () => {
        const b = document.querySelector('[aria-label^="Go to Rotate"]')
        if (b?.getAttribute('aria-current') === 'true' || seen.length) seen.push(b?.getAttribute('aria-current') ?? 'none')
        if (performance.now() < end) requestAnimationFrame(tick)
        else resolve(seen)
      }
      requestAnimationFrame(tick)
    }))
    await rotate.tap()
    await expect(rotate).toHaveAttribute('aria-current', 'true')
    expect((await watchCurrent).filter((v) => v !== 'true'), 'Rotate lost "current" while its own scroll ran').toEqual([])
    await expect.poll(async () => {
      const [sec, scroller] = [await page.locator('#ied-sec-rotate').boundingBox(), await page.locator('#ied-scroll').boundingBox()]
      return sec.y >= scroller.y - 1 && sec.y + 20 <= scroller.y + scroller.height
    }, { message: 'the Rotate section is not in view in the controls', timeout: 5_000 }).toBe(true)
    expect(await page.locator('#ied-scroll').evaluate((el) => el.scrollTop), 'the sheet did not scroll').toBeGreaterThan(0)
    await ctx.close()
  })
})

// Opening the Ends and corners sheet moves focus into it; the sheet must still rest on the bottom edge.
test('at 390 the ends and corners sheet rests on the bottom edge after it opens', async ({ browser }) => {
  const { ctx, page } = await open(browser, { width: 390, height: 844 })
  await endsRow(page).scrollIntoViewIfNeeded()
  await endsRow(page).tap()
  const sheet = page.getByRole('dialog', { name: 'Ends and corners', exact: true })
  await expect(sheet).toBeVisible()
  await expect.poll(async () => { const b = await sheet.boundingBox(); return Math.abs(b.y + b.height - page.viewportSize().height) }, { message: 'the sheet sits on the bottom edge', timeout: 5_000 }).toBeLessThanOrEqual(1)
  await ctx.close()
})
