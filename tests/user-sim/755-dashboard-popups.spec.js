// The dashboard's covers and the pop-ups a project opens: nothing hidden without a sign, nothing out of
// order for the keyboard, and text that follows the browser's own font size.
import { test, expect } from '@playwright/test'
import { go, signIn, watch } from './helpers.js'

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

// BREAK: put `max-height: calc(100dvh - 176px)` back on .v3m--sheet.
test('390x664: the whole project menu fits, Delete included', async ({ page }) => {
  watch(page, 'someone tidying their projects on a phone')
  const menu = await menuOf(page, { width: 390, height: 664 })
  await expect(menu.getByRole('menuitem', { name: 'Delete…' })).toBeInViewport({ ratio: 1 })
  await expect(menu).not.toHaveAttribute('data-more')
})

// BREAK: drop the data-more effect in Menu.jsx, or its ::after in v3-menus.css.
for (const size of [{ width: 320, height: 568 }, { width: 640, height: 360 }]) {
  test(`${size.width}x${size.height}: the menu fades while more rows are below, and stops at the end`, async ({ page }) => {
    watch(page, 'someone looking for Delete on a small phone')
    const menu = await menuOf(page, size)
    await expect(menu).toHaveAttribute('data-more')
    expect(await menu.evaluate((el) => getComputedStyle(el, '::after').height)).toBe('44px')
    // A row reached by keyboard is clear of the fade.
    const rows = await menu.getByRole('menuitem').count()
    for (let i = 0; i < rows; i++) {
      await page.keyboard.press('ArrowDown')
      await expect.poll(() => menu.evaluate((el) => {
        const box = el.getBoundingClientRect()
        return box.bottom - (el.hasAttribute('data-more') ? 40 : 0) - document.activeElement.getBoundingClientRect().bottom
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
