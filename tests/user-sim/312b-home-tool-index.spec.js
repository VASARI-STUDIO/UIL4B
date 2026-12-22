// HOME TOOL INDEX (#try-index), UNDER "TRY THE TOOLS": THE NINE TOOLS THE SHOWCASE DOES NOT DEMO.
//
//   1. 1440, fine pointer: nine rows, grouped, every one a link to its /create/* route, and the
//      showcase's own four tools are not repeated.
//   2. "See all N tools" goes to /tools.
//   3. 1440: hovering a row, and focusing one with the keyboard, swaps the one preview frame to that tool.
//   4. 390 touch: every row shows its own thumb and there is no preview frame.
//
// MUTATIONS (each turns a test red):
//   - drop an `exclude` id, or a group from toolGroups.js -> the row count / names in test 1.
//   - point the "See all" Link somewhere else in HomeToolIndex.jsx -> test 2.
//   - remove onPointerEnter or onFocus from the row Link -> the matching half of test 3.
//   - render the thumb on desktop, or the frame on touch (the `preview` flag) -> tests 3 and 4.
import { test, expect } from './base.js'
import { go, homeSectionsLoaded, watch } from './helpers.js'

const INDEX = '#try-index'
// Hand-checked: the nine live, non-beta tools the four showcase tools leave out.
const NINE = 9
const caption = (page) => page.locator(`${INDEX} .hti-cap b`)

async function reach(page) {
  await go(page, '/')
  await homeSectionsLoaded(page)
  await page.locator(INDEX).scrollIntoViewIfNeeded()
  await expect(page.locator(`${INDEX} .hti-row`).first()).toBeVisible()
}

test.describe('home tool index on a desktop with a mouse', () => {
  test.use({ viewport: { width: 1440, height: 900 } })

  test('nine rows, each a link to its own Create route', async ({ page }) => {
    watch(page, 'visitor')
    await reach(page)
    const rows = page.locator(`${INDEX} .hti-row`)
    await expect(rows).toHaveCount(NINE)
    const hrefs = await rows.evaluateAll((els) => els.map((a) => a.getAttribute('href')))
    for (const h of hrefs) expect(h, 'a row links to a Create tool').toMatch(/^\/create\/[a-z0-9-]+/)
    expect(new Set(hrefs).size, 'no tool appears twice').toBe(NINE)
    // None of the four tools the showcase above already demos.
    const showcase = await page.locator('#try .ht-go').evaluateAll((els) => els.map((a) => new URL(a.href).pathname))
    for (const p of showcase) expect(hrefs, `${p} is in the showcase and not repeated`).not.toContain(p)
    expect(await page.locator(`${INDEX} .hti-group`).count(), 'the rows sit under group labels').toBeGreaterThan(1)
  })

  test('"See all N tools" goes to /tools', async ({ page }) => {
    watch(page, 'visitor')
    await reach(page)
    const all = page.locator(`${INDEX} .hti-all`)
    await expect(all).toHaveText(/^See all \d+ tools$/)
    await expect(all).toHaveAttribute('href', '/tools')
    await all.click()
    await expect(page).toHaveURL(/\/tools$/)
  })

  test('hovering a row, or focusing one, swaps the one preview frame', async ({ page }) => {
    watch(page, 'visitor')
    await reach(page)
    await expect(page.locator(`${INDEX} .hti-frame`)).toHaveCount(1)
    await expect(page.locator(`${INDEX} .hti-thumb`), 'no thumbs beside the frame').toHaveCount(0)
    const rows = page.locator(`${INDEX} .hti-row`)
    const nameOf = (i) => rows.nth(i).locator('.hti-name').innerText()
    const first = await nameOf(0)
    const last = await nameOf(NINE - 1)
    await expect(caption(page)).toHaveText(first)
    // Hover (red if onPointerEnter is dropped).
    await rows.nth(NINE - 1).hover()
    await expect(caption(page)).toHaveText(last)
    await expect(page.locator(`${INDEX} .hti-plate[data-on="true"]`)).toHaveCount(1)
    // Focus by keyboard (red if onFocus is dropped).
    await page.mouse.move(2, 2)
    await rows.nth(3).focus()
    await expect(caption(page)).toHaveText(await nameOf(3))
    await expect(page.locator(`${INDEX} .hti-plate[data-on="true"]`)).toHaveCount(1)
  })
})

test.describe('home tool index on a touch tablet', () => {
  test.use({ viewport: { width: 768, height: 1024 }, hasTouch: true, isMobile: true })

  test('every row carries its thumb and there is no preview frame', async ({ page }) => {
    watch(page, 'visitor')
    await reach(page)
    await expect(page.locator(`${INDEX} .hti-row`)).toHaveCount(NINE)
    await expect(page.locator(`${INDEX} .hti-thumb`)).toHaveCount(NINE)
    await expect(page.locator(`${INDEX} .hti-frame`)).toHaveCount(0)
    await expect(page.locator(`${INDEX} .hti-pv`)).toHaveCount(0)
  })
})
