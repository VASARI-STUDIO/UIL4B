// ICON EDITOR REVIEW FIXES: a free 20px on a phone, focus kept by a child overlay, Clear all with Undo, a full project in the save picker.
//
// MUTATIONS (src/pages/IconLibrary.jsx unless named):
//   customOpensProPrompt (src/utils/iconSize.js) ignores `narrow`  -> "free at 390: Custom opens the field and 20 can be picked"
//   the CHILD_OVERLAY early return in the Tab trap is removed       -> "Tab inside the Pro popup stays in the popup"
//   handleClearCustom drops its toast action, or undo writes nothing -> "Clear all can be undone"
//   the full project row is aria-disabled again, or its click returns early instead of calling showProGate('saves')
//                                                                    -> "a full project row in the save picker opens the Pro prompt"
import { test, expect } from './base.js'
import { go, signIn, watch } from './helpers.js'

const PERSONA = 'someone tuning an icon in the editor'

async function openAs(browser, plan, viewport) {
  const ctx = await browser.newContext({ colorScheme: 'dark', viewport })
  const page = await ctx.newPage()
  watch(page, PERSONA)
  await signIn(page, { plan })
  await go(page, '/create/icons')
  const cell = page.locator('.ig .ic').first()
  await expect(cell).toBeVisible({ timeout: 20_000 })
  await cell.click()
  await expect(page.locator('.ied-ground')).toBeVisible({ timeout: 20_000 })
  await expect(page.locator('.ied-cell-s[data-s="16"] svg')).toBeVisible({ timeout: 20_000 })
  return { ctx, page }
}

const sizeGroup = (page) => page.getByRole('radiogroup', { name: 'Export size' })

test('free at 390: Custom opens the field and 20 can be picked; another size still opens the Pro popup', async ({ browser }) => {
  const { ctx, page } = await openAs(browser, 'free', { width: 390, height: 844 })
  await expect(sizeGroup(page).locator('.ied-cell-s[data-s="20"]')).toHaveCount(0)
  await sizeGroup(page).getByRole('radio', { name: /^Custom/ }).click()
  const field = page.getByRole('textbox', { name: 'Custom size' })
  await expect(field).toBeVisible()
  await expect(page.getByRole('dialog', { name: /is Pro$/ })).toHaveCount(0)
  await field.fill('20')
  await field.press('Enter')
  await expect(sizeGroup(page).getByRole('radio', { name: 'Custom, 20 pixels' })).toHaveAttribute('aria-checked', 'true')
  await field.fill('40')
  await field.press('Enter')
  await expect(page.getByRole('dialog', { name: 'Custom export sizes are Pro' })).toBeVisible()
  await ctx.close()
})

test('Tab inside the Pro popup stays in the popup', async ({ browser }) => {
  const { ctx, page } = await openAs(browser, 'free', { width: 1440, height: 900 })
  await page.getByRole('radiogroup', { name: 'Line style' }).getByRole('radio', { name: /^Sharp/ }).click()
  const dialog = page.getByRole('dialog', { name: 'The Sharp line style is Pro', exact: true })
  await expect(dialog).toBeVisible()
  for (let i = 0; i < 3; i++) {
    await page.keyboard.press('Tab')
    expect(await dialog.evaluate((el) => el.contains(document.activeElement)), `Tab ${i + 1} left the popup`).toBe(true)
  }
  await ctx.close()
})

test('Clear all can be undone', async ({ browser }) => {
  const ctx = await browser.newContext({ colorScheme: 'dark', viewport: { width: 1440, height: 900 } })
  const page = await ctx.newPage()
  watch(page, PERSONA)
  await signIn(page, { plan: 'pro' })
  await go(page, '/create/icons')
  await page.evaluate(() => {
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 12h16"/></svg>'
    const rec = (n) => ({ key: `vs-custom-icons:${n}`, ts: n, base: 'icon', iteration: n, name: `Custom (icon ${n})`, projectId: 'p', pack: null, cdn: false, svg, color: '', size: 24, stroke: 2, cap: 'round', join: 'round', isStroke: true, colored: false })
    localStorage.setItem('vs-custom-icons', JSON.stringify([rec(1), rec(2), rec(3)]))
  })
  await page.getByRole('button', { name: /My icons/i }).first().click()
  const grid = page.locator('.ig-myicons .ig-mysec').first().locator('.ic')
  await expect(grid).toHaveCount(3)
  await page.getByRole('button', { name: 'Clear all saved icons' }).click()
  await expect(grid).toHaveCount(0)
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('vs-custom-icons') || '[]').length)).toBe(0)
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(grid).toHaveCount(3)
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('vs-custom-icons') || '[]').length)).toBe(3)
  await ctx.close()
})

test('a full project row in the save picker opens the Pro prompt', async ({ browser }) => {
  const ctx = await browser.newContext({ colorScheme: 'dark', viewport: { width: 1440, height: 900 } })
  const page = await ctx.newPage()
  watch(page, PERSONA)
  // One project, already holding the free plan's limit of icons.
  await signIn(page, { plan: 'free', projects: 1 })
  await go(page, '/create/icons')
  const LIMIT = 8
  await page.evaluate((limit) => {
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 12h16"/></svg>'
    const rec = (n) => ({ key: `vs-custom-icons:${n}`, ts: n, base: 'icon', iteration: n, name: `Custom (icon ${n})`, projectId: 'seed-1', pack: null, cdn: false, svg, color: '', size: 24, stroke: 2, cap: 'round', join: 'round', isStroke: true, colored: false })
    localStorage.setItem('vs-custom-icons', JSON.stringify(Array.from({ length: limit }, (_, i) => rec(i + 1))))
  }, LIMIT)
  const cell = page.locator('.ig .ic').first()
  await expect(cell).toBeVisible({ timeout: 20_000 })
  await cell.click()
  await expect(page.locator('.ied-ground')).toBeVisible({ timeout: 20_000 })
  const save = page.locator('#ied-save')
  await expect(save).toBeEnabled({ timeout: 20_000 })
  await save.click()
  const row = page.locator('.ied-pj', { hasText: 'Seeded Project 1' })
  await expect(row).toBeVisible()
  await expect(row, 'the full row says it is full').toContainText(`Full ${LIMIT} of ${LIMIT} icons`)
  await expect(row, 'the full row is pressable, not disabled').toBeEnabled()
  await expect(row).not.toHaveAttribute('aria-disabled', 'true')
  await row.click()
  await expect(page.getByRole('dialog', { name: 'This project is full', exact: true })).toBeVisible()
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('vs-custom-icons') || '[]').length), 'a full project took another icon').toBe(LIMIT)
  await ctx.close()
})
