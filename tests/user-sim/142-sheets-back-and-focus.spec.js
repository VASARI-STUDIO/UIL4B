// A PHONE'S BACK BUTTON CLOSES AN OPEN SHEET, SEARCH KEEPS TAB INSIDE, AND THE
// FREE TINTS MENU HAS A WAY TO /plans.
//
//   1. At 390, on /create/palette, each of these sheets closes on Back and the
//      page stays where it is (same URL): the toolbar's More sheet, the seed
//      colour picker, Save or share, and a swatch's More actions. Closing by
//      Escape or the X leaves no extra history entry behind.
//   2. Search (the aria-modal panel) keeps Tab and Shift+Tab inside .cp-panel.
//   3. For a free person the Tints menu on /create/gradient offers one
//      "Upgrade to Pro" button, and pressing it goes to /plans.
//
// What breaks it, in the source:
//   - the useCloseOnBack calls in src/components/tool/ToolLayout.jsx,
//     src/components/menu/Menu.jsx, src/components/ColorPickerPop.jsx,
//     src/components/tool/SaveShareMenu.jsx: remove one and Back leaves the page
//   - the Tab wrap in src/hooks/useModalDialog.js: restore the old selector (which
//     counted tabindex="-1" rows as tab stops) and the third Tab leaves the panel
//   - the `foot` on <Menu> in src/components/tool/StopTintMenu.jsx
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'

const PHONE = { width: 390, height: 844 }

const SHEETS = [
  { name: 'toolbar More sheet', open: (p) => p.locator('.tl-more-btn').first().click(), sheet: '.tl-sheet' },
  { name: 'seed colour picker', open: (p) => p.locator('.plb-seedchip').first().click(), sheet: '.cpk-pad' },
  { name: 'Save or share', open: (p) => p.locator('[aria-label="Save or share"]').first().click(), sheet: '.plb-savemenu' },
  { name: "a swatch's More actions", open: (p) => p.locator('[aria-label^="More actions for"]').first().click(), sheet: '.v3m--sheet' },
]

for (const s of SHEETS) {
  test(`/create/palette at 390: Back closes ${s.name} and stays on the page`, async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: PHONE, hasTouch: true, isMobile: true })
    const page = await ctx.newPage()
    watch(page, 'someone on a phone pressing Back with a sheet open')
    await go(page, '/create/palette')
    const url = page.url()
    await s.open(page)
    await expect(page.locator(s.sheet).first(), `${s.name} did not open`).toBeVisible()
    await page.goBack()
    await expect(page.locator(s.sheet).first(), `${s.name} is still open after Back`).toBeHidden()
    expect(page.url(), 'Back left the page instead of closing the sheet').toBe(url)
    await ctx.close()
  })
}

test('/create/palette at 390: closing a sheet with Escape leaves no extra history entry', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: PHONE, hasTouch: true, isMobile: true })
  const page = await ctx.newPage()
  watch(page, 'someone on a phone closing a sheet by key')
  await go(page, '/create/palette')
  // history.length never shrinks on Back, so read the router's own entry index and the overlay stack instead.
  const entry = () => page.evaluate(() => ({ idx: history.state?.idx, overlays: (history.state?.__overlays || []).length }))
  const before = await entry()
  await page.locator('.tl-more-btn').first().click()
  await expect(page.locator('.tl-sheet').first()).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.locator('.tl-sheet').first()).toBeHidden()
  await expect.poll(entry, 'a closed sheet left its history entry on top').toEqual(before)
  await ctx.close()
})

test('search keeps Tab and Shift+Tab inside the panel', async ({ page }) => {
  watch(page, 'someone tabbing around the search panel')
  await go(page, '/create/palette')
  await page.locator('.pnav-search-field').click()
  await expect(page.locator('.cp-panel')).toBeVisible()
  const inside = () => page.evaluate(() => !!document.activeElement?.closest('.cp-panel'))
  for (let i = 0; i < 8; i++) {
    await page.keyboard.press('Tab')
    expect(await inside(), `Tab press ${i + 1} left the search panel`).toBe(true)
  }
  for (let i = 0; i < 8; i++) {
    await page.keyboard.press('Shift+Tab')
    expect(await inside(), `Shift+Tab press ${i + 1} left the search panel`).toBe(true)
  }
})

test('/create/gradient: the free Tints menu offers Upgrade to Pro, and it goes to /plans', async ({ page }) => {
  watch(page, 'a free person opening Tints')
  await go(page, '/create/gradient')
  await page.getByRole('button', { name: /^Tints of stop \d+ \(Pro\)$/ }).first().click()
  const menu = page.getByRole('menu', { name: /^Tints of stop/ })
  await expect(menu).toBeVisible()
  const upgrade = menu.getByRole('menuitem', { name: 'Upgrade to Pro' })
  await expect(upgrade, 'exactly one Upgrade action').toHaveCount(1)
  await upgrade.click()
  await expect(page).toHaveURL(/\/plans$/)
})
