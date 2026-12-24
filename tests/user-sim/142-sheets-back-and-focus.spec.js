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
import { go, signIn, watch } from './helpers.js'

const PHONE = { width: 390, height: 844 }

const SHEETS = [
  { name: 'toolbar More sheet', open: (p) => p.locator('.tl-more-btn').first().click(), sheet: '.tl-sheet' },
  { name: 'seed colour picker', open: (p) => p.locator('.plb-seedchip').first().click(), sheet: '.cpk-pad' },
  { name: 'Save or share', open: (p) => p.locator('[aria-label="Save or share"]').first().click(), sheet: '.plb-savemenu' },
  { name: 'Explore', open: (p) => p.getByRole('button', { name: 'Explore palettes and brands' }).first().click(), sheet: '.plb-sx' },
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

// BREAK: drop the pickerBackRef hook in PaletteBuilder.jsx -> Back leaves the page.
test('/create/palette at 390, Pro: Back closes the colour editor and the edit stays', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: PHONE, hasTouch: true, isMobile: true })
  const page = await ctx.newPage()
  watch(page, 'a Pro designer pressing Back after moving a hue')
  await signIn(page, { plan: 'pro' })
  await go(page, '/create/palette?c=1D6D20,28A474,54C151,DEE4D8,09390B')
  const hex = page.locator('.plb-col .plb-hex').first()
  await page.locator('[aria-label^="More actions for"]').first().click()
  await page.getByRole('menuitem', { name: 'Edit in HCT', exact: true }).click()
  const editor = page.locator('.plb-picker')
  await expect(editor).toBeVisible()
  await editor.locator('input[type=range]').first().focus()
  for (let n = 0; n < 5; n++) await page.keyboard.press('ArrowRight')
  await expect(hex).not.toHaveText('#1D6D20')
  const edited = await hex.textContent()
  await page.goBack()
  await expect(editor).toHaveCount(0)
  await expect(page).toHaveURL(/create\/palette/)
  await expect(hex).toHaveText(edited)
  await ctx.close()
})

// BREAK: drop the keptEdits.set call in IconLibrary.jsx -> the turn is gone on reopening;
// drop useBackOnPhone there -> Back leaves the library.
test('/create/icons at 390: Back closes the icon editor, and its unsaved edits are there on reopening', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: PHONE, hasTouch: true, isMobile: true })
  const page = await ctx.newPage()
  watch(page, 'someone on a phone pressing Back after turning an icon')
  await go(page, '/create/icons')
  const tiles = page.locator('.ig .ic[aria-label^="Customise "]')
  await expect(tiles.first()).toBeVisible({ timeout: 20000 })
  const label = await tiles.first().getAttribute('aria-label')
  const tile = page.locator(`.ig .ic[aria-label="${label}"]`).first()
  const editor = page.locator('.ied')
  const flip = editor.getByRole('button', { name: 'Flip horizontally' })
  await tile.click()
  await flip.click()
  await expect(flip).toHaveAttribute('aria-pressed', 'true')
  await page.goBack()
  await expect(editor).toHaveCount(0)
  await expect(page).toHaveURL(/create\/icons/)
  await tile.click()
  await expect(flip).toHaveAttribute('aria-pressed', 'true')
  await editor.getByRole('button', { name: 'Close customiser' }).click()
  await expect(editor).toHaveCount(0)
  await tile.click()
  await expect(flip).toHaveAttribute('aria-pressed', 'false')
  await ctx.close()
})

// BREAK: drop `touched ||` from the Back handler in IconLibrary.jsx -> the saved colour is back on reopening.
test('/create/icons at 390: a saved icon changed back to the default colour keeps that change after Back', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: PHONE, hasTouch: true, isMobile: true })
  const page = await ctx.newPage()
  watch(page, 'someone on a phone undoing the colour of an icon they saved')
  const saved = { key: 'vs-custom-icons:1:line', ts: 1, name: 'Saved line', base: 'Saved line', iteration: 1, projectId: null, pack: null, cdn: false, color: '#000000', size: 24, isStroke: true, colored: false, svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 12h16"/></svg>' }
  await page.addInitScript((list) => localStorage.setItem('vs-custom-icons', JSON.stringify(list)), [saved])
  await go(page, '/create/icons')
  await expect(page.locator('.ig .ic').first()).toBeVisible({ timeout: 20000 })
  await page.locator('button.ig-mine').click()
  const tile = page.locator('.ig .ic', { hasText: 'Saved line' })
  const editor = page.locator('.ied')
  const colour = (name) => editor.getByRole('radio', { name, exact: true })
  await tile.click()
  await expect(colour('Black')).toHaveAttribute('aria-checked', 'true')
  await colour('Default').click()
  await expect(colour('Default')).toHaveAttribute('aria-checked', 'true')
  await page.goBack()
  await expect(editor).toHaveCount(0)
  await tile.click()
  await expect(colour('Default')).toHaveAttribute('aria-checked', 'true')
  await ctx.close()
})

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
  await page.locator('.pnav-find').click()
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

test('/create/gradient: the free Tints menu offers See what Pro adds, and it goes to /plans', async ({ page }) => {
  watch(page, 'a free person opening Tints')
  await go(page, '/create/gradient')
  await page.getByRole('button', { name: /^Tints of stop \d+ \(Pro\)$/ }).first().click()
  const menu = page.getByRole('menu', { name: /^Tints of stop/ })
  await expect(menu).toBeVisible()
  const upgrade = menu.getByRole('menuitem', { name: 'See what Pro adds' })
  await expect(upgrade, 'exactly one Upgrade action').toHaveCount(1)
  await upgrade.click()
  await expect(page).toHaveURL(/\/plans$/)
})
