// A swatch's "..." menu hands focus back. Choosing an item unmounts the
// focused item with the menu, so focus must land on a swatch's "..." (the
// swatch the action was for, or after Remove the one that took its place),
// and ArrowDown / End must keep the focused item in view in a menu that scrolls.
//
// Each test names the code to break to see it fail (MUTATION lines).
import { test, expect } from './base.js'
import { go, signIn, watch } from './helpers.js'

const IOS_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1'

/** A context at an exact width: touch metrics on a phone, a mouse above it. */
async function at(browser, width, { theme = 'light', height, plan } = {}) {
  const ctx = await browser.newContext(width < 700
    ? { viewport: { width, height: height ?? 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: IOS_UA }
    : { viewport: { width, height: height ?? 900 } })
  await ctx.addInitScript((t) => { try { localStorage.setItem('vs-t', t) } catch { /* private mode */ } }, theme)
  const page = await ctx.newPage()
  watch(page, `palette visitor at ${width}px`)
  if (plan) await signIn(page, { plan })
  await go(page, '/create/palette')
  await expect(page.locator('.pal-col')).toHaveCount(5)
  return { ctx, page }
}

/** Where keyboard focus is: the swatch it is in, and whether it is on that swatch's "...". */
const focusPlace = (page) => page.evaluate(() => {
  const el = document.activeElement
  const col = el?.closest?.('.pal-col')
  return {
    col: col ? [...document.querySelectorAll('.pal-col')].indexOf(col) : -1,
    onMore: !!el?.dataset?.pal === 'more',
    tag: el?.tagName,
  }
})

/** Open swatch `i`'s "..." menu from the keyboard; the first item takes focus. */
async function openMenu(page, i) {
  await page.locator('.pal-col').nth(i).locator('[data-pal="more"]').focus()
  await page.keyboard.press('Enter')
  const menu = page.locator('.pal-menu--colour')
  await expect(menu).toBeVisible()
  await expect.poll(() => page.evaluate(() => document.activeElement?.getAttribute('role'))).toBe('menuitem')
  return menu
}

/** Choose a menu item by keyboard (focus it, press Enter). */
async function choose(page, name) {
  await page.getByRole('menuitem', { name, exact: true }).focus()
  await page.keyboard.press('Enter')
}

test.describe('swatch "..." menu hands focus back', () => {
  // MUTATION: in PaletteBuilder.jsx change closeCtxMenu to only call setCtxMenu(null).
  const STAYS = [
    ['Copy hex', 2, 2],
    ['Start from this', 2, 2],
    ['Lock', 2, 2],
    ['Move left', 2, 1],   // the swatch moved left, focus follows it
    ['Move right', 2, 3],  // ... and right
    ['Add a colour to the left', 2, 3], // the new colour goes in at 2, the swatch it was for is now at 3
    ['Add a colour to the right', 2, 2],
  ]
  for (const [item, from, to] of STAYS) {
    test(`${item}: focus lands on the "..." of swatch ${to + 1} (the one it was for)`, async ({ browser }) => {
      const { ctx, page } = await at(browser, 1440)
      await openMenu(page, from)
      await choose(page, item)
      await expect(page.locator('.pal-menu--colour')).toHaveCount(0)
      await expect.poll(() => focusPlace(page), { message: `focus after ${item}` }).toEqual({ col: to, onMore: true, tag: 'BUTTON' })
      await ctx.close()
    })
  }

  // Edit colour, Tints, Values and Nearest open the panel under the columns on that tab. The panel
  // does not take focus, so it stays on the colour; Escape puts the panel away and leaves it there.
  for (const [item, tab] of [['Edit colour', 'Edit'], ['Tints', 'Tints'], ['Values', 'Values'], ['Nearest', 'Nearest']]) {
    test(`${item}: the panel opens on ${tab}, and focus is on the "..." of swatch 3 before and after Escape`, async ({ browser }) => {
      const { ctx, page } = await at(browser, 1440, { plan: 'pro' })
      await openMenu(page, 2)
      await choose(page, item)
      await expect(page.locator('.pal-menu--colour')).toHaveCount(0)
      const panel = page.locator('.pal-dock.one')
      await expect(panel.locator('.pal-tabs').getByRole('button', { name: tab, exact: true })).toHaveAttribute('aria-pressed', 'true')
      await expect.poll(() => focusPlace(page), { message: `focus after ${item}` }).toEqual({ col: 2, onMore: true, tag: 'BUTTON' })
      await page.keyboard.press('Escape')
      await expect(panel).toHaveCount(0)
      await expect.poll(() => focusPlace(page), { message: `focus after closing ${item}` }).toEqual({ col: 2, onMore: true, tag: 'BUTTON' })
      await ctx.close()
    })
  }

  // MUTATION: in removeCol drop the `fromMenu` line (or the ctxReturnRef assignment).
  test('Remove: focus goes to the next swatch\'s "...", or the previous one if the last was removed', async ({ browser }) => {
    const { ctx, page } = await at(browser, 1440)
    await openMenu(page, 1)
    await choose(page, 'Remove')
    await expect(page.locator('.pal-col')).toHaveCount(4)
    // swatch 1 is gone; the old swatch 2 now sits in slot 1
    await expect.poll(() => focusPlace(page), { message: 'focus after removing a middle swatch' }).toEqual({ col: 1, onMore: true, tag: 'BUTTON' })

    await openMenu(page, 3) // now the last of four
    await choose(page, 'Remove')
    await expect(page.locator('.pal-col')).toHaveCount(3)
    await expect.poll(() => focusPlace(page), { message: 'focus after removing the last swatch' }).toEqual({ col: 2, onMore: true, tag: 'BUTTON' })
    await ctx.close()
  })

  // A mouse press must not light a focus ring on the "..." it hands focus to.
  test('a mouse-chosen item leaves focus on the "..." without a keyboard ring', async ({ browser }) => {
    const { ctx, page } = await at(browser, 1440)
    const col = page.locator('.pal-col').nth(2)
    await col.hover()
    await col.locator('[data-pal="more"]').click()
    await page.getByRole('menuitem', { name: 'Lock', exact: true }).click()
    await expect.poll(() => focusPlace(page)).toEqual({ col: 2, onMore: true, tag: 'BUTTON' })
    expect(await page.evaluate(() => document.activeElement.matches(':focus-visible')), 'no ring after a mouse choice').toBe(false)
    await ctx.close()
  })

  // MUTATION: give `.pal-menu` `overflow: hidden` in palette-new.css.
  test('ArrowDown and End keep the focused item inside a menu that scrolls', async ({ browser }) => {
    // Short enough that the menu scrolls.
    const { ctx, page } = await at(browser, 1440, { height: 520 })
    const menu = await openMenu(page, 1)
    expect(await menu.evaluate((m) => m.scrollHeight - m.clientHeight), 'the menu scrolls').toBeGreaterThan(20)
    const inside = () => page.evaluate(() => {
      const m = document.querySelector('.pal-menu--colour').getBoundingClientRect()
      const r = document.activeElement.getBoundingClientRect()
      return r.top >= m.top - 0.5 && r.bottom <= m.bottom + 0.5
    })
    const items = await menu.locator('[role=menuitem]:not(:disabled)').count()
    expect(items, 'enough items to scroll').toBeGreaterThan(6)
    for (let k = 1; k < items; k++) {
      await page.keyboard.press('ArrowDown')
      await expect.poll(inside, { message: `item ${k + 1} is in view` }).toBe(true)
    }
    await page.keyboard.press('Home')
    await expect.poll(inside, { message: 'Home: the first item is in view' }).toBe(true)
    await page.keyboard.press('End')
    await expect.poll(inside, { message: 'End: the last item is in view' }).toBe(true)
    await ctx.close()
  })
})
