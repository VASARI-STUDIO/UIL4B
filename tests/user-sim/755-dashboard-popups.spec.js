// The dashboard's covers and the pop-ups a project opens: nothing hidden without a sign, nothing out of
// order for the keyboard, and text that follows the browser's own font size.
import { test, expect } from '@playwright/test'
import { go, signIn, watch } from './helpers.js'
import { half } from './fixtures/dashboard-projects.js'

const menuOf = async (page, size) => {
  await page.setViewportSize(size)
  await signIn(page, { plan: 'free', projects: 3 })
  await go(page, '/projects/seed-1')
  await page.getByRole('button', { name: /^Actions for/ }).click()
  const menu = page.getByRole('menu')
  await expect(menu).toBeVisible()
  await menu.evaluate((el) => Promise.all((el.closest('.v3m-sheet') || el).getAnimations().map((a) => a.finished)))
  return menu
}

// BREAK: drop the .v3m--sheet.uh-menu height in v3-menus.css.
test('390x664: the whole project menu fits, Delete included', async ({ page }) => {
  watch(page, 'someone tidying their projects on a phone')
  const menu = await menuOf(page, { width: 390, height: 664 })
  await expect(menu.getByRole('menuitem', { name: 'Delete…' })).toBeInViewport({ ratio: 1 })
  await expect(menu).not.toHaveAttribute('data-more')
})

// BREAK: drop markMore in Menu.jsx, or its ::after in v3-menus.css.
for (const size of [{ width: 320, height: 568 }, { width: 640, height: 360 }]) {
  test(`${size.width}x${size.height}: the menu fades while more rows are below, and stops at the end`, async ({ page }) => {
    watch(page, 'someone looking for Delete on a small phone')
    const menu = await menuOf(page, size)
    await expect(menu).toHaveAttribute('data-more')
    expect(await menu.evaluate((el) => getComputedStyle(el, '::after').height)).toBe('20px')
    // A row reached by keyboard is clear of the fade.
    const rows = await menu.getByRole('menuitem').count()
    for (let i = 0; i < rows; i++) {
      await page.keyboard.press('ArrowDown')
      await expect.poll(() => menu.evaluate((el) => {
        const box = el.getBoundingClientRect()
        return box.bottom - (el.hasAttribute('data-more') ? 20 : 0) - document.activeElement.getBoundingClientRect().bottom
      }), { message: `row ${i + 1} sits under the fade` }).toBeGreaterThanOrEqual(-1)
    }
    await expect(menu).not.toHaveAttribute('data-more')
    await expect(menu.getByRole('menuitem', { name: 'Delete…' })).toBeInViewport({ ratio: 1 })
  })
}

// BREAK: write Cancel first at every width in ConfirmDialog.
for (const size of [{ width: 390, height: 664 }, { width: 1440, height: 900 }]) {
  test(`${size.width}: Tab goes through the delete box in the order it is drawn`, async ({ page }) => {
    watch(page, 'someone deleting a project by keyboard')
    const menu = await menuOf(page, size)
    await menu.getByRole('menuitem', { name: 'Delete…' }).click()
    const box = page.getByRole('dialog')
    const field = box.getByRole('textbox')
    await expect(field).toHaveAttribute('placeholder', 'Project name')
    await field.fill('Seeded Project 1')
    const at = () => page.evaluate(() => { const r = document.activeElement.getBoundingClientRect(); return Math.round(r.y) * 1e4 + r.x })
    const seen = [await at()]
    for (let i = 0; i < 2; i++) { await page.keyboard.press('Tab'); seen.push(await at()) }
    expect(seen).toEqual([...seen].sort((a, b) => a - b))
    await page.keyboard.press('Shift+Tab')
    await page.keyboard.press('Shift+Tab')
    await expect(field).toBeFocused()
  })
}

// BREAK: drop `align-self: stretch` from .ws-cover.
test('covers side by side end at one height, however long a name is', async ({ page }) => {
  watch(page, 'someone with one very long project name')
  await page.setViewportSize({ width: 390, height: 664 })
  await signIn(page, { plan: 'free', projects: 2 })
  await go(page, '/projects')
  await page.locator('.ws-cover .cv-field b').first().evaluate((el) => { el.textContent = 'Supercalifragilistic brand system refresh for the spring launch 2027, second round of changes' })
  const heights = await page.locator('.ws-cover').evaluateAll((all) => all.map((el) => Math.round(el.querySelector('.cover-art').getBoundingClientRect().height)))
  expect(heights).toHaveLength(2)
  expect(heights[0]).toBe(heights[1])
  expect(heights[0]).toBeGreaterThan(110)
})

// BREAK: write any of these sizes in px again.
test('a larger font size in the browser makes the dashboard, its menu and its boxes larger', async ({ page }) => {
  watch(page, 'someone whose browser is set to very large text')
  await page.setViewportSize({ width: 390, height: 664 })
  await signIn(page, { plan: 'free', projects: 3 })
  const size = (loc) => loc.first().evaluate((el) => parseFloat(getComputedStyle(el).fontSize))
  const read = async () => {
    await go(page, '/projects')
    const out = [await size(page.locator('.ws h1')), await size(page.locator('.ws h2')), await size(page.locator('.ws-cap small'))]
    await page.getByRole('button', { name: /^New project/ }).first().click()
    out.push(await size(page.getByRole('dialog').getByRole('heading')))
    await expect(page.getByRole('dialog')).toContainText('Free holds 3.')
    await go(page, '/projects/seed-1')
    await page.getByRole('button', { name: /^Actions for/ }).click()
    out.push(await size(page.getByRole('menuitem')))
    await page.getByRole('menuitem', { name: 'Delete…' }).click()
    out.push(await size(page.getByRole('dialog').getByRole('heading')), await size(page.getByRole('dialog').getByRole('button', { name: 'Cancel' })))
    return out
  }
  const before = await read()
  await page.addInitScript(() => document.addEventListener('DOMContentLoaded', () => { document.documentElement.style.fontSize = '32px' }))
  const after = await read()
  expect(after).toEqual(before.map((n) => n * 2))
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
})

const LONG = 'Harbour Lane Bakery and Community Kitchen brand refresh 2027'
const WORD = 'Donaudampfschifffahrtsgesellschaftskapitaensmuetzenfabrikant'
const doubled = (page) => page.addInitScript(() => document.addEventListener('DOMContentLoaded', () => { document.documentElement.style.fontSize = '32px' }))
// Each control, once scrolled to, is wholly on screen with nothing over it.
const hidden = (loc) => loc.evaluate((root) => [...root.querySelectorAll('button, input, a')].filter((el) => el.offsetWidth).flatMap((el) => {
  el.scrollIntoView({ block: 'nearest' })
  const r = el.getBoundingClientRect()
  const hit = document.elementFromPoint((r.left + r.right) / 2, (r.top + r.bottom) / 2)
  const seen = r.top >= -1 && r.bottom <= innerHeight + 1 && r.left >= -1 && r.right <= innerWidth + 1 && (el.contains(hit) || hit?.contains(el))
  return seen ? [] : [el.textContent.trim() || el.placeholder || el.getAttribute('aria-label')]
}))

// BREAK: put `overflow: hidden` back on .ov-confirm, or drop overflow-wrap from its text.
for (const name of [LONG, WORD]) {
  test(`320x640 at double text: every control in the delete box can be reached for ${name.slice(0, 12)}`, async ({ page }) => {
    watch(page, 'someone with very large text deleting a project with a long name')
    await doubled(page)
    await page.setViewportSize({ width: 320, height: 640 })
    await signIn(page, { plan: 'free', projects: [half('p-a', name)] })
    await go(page, '/projects/p-a')
    await page.getByRole('button', { name: /^Actions for/ }).click()
    await page.getByRole('menuitem', { name: 'Delete…' }).click()
    const box = page.getByRole('dialog')
    const field = box.getByRole('textbox')
    await expect(field, 'the field has focus, so it is on screen from the start').toBeInViewport({ ratio: 1 })
    await field.fill(name)
    for (const label of ['Permanently delete', 'Cancel']) {
      await page.keyboard.press('Tab')
      await expect(box.getByRole('button', { name: label })).toBeFocused()
      await expect(box.getByRole('button', { name: label })).toBeInViewport({ ratio: 1 })
    }
    expect(await hidden(box)).toEqual([])
    expect(await box.evaluate((el) => el.scrollWidth <= el.clientWidth + 1), 'nothing runs off its side').toBe(true)
  })
}

// BREAK: drop max-height or overflow-y from .ws-menu.
for (const size of [{ width: 320, height: 640 }, { width: 640, height: 360 }, { width: 1024, height: 500 }]) {
  test(`${size.width}x${size.height} at double text: every row of a card's menu can be reached`, async ({ page }) => {
    watch(page, 'someone with very large text opening a card with a long name')
    await doubled(page)
    await page.setViewportSize(size)
    await signIn(page, { plan: 'free', projects: [half('p-a', LONG)] })
    await go(page, '/projects')
    await page.locator('.ws-more').first().click()
    expect(await hidden(page.getByRole('menu'))).toEqual([])
  })
}

// BREAK: put .75rem back on .cv-full, or 10px back as the smallest name on a card.
for (const width of [320, 390]) {
  test(`${width}: no project name on a card is smaller than 13px`, async ({ page }) => {
    watch(page, 'someone looking for a project with a long name')
    await page.setViewportSize({ width, height: 664 })
    await signIn(page, { plan: 'free', projects: [half('p-a', LONG), half('p-b', WORD), half('p-c', `${LONG} and more`)] })
    await go(page, '/projects')
    const sizes = await page.locator('.ws-cover .cv-field b').evaluateAll((all) => all.map((el) => parseFloat(getComputedStyle(el).fontSize)))
    expect(sizes).toHaveLength(3)
    expect(Math.min(...sizes)).toBeGreaterThanOrEqual(13)
  })
}

// BREAK: drop the forced-colors rule for .uh-menu in v3-menus.css.
test('a contrast theme still says there are more rows in the menu', async ({ page }) => {
  watch(page, 'someone using a contrast theme on a small phone')
  await page.emulateMedia({ forcedColors: 'active' })
  const menu = await menuOf(page, { width: 320, height: 568 })
  await expect(menu).toHaveAttribute('data-more')
  const cue = await menu.evaluate((el) => { const s = getComputedStyle(el, '::after'); return [s.borderTopStyle, s.backgroundImage.startsWith('url(')] })
  expect(cue).toEqual(['solid', true])
})
