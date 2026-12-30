// The Palette Generator's colour-vision check: the menu rows, the eye icons,
// choosing a mode, and the strip above the board that says a mode is on.
//
// The Vision list opens from its button on the row or, when the row has no room for
// it, from More tools (`openPaletteList`).
//
// Each test names the code to break to see it fail (MUTATION lines).
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'
import { openPaletteList } from './palette-helpers.js'
import { decodePng, hexRgb, pixel } from '../helpers/png.js'
import { HARMONY_OFFSETS, simCvd } from '../../src/utils/colors.js'
import { VISION_MODES } from '../../src/utils/visionModes.js'

const IOS_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1'
const WIDTHS = [1440, 768, 390]
const VISION = 'Colour vision check'
const SYSTEM = 'Colour system'

/** A context at an exact width: touch metrics on a phone, a mouse above it. */
async function at(browser, width, { theme = 'light', path = '/create/palette' } = {}) {
  const ctx = await browser.newContext(width < 700
    ? { viewport: { width, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: IOS_UA }
    : { viewport: { width, height: 900 } })
  await ctx.addInitScript((t) => { try { localStorage.setItem('vs-t', t) } catch { /* private mode */ } }, theme)
  const page = await ctx.newPage()
  watch(page, `palette visitor at ${width}px`)
  await go(page, path)
  await expect(page.locator('.pal-col')).toHaveCount(5)
  return { ctx, page }
}

const mode = (id) => VISION_MODES.find((m) => m.id === id)
const rowOf = (list, id) => list.getByRole('menuitemradio', { name: new RegExp(`^${mode(id).name.split(' (')[0]}`) })
const strip = (page) => page.locator('.pal-strip')

/** Pick a mode with the mouse. */
async function chooseMode(page, id) {
  await rowOf(await openPaletteList(page, VISION), id).click()
  await expect(page.locator('.pal-menu')).toHaveCount(0)
}

/** Focus is on the Vision button, or on More tools when the list opens from there. */
const expectFocusOnBar = (page) => expect.poll(() => page.evaluate(() => document.activeElement?.getAttribute('aria-label') || ''), { message: 'focus is on the toolbar' })
  .toMatch(/^(Colour vision check|More tools)/)

/** The two colours a column shows while a mode is on, read from the screen: the colour itself, and how it looks. */
async function painted(page, i) {
  const col = page.locator('.pal-col').nth(i)
  const colour = (await col.getAttribute('aria-label')).match(/#[0-9A-F]{6}$/)[0]
  const box = await col.boundingBox()
  // Columns split top and bottom; rows split left and right.
  const rows = box.width > box.height
  const at = async (x, y) => pixel(decodePng(await page.screenshot({ clip: { x, y, width: 1, height: 1 } })).rows[0], 0)
  return {
    colour,
    own: await at(box.x + 3, rows ? box.y + box.height / 2 : box.y + box.height * 0.75),
    looks: await at(rows ? box.x + box.width - 3 : box.x + 3, rows ? box.y + box.height / 2 : box.y + box.height * 0.25),
  }
}
const near = (got, want, what) => { for (let k = 0; k < 3; k++) expect(Math.abs(got[k] - want[k]), `${what} channel ${k}: ${got} vs ${want}`).toBeLessThanOrEqual(3) }

for (const width of WIDTHS) {
  test.describe(`Vision check at ${width}px`, () => {
    // MUTATION: drop `detail: o.desc` from the vision rows in PaletteBuilder.jsx.
    test(`the list has a row for every mode, with its hint whole and three colours as they look (${width})`, async ({ browser }) => {
      const { ctx, page } = await at(browser, width)
      const list = await openPaletteList(page, VISION)
      await expect(list.getByRole('menuitemradio')).toHaveCount(VISION_MODES.length)
      const strips = new Set()
      for (const m of VISION_MODES) {
        const row = rowOf(list, m.id)
        await expect(row).toContainText(m.name)
        await expect(row.locator('small')).toHaveText(m.hint)
        expect(await row.locator('small').evaluate((el) => el.scrollWidth <= el.clientWidth), `${m.id} hint is not cut off`).toBe(true)
        const lead = await row.locator('.pal-vstrip i').evaluateAll((els) => els.map((el) => getComputedStyle(el).backgroundColor))
        expect(lead, `${m.id} shows three of the palette's colours`).toHaveLength(3)
        strips.add(lead.join())
      }
      expect(strips.size, 'the modes do not all look the same').toBeGreaterThan(3)
      await expect(rowOf(list, 'normal')).toHaveAttribute('aria-checked', 'true')
      await ctx.close()
    })

    // MUTATION: in palette-new.css take the gradient off `.pal-col.sim`.
    test(`choosing Green-blind with the keyboard splits every colour and shows the strip (${width})`, async ({ browser }) => {
      const { ctx, page } = await at(browser, width)
      const list = await openPaletteList(page, VISION)
      await expect(rowOf(list, 'normal')).toBeFocused()
      for (const m of VISION_MODES.slice(1, VISION_MODES.indexOf(mode('deuteranopia')) + 1)) {
        await page.keyboard.press('ArrowDown')
        await expect(rowOf(list, m.id)).toBeFocused()
      }
      await page.keyboard.press('Enter')
      await expect(strip(page)).toContainText(mode('deuteranopia').short)
      await expect(strip(page), 'it says where to look').toContainText(width >= 1024 ? 'top half' : 'right side')
      await expectFocusOnBar(page)
      await expect(page.locator('.pal-col.sim')).toHaveCount(5)
      // The mouse is still where it opened the list: a colour under it is tinted.
      await page.mouse.move(1, 1)
      const { colour, own, looks } = await painted(page, 0)
      near(own, hexRgb(colour), 'the colour itself')
      near(looks, hexRgb(simCvd(colour, 'deuteranopia')), 'how it looks')
      await ctx.close()
    })

    // MUTATION: in BoardMenu.jsx make Escape run the focused row.
    test(`Escape leaves the mode alone (${width})`, async ({ browser }) => {
      const { ctx, page } = await at(browser, width)
      const list = await openPaletteList(page, VISION)
      await page.keyboard.press('ArrowDown')
      await expect(rowOf(list, VISION_MODES[1].id)).toBeFocused()
      await page.keyboard.press('Escape')
      await expect(list).toHaveCount(0)
      await expect(strip(page)).toHaveCount(0)
      await expect(page.locator('.pal-col.sim')).toHaveCount(0)
      await expect(rowOf(await openPaletteList(page, VISION), 'normal')).toHaveAttribute('aria-checked', 'true')
      await ctx.close()
    })

    // MUTATION: make `focusVisionFallback` in PaletteBuilder.jsx do nothing (this test and the Undo one below both fail).
    // The strip is not a live region: the page's sr-only message is the one announcement.
    test(`Turn off removes the strip, returns to normal and keeps focus (${width})`, async ({ browser }) => {
      const { ctx, page } = await at(browser, width)
      await chooseMode(page, 'protanopia')
      await expect(strip(page)).toBeVisible()
      await page.getByRole('button', { name: 'Turn off the colour vision check' }).click()
      await expect(strip(page)).toHaveCount(0)
      await expect(page.locator('.pal-col.sim')).toHaveCount(0)
      await expectFocusOnBar(page)
      await expect(page.locator('p.sr-only[aria-live="polite"]')).toHaveText('Colour vision check off.')
      await ctx.close()
    })

    // MUTATION: drop the `requestAnimationFrame(...)` block from the cleanup in `VisionStrip` in PaletteBuilder.jsx
    // (focus then falls to the page body when Undo takes the strip away), or drop the `useEffect` after `changeVision`
    // (Redo then brings the mode back without saying so).
    test(`Undo that removes the strip keeps focus on the toolbar, and Redo says the mode is back (${width})`, async ({ browser }) => {
      const { ctx, page } = await at(browser, width)
      // Undo steps back to a board the page has written to its history, 900 ms after the board last changed.
      const logged = () => page.evaluate(() => { try { return JSON.parse(localStorage.getItem('vs-palette-history') || '[]').length } catch { return 0 } })
      await expect.poll(logged, { message: 'the opening board is in the palette history' }).toBeGreaterThan(0)
      await page.getByRole('button', { name: /^Randomise/ }).first().click()
      const undo = page.getByRole('button', { name: 'Undo', exact: true })
      await expect(undo).toBeEnabled()
      await chooseMode(page, 'protanopia')
      await expect(strip(page)).toBeVisible()
      await expect(strip(page)).not.toHaveAttribute('role', /./)
      await strip(page).getByRole('button', { name: 'Turn off the colour vision check' }).focus()
      // A script click, so focus stays on Turn off until the strip goes.
      await undo.evaluate((el) => el.click())
      await expect(strip(page)).toHaveCount(0)
      await expectFocusOnBar(page)
      // Undo brought back the board from before the mode, so Redo has the one it left.
      const redo = page.getByRole('button', { name: 'Redo', exact: true })
      await expect(redo).toBeEnabled()
      await redo.evaluate((el) => el.click())
      await expect(strip(page)).toBeVisible()
      await expect(page.locator('p.sr-only[aria-live="polite"]')).toContainText('Colour vision check on: red-blind (protanopia).')
      await ctx.close()
    })

    // MUTATION: in MenuLeads.jsx make SystemWheel ignore `system` (every wheel then draws the same points).
    test(`each Colour system row has its own wheel and hint, Auto is recommended, and Pro ones say so (${width})`, async ({ browser }) => {
      const { ctx, page } = await at(browser, width)
      const list = await openPaletteList(page, SYSTEM)
      const rows = list.getByRole('menuitemradio')
      const count = Object.keys(HARMONY_OFFSETS).length
      await expect(rows).toHaveCount(count)
      const drawn = new Set()
      const box = await list.boundingBox()
      for (const [k, row] of (await rows.all()).entries()) {
        await expect(row.locator('svg.pal-wheel')).toHaveCount(1)
        drawn.add((await row.locator('svg.pal-wheel circle').evaluateAll((els) => els.map((el) => `${el.getAttribute('cx')},${el.getAttribute('cy')}`))).join(' '))
        const hint = row.locator('small')
        await expect(hint).not.toBeEmpty()
        expect(await hint.evaluate((el) => el.scrollWidth <= el.clientWidth), `hint ${k} is whole`).toBe(true)
        // Auto and Monochromatic are free; the rest are Pro for a visitor.
        await expect(row.locator('.pal-mi-pro')).toHaveCount(k < 2 ? 0 : 1)
        await expect(row).toHaveAccessibleName(k < 2 ? /^(Auto|Monochromatic)/ : /Pro$/)
        const r = await row.boundingBox()
        expect(r.x + r.width).toBeLessThanOrEqual(box.x + box.width + 0.5)
        if (width < 700) expect(r.height).toBeGreaterThanOrEqual(44)
      }
      expect(drawn.size, 'no two systems draw the same wheel').toBe(count)
      await expect(list.getByText(/recommended/i)).toHaveCount(1)
      await expect(rows.first()).toContainText(/^Auto.*recommended/i)
      await expect(rows.first()).toHaveAttribute('aria-checked', 'true')
      await ctx.close()
    })
  })
}

// A list with no icons keeps its flex rows, even where a row carries a mark: the four-column grid is for the rich
// rows only. The Icon pack menu is the other MenuSelect with marks (Pro on locked packs).
// MUTATION: in global.css drop `.menu-select-option--rich` from the `:has(.menu-select-mark)` rule so it matches every row with a mark.
test('a plain list with marks keeps flex rows (Icon pack)', async ({ page }) => {
  watch(page, 'free visitor opening the Icon pack menu')
  await page.setViewportSize({ width: 1440, height: 900 })
  await go(page, '/create/icons')
  // The redesign (PR #1274) replaced the Icon pack MenuSelect with a Pack chip on the bubble toolbar: the list is now
  // `.ibub-list` with `.ibub-mark` marks. No plain MenuSelect with marks is left on a page, so the global.css
  // `:has(.menu-select-mark)` rule has no live subject here; this keeps the intent (a marked plain row stays a flex row).
  await page.getByRole('button', { name: 'Pack', exact: true }).click()
  const list = page.locator('.ibub-pop [role="listbox"]')
  await expect(list).toBeVisible()
  // PRESENCE first: a free visitor sees marks, so the rows below are the ones a grid rule could catch.
  const marked = list.locator('[role="option"]').filter({ has: page.locator('.ibub-mark') })
  expect(await marked.count(), 'rows with a mark').toBeGreaterThan(0)
  for (const row of await marked.all()) {
    const style = await row.evaluate((el) => { const s = getComputedStyle(el); return { display: s.display, tracks: s.gridTemplateColumns } })
    expect(style.display, 'a marked row in a plain list is still a flex row').toBe('flex')
  }
})

// MUTATION: in palette-new.css set `.pal-strip-text { white-space: nowrap; }` without room for it.
for (const width of [320, 360, 390, 768, 1440]) {
  test(`the strip is one height for every mode, whole, and inside the screen (${width})`, async ({ browser }) => {
    const { ctx, page } = await at(browser, width)
    const heights = {}
    for (const m of VISION_MODES.slice(1)) {
      await chooseMode(page, m.id)
      await expect(strip(page).locator('b')).toHaveText(m.short)
      const got = await strip(page).evaluate((el) => {
        const text = el.querySelector('.pal-strip-text')
        const off = el.querySelector('.pal-strip-off').getBoundingClientRect()
        const box = el.getBoundingClientRect()
        return { height: box.height, whole: text.scrollWidth <= text.clientWidth + 1 && text.getBoundingClientRect().bottom <= box.bottom + 0.5, off: [off.width, off.height], offInside: off.right <= box.right + 0.5, right: box.right }
      })
      expect(got.whole, `${m.id} words are cut off`).toBe(true)
      expect(got.offInside, `${m.id} Turn off sits inside the strip`).toBe(true)
      expect(got.right).toBeLessThanOrEqual(width + 0.5)
      if (width < 700) expect(Math.min(...got.off)).toBeGreaterThanOrEqual(44)
      heights[m.id] = got.height
    }
    expect(new Set(Object.values(heights)).size, JSON.stringify(heights)).toBe(1)
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true)
    await ctx.close()
  })
}

const RED_GREEN_BOARD = '/create/palette?c=E01010,10B020,3060D0,E0C030,707070'
const away = (a, b) => Math.hypot(...a.map((v, k) => v - b[k]))

// MUTATION: in colors.js swap the deuteranomaly row of MACHADO_2009 for the deuteranopia numbers (the mild mode then moves
// a colour exactly as far as green-blind does), or delete the row (the two sides then match).
for (const width of [1440, 390]) {
  test(`the mild mode moves a red and a green less than green-blind does (${width})`, async ({ browser }) => {
    const { ctx, page } = await at(browser, width, { path: RED_GREEN_BOARD })
    const measured = {}
    for (const id of ['deuteranomaly', 'deuteranopia']) {
      await chooseMode(page, id)
      await expect(page.locator('.pal-col.sim')).toHaveCount(5)
      measured[id] = [await painted(page, 0), await painted(page, 1)]
    }
    for (const [i, name] of [[0, 'red'], [1, 'green']]) {
      const { colour, looks: mild } = measured.deuteranomaly[i]
      const { looks: full } = measured.deuteranopia[i]
      const base = hexRgb(colour)
      expect(away(base, mild), `${name} ${colour}: mild ${mild} is not the original`).toBeGreaterThan(20)
      expect(away(base, mild), `${name} ${colour}: mild ${mild} moves it less than green-blind ${full}`).toBeLessThan(away(base, full) - 8)
      // And what is painted is the simulation the colour maths gives, within a few levels.
      const want = hexRgb(simCvd(colour, 'deuteranomaly'))
      for (let k = 0; k < 3; k++) expect(Math.abs(mild[k] - want[k]), `${name} channel ${k}: ${mild} vs ${want}`).toBeLessThanOrEqual(3)
    }
    await ctx.close()
  })
}

// MUTATION: in palette-new.css put `border-radius: 8px` on `.plb-seedchip-sw`.
for (const width of [1440, 390]) {
  test(`the seed chip swatch is a circle (${width})`, async ({ browser }) => {
    const { ctx, page } = await at(browser, width)
    const swatch = page.locator('.plb-seedchip-sw')
    await expect(swatch).toBeVisible()
    const got = await swatch.evaluate((el) => { const r = el.getBoundingClientRect(); return { w: r.width, h: r.height, radius: getComputedStyle(el).borderTopLeftRadius } })
    expect(got.w, 'swatch is square').toBe(got.h)
    expect(got.radius).toBe('50%')
    await ctx.close()
  })
}
