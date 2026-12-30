// A message on the Palette page never sits on what someone has just opened: it
// waits behind an open menu, and rests on top of Explore where Explore covers the foot.
//
// To make it fail: remove the `.pal-menu` z-index rule beside `.toast` in
// palette-new.css, or the Explore branch of useMessageSpot in boardMotion.js.
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'
import { columns, openColourMenu, openExplore } from './palette-helpers.js'

const SHARED = '/create/palette?c=1E3A5F,2A9D8F,E9C46A,F4A261,E76F51'
const message = (page) => page.locator('.toast.show', { hasText: 'Opened the shared palette' })

for (const [width, height] of [[390, 664], [768, 1024]]) {
  test(`at ${width} the shared palette message stays clear of a menu and of Explore`, async ({ page }) => {
    watch(page, 'a visitor opening a shared palette')
    await page.setViewportSize({ width, height })
    await page.addInitScript(() => { localStorage.setItem('vs-palette-coach', '1') })
    await go(page, SHARED)
    await expect(columns(page)).toHaveCount(5)
    // The site's own message, held on screen for the whole test.
    const say = () => page.evaluate(() => window.dispatchEvent(new CustomEvent('uil4b:toast', { detail: { message: 'Opened the shared palette. Your brand kit is in Your workspace.', type: 'info', action: { label: 'Go back to it', onAction() {} }, duration: 60000 } })))
    await say()
    await expect(message(page)).toBeVisible()

    const menu = await openColourMenu(page, 1)
    await expect(menu.getByRole('menuitem', { name: 'Remove', exact: true })).toBeVisible()
    const covered = await menu.getByRole('menuitem').evaluateAll((els) => els.filter((el) => {
      const r = el.getBoundingClientRect()
      return document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)?.closest('.toast')
    }).map((el) => el.textContent))
    expect(covered, 'menu rows under the message').toEqual([])
    await page.keyboard.press('Escape')

    const explore = await openExplore(page)
    await expect.poll(async () => {
      const m = await message(page).boundingBox(); const e = await explore.boundingBox()
      return Math.round(e.y - (m.y + m.height))
    }, { message: 'the message covers Explore' }).toBeGreaterThanOrEqual(0)
  })
}
