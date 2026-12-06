// /create/gradient: the stop tints menu. The Tints button in the Colours section opens the
// eleven tints of the selected stop under it. A Pro account presses one and the stop takes it.
// A Free account sees the ramp (with no real hex in it) and a press hands off to the Pro
// prompt instead of dead-ending.
//
// The Free-press check is loose on purpose: the Pro controls are about to change to
// try-then-prompt, so it asserts that the menu closes and the page is left working, with
// either the Pro prompt or a changed stop.
//
// Retired with the old page: the angle wheel (the Shape section has its own Angle dial and
// field, covered by the capabilities spec), right-click on a stop for the menu (only the
// Tints button opens it now), the Explore the library panel and its mood chips, the preset
// grid sizes and the OKLCH preset switch, and the old stop-row swatch sizes.
//
// MUTATIONS (each turns the tests named red):
//   GradientUseFirst.jsx onApply: drop `actions.setColour(tint.id, hex)`
//       -> "a Pro account presses a tint and the stop takes it"
//   StopTintMenu.jsx: `isPro ? ... : LOCKED_HEX` -> show t.hex on a locked row
//       -> "a Free account's tint menu holds none of the real tint hexes ..."
//   GradientUseFirst.jsx StopTintMenu `returnTo`/`anchor` dropped
//       -> "Escape closes the menu and focus returns to the Tints button"
import { test, expect } from './base.js'
import { signIn, watch } from './helpers.js'
import { tintRampForHex } from '../../src/utils/tintRamp.js'
import { controls, handles, openGradient, rail, showTab } from './gradient-controls.js'

const tintsButton = (page) => controls(page).getByRole('button', { name: /^Tints/ })
const menuOf = (page, n = 1) => page.getByRole('menu', { name: new RegExp(`^Tints of stop ${n},`) })
const selectStop = (page, n) => rail(page).locator(`[aria-label^="Stop ${n} of "]`).focus()
const START_HEX = '#1F4B8E'

async function openMenu(page, n = 1) {
  await showTab(page, 'Colours')
  await selectStop(page, n)
  await tintsButton(page).click()
  const menu = menuOf(page, n)
  await expect(menu).toBeVisible()
  return menu
}

test.describe('the stop tints menu at 1440px', () => {
  test.use({ viewport: { width: 1440, height: 900 } })

  test('a Pro account presses a tint and the stop takes it', async ({ page }) => {
    watch(page, 'a Pro designer tinting a stop')
    await signIn(page, { plan: 'pro' })
    await openGradient(page, { use: 'hero' })
    const menu = await openMenu(page, 2)
    const items = menu.getByRole('menuitem')
    await expect(items).toHaveCount(11)
    await expect(items.first()).toHaveAccessibleName(/^Apply tint 50, #[0-9A-F]{6}$/)
    const name = await items.nth(8).getAttribute('aria-label') // tint 800
    const tint = name.match(/#[0-9A-F]{6}/)[0]
    expect(tint, 'the tint is a different colour from the stop').not.toBe('#3FA9A0')
    await items.nth(8).click()
    await expect(menu).toBeHidden()
    await expect(rail(page).locator('[aria-label^="Stop 2 of 2"]')).toHaveAttribute('aria-label', new RegExp(`^Stop 2 of 2, ${tint}, 100 percent$`))
    await expect(handles(page).first()).toHaveAttribute('aria-label', /^Stop 1 of 2, #1F4B8E, 0 percent$/)
  })

  test('the Tints button opens the menu from the keyboard, lands on the first tint, and Escape closes it and returns focus', async ({ page }) => {
    watch(page, 'a Pro designer using the keyboard')
    await signIn(page, { plan: 'pro' })
    await openGradient(page, { use: 'hero' })
    await selectStop(page, 1)
    const button = tintsButton(page)
    await button.focus()
    await page.keyboard.press('Enter')
    const menu = menuOf(page)
    await expect(menu).toBeVisible()
    await expect(menu.getByRole('menuitem').first()).toBeFocused()
    await page.keyboard.press('ArrowDown')
    await expect(menu.getByRole('menuitem').nth(1)).toBeFocused()
    await page.keyboard.press('End')
    await expect(menu.getByRole('menuitem').last()).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(menu).toBeHidden()
    await expect(button).toBeFocused()
  })

  test('pressing the Tints button again closes the menu it opened, and the menu does not cover it', async ({ page }) => {
    watch(page, 'a Pro designer opening and closing tints with the mouse')
    await signIn(page, { plan: 'pro' })
    await openGradient(page, { use: 'hero' })
    const button = tintsButton(page)
    await selectStop(page, 1)
    await button.click()
    const menu = menuOf(page)
    await expect(menu).toBeVisible()
    await expect(button).toHaveAttribute('aria-haspopup', 'menu')
    const [m, b] = await Promise.all([menu.boundingBox(), button.boundingBox()])
    const overlaps = m.x < b.x + b.width && b.x < m.x + m.width && m.y < b.y + b.height && b.y < m.y + m.height
    expect(overlaps, `the menu ${JSON.stringify(m)} covers its button ${JSON.stringify(b)}`).toBe(false)
    await button.click()
    await expect(menu).toBeHidden()
    await button.click()
    await expect(menu).toBeVisible()
  })

  test('Tab leaves the menu with focus on a real control, not lost off the page', async ({ page }) => {
    watch(page, 'a Pro designer tabbing out of the tints menu')
    await signIn(page, { plan: 'pro' })
    await openGradient(page, { use: 'hero' })
    await selectStop(page, 1)
    await tintsButton(page).focus()
    await page.keyboard.press('Enter')
    const menu = menuOf(page)
    await expect(menu.getByRole('menuitem').first()).toBeFocused()
    await page.keyboard.press('Tab')
    await expect(menu).toBeHidden()
    expect(await page.evaluate(() => document.activeElement?.tagName), 'focus fell off the page').not.toBe('BODY')
  })

  test('a press outside the menu closes it and leaves the stop alone', async ({ page }) => {
    watch(page, 'a Pro designer dismissing the tints menu')
    await signIn(page, { plan: 'pro' })
    await openGradient(page, { use: 'hero' })
    const menu = await openMenu(page)
    await page.mouse.click(5, 300)
    await expect(menu).toBeHidden()
    await expect(handles(page).first()).toHaveAttribute('aria-label', /^Stop 1 of 2, #1F4B8E, 0 percent$/)
  })

  test("a Pro account's menu shows the real tint hexes", async ({ page }) => {
    watch(page, 'a Pro designer reading the tints')
    await signIn(page, { plan: 'pro' })
    await openGradient(page, { use: 'hero' })
    const menu = await openMenu(page)
    const real = tintRampForHex(START_HEX, 11).map((t) => t.hex.toUpperCase())
    await expect(menu.getByRole('menuitem')).toHaveCount(11)
    const shown = await menu.locator('.v3m-val').allInnerTexts()
    expect(shown.map((t) => t.trim()), 'the hex column is the real ramp').toEqual(real)
    await expect(menu.locator('.v3m-val.bl'), 'no blurred stand-in on a Pro account').toHaveCount(0)
  })

  test('a Free account sees the ramp, and pressing a tint is not a dead end', async ({ page }) => {
    watch(page, 'a free designer meeting the Tints control')
    await signIn(page, { plan: 'free' })
    await openGradient(page, { use: 'hero' })
    await showTab(page, 'Colours')
    await expect(tintsButton(page), 'the button carries its Pro tag').toContainText('Pro')
    const menu = await openMenu(page)
    await expect(menu.getByText('Tints are a Pro tool')).toBeVisible()
    const items = menu.getByRole('menuitem')
    await expect(items).toHaveCount(11)
    await expect(items.first()).toHaveAccessibleName(/\(Pro\)$/)
    // A locked row is still pressable (reach it by keyboard).
    await items.nth(4).focus()
    await page.keyboard.press('Enter')
    await expect(menu).toBeHidden()
    // Loose until Pro controls try first and prompt after: the Pro prompt, or the stop took the tint.
    const prompt = page.getByRole('dialog')
    const changed = rail(page).locator('[aria-label^="Stop 1 of 2"]:not([aria-label*="#1F4B8E"])')
    await expect(prompt.or(changed).first()).toBeVisible()
    await expect(page.getByRole('button', { name: 'Random', exact: true })).toBeVisible()
  })

  test("a Free account's tint menu holds none of the real tint hexes, in text or names, and the stand-in is blurred", async ({ page }) => {
    watch(page, 'a free designer reading the locked tints')
    await signIn(page, { plan: 'free' })
    await openGradient(page, { use: 'hero' })
    const real = tintRampForHex(START_HEX, 11).map((t) => t.hex.toUpperCase())
    expect(new Set(real).size, 'POSITIVE CONTROL: eleven distinct real tints to look for').toBe(11)
    const menu = await openMenu(page)
    await expect(menu.getByRole('menuitem')).toHaveCount(11)
    const read = await menu.evaluate((el) => ({
      html: el.innerHTML.toUpperCase(),
      text: el.textContent.toUpperCase(),
      names: [...el.querySelectorAll('[role="menuitem"]')].map((i) => i.getAttribute('aria-label')),
      slots: [...el.querySelectorAll('.v3m-val')].map((s) => {
        const cs = getComputedStyle(s)
        return { hidden: s.getAttribute('aria-hidden'), filter: cs.filter, select: cs.userSelect || cs.webkitUserSelect, text: s.textContent }
      }),
    }))
    for (const hex of real) {
      expect(read.html, `${hex} is in the locked menu markup`).not.toContain(hex)
      expect(read.text, `${hex} is readable in the locked menu`).not.toContain(hex)
      expect(read.names.join('|').toUpperCase(), `${hex} is in an accessible name`).not.toContain(hex)
    }
    expect(read.names.every((n) => /^Tint \d+ \(Pro\)$/.test(n)), `names: ${read.names}`).toBe(true)
    expect(read.slots, 'a hex slot on every row').toHaveLength(11)
    for (const s of read.slots) {
      expect(s.hidden, 'the stand-in is hidden from a screen reader').toBe('true')
      expect(s.filter, 'the stand-in is blurred').toMatch(/blur\(/)
      expect(s.select, 'and cannot be selected').toBe('none')
      expect(s.text).not.toMatch(/[0-9A-F]{6}/i)
    }
  })
})

test.describe('the stop tints menu on a phone (390, touch)', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })

  test('the Tints button is 44px, the menu fits the screen with 44px rows, and the page does not scroll sideways', async ({ page }) => {
    watch(page, 'a designer opening tints on a phone')
    await signIn(page, { plan: 'pro' })
    await openGradient(page, { use: 'hero' })
    await showTab(page, 'Colours')
    await selectStop(page, 1)
    const b = await tintsButton(page).boundingBox()
    expect(b.height, 'Tints button height').toBeGreaterThanOrEqual(44)
    await tintsButton(page).tap()
    await expect(menuOf(page)).toBeVisible()
    const read = await page.evaluate(() => {
      const m = document.querySelector('.v3m--tints')
      const r = m.getBoundingClientRect()
      return {
        left: Math.round(r.left), right: Math.round(r.right), top: Math.round(r.top), bottom: Math.round(r.bottom),
        vw: innerWidth, vh: innerHeight,
        short: [...m.querySelectorAll('[role="menuitem"]')].map((i) => Math.round(i.getBoundingClientRect().height)).filter((h) => h < 44),
        scroll: document.documentElement.scrollWidth, client: document.documentElement.clientWidth,
      }
    })
    expect(read.left, 'inside the left edge').toBeGreaterThanOrEqual(0)
    expect(read.right, 'inside the right edge').toBeLessThanOrEqual(read.vw)
    expect(read.top).toBeGreaterThanOrEqual(0)
    expect(read.bottom, 'inside the bottom edge').toBeLessThanOrEqual(read.vh)
    expect(read.short, 'menu rows under 44px').toEqual([])
    expect(read.scroll).toBeLessThanOrEqual(read.client)
  })
})
