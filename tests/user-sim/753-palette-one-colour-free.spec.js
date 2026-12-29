// Editing one colour is free, signed out, at every size: nothing pressed on a
// single colour opens the Pro window. On a phone the colour's menu shows every
// action at once, and its words match a list that runs top to bottom.
//
// MUTATION: open the Pro window from a slider in BoardDock.jsx, and "free" goes red.
// MUTATION: make `.pal-menu--sheet .pal-card` one column, and "at once" goes red.
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'
import { openColourMenu, editPanel, editTab } from './palette-helpers.js'

const BOARD = '/create/palette?c=1E3A5F,2A9D8F,E9C46A,F4A261,E76F51'
const proWindow = (page) => page.getByRole('dialog').filter({ hasText: /Pro/ })
const open = async (browser, width, height) => {
  const ctx = await browser.newContext({ viewport: { width, height }, isMobile: width < 1024, hasTouch: width < 1024 })
  const page = await ctx.newPage()
  await page.addInitScript(() => { try { localStorage.setItem('vs-palette-coach', '1') } catch { /* private mode */ } })
  watch(page, `a visitor editing one colour at ${width}x${height}`)
  await go(page, BOARD)
  await expect(page.locator('.pal-col')).toHaveCount(5)
  return { ctx, page }
}

for (const [w, h] of [[320, 568], [390, 664], [667, 375], [768, 1024], [1024, 768], [1440, 900]]) {
  test(`free: every way to edit one colour works signed out (${w})`, async ({ browser }) => {
    const { ctx, page } = await open(browser, w, h)
    const code = () => page.locator('.pal-col').nth(1).locator('.pal-hex').innerText()
    const start = await code()
    await (await openColourMenu(page, 1)).getByRole('menuitem', { name: 'Edit colour', exact: true }).click()
    await expect(editPanel(page)).toBeVisible()
    let last = start
    for (const name of ['Hue', 'Chroma', 'Tone']) {
      const slider = editPanel(page).getByRole('slider', { name: new RegExp(`^${name}`) })
      await slider.focus()
      for (let k = 0; k < 6; k++) await page.keyboard.press(name === 'Chroma' ? 'ArrowLeft' : 'ArrowRight')
      await expect.poll(code, `${name} did not change the colour`).not.toBe(last)
      last = await code()
      await expect(proWindow(page)).toHaveCount(0)
    }
    for (const tab of ['Tints', 'Values', 'Edit']) {
      await editTab(page, tab).click()
      await expect(proWindow(page), `${tab} asked for Pro`).toHaveCount(0)
    }
    // Pressing the colour itself, a second colour, and the lock.
    await page.locator('.pal-col').nth(2).locator('[data-pal="hit"]').click({ position: { x: 90, y: 12 } })
    await expect(editPanel(page)).toBeVisible()
    await expect(proWindow(page)).toHaveCount(0)
    await ctx.close()
  })
}

for (const [w, h] of [[390, 664], [390, 600], [360, 640]]) {
  test(`at once: a colour's menu shows Remove and every other action without scrolling (${w}x${h})`, async ({ browser }) => {
    const { ctx, page } = await open(browser, w, h)
    for (const i of [0, 2, 4]) {
      const menu = await openColourMenu(page, i)
      await menu.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)))
      await expect(menu.getByRole('menuitem', { name: 'Remove', exact: true })).toBeInViewport({ ratio: 1 })
      expect(await menu.evaluate((el) => { const c = el.querySelector('.pal-card'); return [c.scrollTop, c.scrollHeight - c.clientHeight] }), 'the sheet hides something below').toEqual([0, 0])
      const words = await menu.evaluate((el) => [...el.querySelectorAll('[role="menuitem"]')].map((b) => `${b.getAttribute('aria-label') || ''} ${b.textContent}`).join(' | '))
      expect(words).toMatch(/Move up/)
      expect(words).toMatch(/Move down/)
      expect(words).toMatch(/Add a colour above/)
      expect(words).toMatch(/Add a colour below/)
      expect(words, 'a list that runs down the screen has no left or right').not.toMatch(/\b(left|right)\b/i)
      await page.keyboard.press('Escape')
      await expect(menu).toHaveCount(0)
    }
    await ctx.close()
  })
}
