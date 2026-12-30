// The tools on each colour of the Palette page.
//
// On a computer a colour shows Edit, the lock and "..." at rest. Move left, Move
// right and Remove join them while the pointer is over the colour, or while the
// keyboard is visibly inside it. A mouse press leaves focus on a button without
// lighting it, so it does not keep the tools of a colour the pointer has left.
// Every action is also in the colour's "..." menu, which is how a keyboard, a
// touch screen and a phone reach them. Phones and tablets show only the lock and "...".
//
// MUTATIONS (each turns the test named red):
//   `.pal-col:hover .pal-hov .pal-i` removed from palette-new.css        -> "hovering a colour"
//   `:has(:focus-visible)` there changed to `:focus-within`              -> "a mouse press does not keep"
//   the `more.focus` hand-back in BoardMenu removed                      -> 133-palette-menu-returns-focus
//   `disabled: count <= 2` removed from the Remove button                -> "never goes under two colours"
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'

const FIVE = '/create/palette?c=1D6D20,28A474,54C151,DEE4D8,09390B'
const TWO = '/create/palette?c=1D6D20,DEE4D8'

async function at(browser, width, height, { touch = false, theme = 'light', path = FIVE, count = 5 } = {}) {
  const ctx = await browser.newContext({ viewport: { width, height }, ...(touch ? { deviceScaleFactor: 2, isMobile: true, hasTouch: true } : {}) })
  await ctx.addInitScript((t) => { try { localStorage.setItem('vs-t', t) } catch { /* private mode */ } }, theme)
  const page = await ctx.newPage()
  watch(page, `palette visitor at ${width}px`)
  await go(page, path)
  await expect(page.locator('.pal-col')).toHaveCount(count)
  return { ctx, page, cols: page.locator('.pal-col'), menu: page.locator('.pal-menu--colour') }
}

const codes = async (page) => (await page.locator('.pal-col .pal-hex').allTextContents()).map((s) => s.trim())

/** Which colours show Move and Remove right now. */
const showing = (page) => page.evaluate(() => [...document.querySelectorAll('.pal-col')]
  .map((c, i) => ({ i, on: [...c.querySelectorAll('.pal-hov button')].some((b) => parseFloat(getComputedStyle(b).opacity) > 0.3) }))
  .filter((c) => c.on).map((c) => c.i))

test.describe('the tools on a colour, on a computer', () => {
  test('hovering a colour shows Move and Remove, and both work', async ({ browser }) => {
    const { ctx, page, cols } = await at(browser, 1440, 900)
    const start = await codes(page)
    await page.mouse.move(5, 5)
    await expect.poll(() => showing(page), { message: 'nothing at rest' }).toEqual([])
    await cols.nth(1).hover()
    await expect.poll(() => showing(page)).toEqual([1])
    await cols.nth(1).getByRole('button', { name: /^Move right: / }).click()
    await expect.poll(() => codes(page)).toEqual([start[0], start[2], start[1], start[3], start[4]])
    // The columns slide to their new places. The pointer stays where it pressed, as a hand does: aimed at a
    // column that is still sliding, it would end up over the next one.
    await expect.poll(() => page.evaluate(() => [...document.querySelectorAll('.pal-col')].flatMap((c) => c.getAnimations()).length)).toBe(0)
    await expect.poll(() => showing(page), { message: 'the tools come back under a pointer that has not moved' }).toEqual([1])
    await cols.nth(1).getByRole('button', { name: /^Remove / }).click()
    await expect.poll(() => codes(page), { message: 'exactly the colour pressed went' }).toEqual([start[0], start[1], start[3], start[4]])
    await ctx.close()
  })

  test('a mouse press does not keep the tools of a colour the pointer has left', async ({ browser }) => {
    const { ctx, page, cols } = await at(browser, 1440, 900)
    await cols.nth(1).hover()
    await cols.nth(1).locator('[data-pal="lock"]').click()
    await cols.nth(3).hover()
    await expect.poll(() => showing(page)).toEqual([3])
    await ctx.close()
  })

  test('Tab walks the colour, Edit, Lock, "...", the code and the tints, each drawn and lit', async ({ browser }) => {
    const { ctx, page, cols } = await at(browser, 1440, 900)
    await cols.first().locator('[data-pal="hit"]').focus()
    for (const name of [/^Edit Primary, /, /^Edit Primary$/, /^Lock Primary$/, /^Options for Primary, /, /^Copy #/, /^Tints of #/]) {
      const now = page.locator(':focus')
      await expect(now).toHaveAccessibleName(name)
      expect(await now.evaluate((el) => {
        const r = el.getBoundingClientRect()
        return el.matches(':focus-visible') && getComputedStyle(el).outlineStyle !== 'none' && r.width > 0 && r.height > 0
      }), `${name} is drawn with a focus ring`).toBe(true)
      await page.keyboard.press('Tab')
    }
    expect(await showing(page), 'the keyboard inside a colour shows its tools too').not.toContain(3)
    await ctx.close()
  })

  test('every hover tool is also in the menu, and works from the keyboard', async ({ browser }) => {
    const { ctx, page, cols, menu } = await at(browser, 1440, 900)
    const start = await codes(page)
    const choose = async (i, name) => {
      await cols.nth(i).locator('[data-pal="more"]').focus()
      await page.keyboard.press('Enter')
      await expect(menu).toBeVisible()
      const row = menu.getByRole('menuitem', { name, exact: true })
      for (let k = 0; k < 24 && !(await row.evaluate((el) => el === document.activeElement)); k++) await page.keyboard.press('ArrowDown')
      await expect(row).toBeFocused()
      await page.keyboard.press('Enter')
      await expect(menu).toHaveCount(0)
    }
    await choose(2, 'Move left')
    await expect.poll(() => codes(page)).toEqual([start[0], start[2], start[1], start[3], start[4]])
    await choose(1, 'Move right')
    await expect.poll(() => codes(page)).toEqual(start)
    await choose(4, 'Remove')
    await expect.poll(() => codes(page)).toEqual(start.slice(0, 4))
    await choose(0, 'Edit colour')
    await expect(page.locator('.pal-dock.one')).toBeVisible()
    await ctx.close()
  })

  test('a palette never goes under two colours', async ({ browser }) => {
    const { ctx, page, cols, menu } = await at(browser, 1440, 900, { path: TWO, count: 2 })
    await cols.first().hover()
    await expect(cols.first().getByRole('button', { name: /^Remove / })).toBeDisabled()
    await cols.first().locator('[data-pal="more"]').click()
    await expect(menu).toBeVisible()
    await expect(menu.getByRole('menuitem', { name: 'Remove' })).toHaveCount(0)
    expect(await codes(page)).toHaveLength(2)
    await ctx.close()
  })

  for (const width of [1024, 1440]) {
    test(`eight colours at ${width}: no control leaves its own colour`, async ({ browser }) => {
      const { ctx, page, cols } = await at(browser, width, 800, { path: '/create/palette?c=1D6D20,28A474,54C151,DEE4D8,09390B,2A60E8,F3B6CF,17192B', count: 8 })
      for (const i of [0, 4, 7]) {
        await cols.nth(i).hover()
        const out = await cols.nth(i).evaluate((c) => {
          const box = c.getBoundingClientRect()
          return [...c.querySelectorAll('button:not(.pal-gap)')].filter((b) => b.offsetParent)
            .map((b) => ({ name: b.getAttribute('aria-label'), r: b.getBoundingClientRect() }))
            .filter(({ r }) => r.left < box.left - 1 || r.right > box.right + 1 || r.bottom > box.bottom + 1)
            .map(({ name }) => name)
        })
        expect(out, `colour ${i + 1}`).toEqual([])
      }
      await expect(page.locator('html')).toHaveJSProperty('scrollLeft', 0)
      await ctx.close()
    })
  }

  for (const index of [0, 4]) {
    test(`the panel for colour ${index + 1} is whole on screen and covers none of the colours`, async ({ browser }) => {
      const { ctx, page, cols } = await at(browser, 1440, 900)
      await cols.nth(index).locator('[data-pal="hit"]').click()
      const panel = page.locator('.pal-dock.one')
      for (const tab of ['Edit', 'Tints', 'Values', 'Nearest']) {
        await panel.locator('.pal-tabs').getByRole('button', { name: tab, exact: true }).click()
        const box = await panel.boundingBox()
        const board = await page.locator('.pal-board').boundingBox()
        expect(box.y + box.height, `${tab}: the foot is on screen`).toBeLessThanOrEqual(901)
        expect(box.y, `${tab}: under the colours`).toBeGreaterThanOrEqual(board.y + board.height - 1)
      }
      await ctx.close()
    })
  }
})

test.describe('the tools on a colour, on a touch screen', () => {
  for (const [width, height, theme] of [[390, 664, 'light'], [390, 844, 'dark'], [820, 1180, 'light']]) {
    test(`${width}x${height} ${theme}: only the lock and "...", 44px each, and the last colour's menu is whole on screen`, async ({ browser }) => {
      const { ctx, page, cols, menu } = await at(browser, width, height, { touch: true, theme })
      const tools = await cols.last().locator('.pal-top button').evaluateAll((els) => els.filter((b) => b.offsetParent)
        .map((b) => ({ pal: b.dataset.pal, w: b.offsetWidth, h: b.offsetHeight })))
      expect(tools.map((t) => t.pal)).toEqual(['lock', 'more'])
      for (const t of tools) expect(Math.min(t.w, t.h), `${t.pal} is a 44px target`).toBeGreaterThanOrEqual(44)
      await cols.last().locator('[data-pal="more"]').tap()
      await expect(menu).toBeVisible()
      for (const name of ['Edit colour', 'Move up', 'Remove']) {
        const row = menu.getByRole('menuitem', { name, exact: true })
        await row.scrollIntoViewIfNeeded()
        await expect(row).toBeInViewport({ ratio: 1 })
      }
      const start = await codes(page)
      await menu.getByRole('menuitem', { name: 'Remove', exact: true }).tap()
      await expect.poll(() => codes(page)).toEqual(start.slice(0, 4))
      await ctx.close()
    })
  }

  test('390x664: the eleven tints and Open Tint are all reachable in the panel', async ({ browser }) => {
    const { ctx, page, cols, menu } = await at(browser, 390, 664, { touch: true })
    await cols.nth(3).locator('[data-pal="more"]').tap()
    await menu.getByRole('menuitem', { name: 'Tints', exact: true }).tap()
    const tints = page.locator('.pal-dock.one .pal-tints')
    await expect(tints.getByRole('button', { name: /^Copy / })).toHaveCount(11)
    for (const button of [tints.getByRole('button').first(), tints.getByRole('button', { name: /^Copy / }).last(), tints.getByRole('button', { name: 'Open in Tint' })]) {
      await button.scrollIntoViewIfNeeded()
      await expect(button).toBeInViewport({ ratio: 1 })
      expect(await button.evaluate((el) => { const r = el.getBoundingClientRect(); return el.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)) }), 'nothing covers it').toBe(true)
    }
    await ctx.close()
  })
})
