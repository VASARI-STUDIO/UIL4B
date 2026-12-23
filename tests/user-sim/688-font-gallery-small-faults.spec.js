// FONT GALLERY: SEARCH FORGIVES SPACES, AND EACH MENU HAS ITS OWN NAME.
//
// MUTATIONS (each makes a test below go red):
//   - fontGallery.js, familyMatches: return `name.includes(typed)` only
//     -> both "without its space" tests go red.
//   - FontGallery.jsx, row2: `overflowLabel="More"` -> "one More button" goes red.
//   - FontDetailDialog.jsx: always 'Every weight, in your words'
//     -> "promises your words" goes red.
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'

const PERSONA = 'a designer looking for a typeface'

test('the gallery finds Open Sans typed without its space', async ({ page }) => {
  watch(page, PERSONA)
  await page.setViewportSize({ width: 390, height: 664 })
  await go(page, '/create/font-gallery')
  const search = page.getByRole('main').locator('input[type="search"], input[type="text"]').first()
  for (const typed of ['opensans', 'open-sans']) {
    await search.fill(typed)
    await expect(page.getByRole('main').getByText('Open Sans', { exact: true }).first(), typed).toBeVisible()
  }
})

test('the font browser finds Open Sans typed without its space', async ({ page }) => {
  watch(page, PERSONA)
  await page.setViewportSize({ width: 390, height: 664 })
  await go(page, '/create/font-pair')
  await page.getByRole('button', { name: /^Heading family/ }).click()
  await page.getByRole('button', { name: 'Browse heading family' }).click()
  await page.getByRole('dialog').locator('input').first().fill('opensans')
  await expect(page.getByRole('dialog').getByText('Open Sans', { exact: true }).first()).toBeVisible()
})

test('at 1024 the tool has one More button; the filter row has Filters, with Sort and Size inside', async ({ page }) => {
  watch(page, PERSONA)
  await page.setViewportSize({ width: 1024, height: 768 })
  await go(page, '/create/font-gallery')
  const main = page.getByRole('main')
  await expect(main.getByRole('button', { name: 'More', exact: true })).toHaveCount(1)
  await main.getByRole('button', { name: 'Filters', exact: true }).click()
  const menu = page.getByRole('dialog', { name: 'Filters' })
  await expect(menu).toBeVisible()
  await expect(menu.getByText('Sort').first()).toBeVisible()
  await expect(menu.getByText('Size').first()).toBeVisible()
})

test('the phone font page only promises your words once you have typed some', async ({ page }) => {
  watch(page, PERSONA)
  await page.setViewportSize({ width: 390, height: 664 })
  await go(page, '/create/font-gallery')
  await page.getByRole('main').getByText('Inter', { exact: true }).first().click()
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByRole('heading', { name: 'Every weight', exact: true })).toBeVisible()
  await expect(dialog.getByRole('heading', { name: 'Every weight, in your words' })).toHaveCount(0)
})
