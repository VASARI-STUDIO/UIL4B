// THE REBUILT HEADER BAR AND ITS THREE MENUS: THE MEASURED CONTRACT.
//
// Guards, at 1440 and 1100:
//   - the panel's left edge is the logo's left edge (within 1px);
//   - no menu row wraps: every row is at most 44px tall and its name sits on one line;
//   - the panel has no fixed height (the old stage panel was a fixed 594px) and hugs its content;
//   - the current-section capsule sits flush with the bar's bottom edge on /tools, and there is none on /home;
//   - the chevron toggles aria-expanded, and Escape closes the panel and returns focus to the chevron.
//
// The capsule is a ::before/::after pseudo-element, so it has no rect of its own. Its bottom is worked out from
// its computed `bottom` offset against its containing block (the nearest positioned ancestor of the label).
//
// SEEN TO FAIL against the old build (origin/main, the stage panel) and by these mutations, each then put back:
//   - set `.pnav-menu.mx-panel` `left` back to a centred value: "panel left edge" fails at 1440.
//   - add `height:594px` to `.pnav-menu.mx-panel`: "no fixed height" fails.
//   - change `.mx-row` `white-space:nowrap` to `normal` and narrow a column: "no row wraps" fails.
//   - change the capsule's `bottom:-22px` to `-16px`: "capsule bottom" fails.
//   - drop the `aria-expanded` prop on the chevron, or the focus return in the Escape handler: the key test fails.
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'

const WIDTHS = [1440, 1100]
const chevron = (page, label) => page.getByRole('button', { name: `${label} menu`, exact: true })
const panel = (page) => page.locator('#pnav-mega')

async function ready(page, route) {
  await go(page, route)
  await page.waitForFunction(() => {
    const el = document.querySelector('.pnav-dest-arrow')
    return !!el && Object.keys(el).some((key) => key.startsWith('__reactProps$'))
  })
}

const settle = (page) => panel(page).evaluate((el) => Promise.all(el.getAnimations({ subtree: true }).map((a) => a.finished.catch(() => {}))))

for (const width of WIDTHS) {
  test.describe(`header menus at ${width}`, () => {
    test.use({ viewport: { width, height: 900 } })

    for (const label of ['Tools', 'Discover', 'Learn']) {
      test(`${label}: the panel's left edge is the logo's left edge`, async ({ page }) => {
        watch(page, `${label} panel edge at ${width}`)
        await ready(page, '/create/palette')
        await chevron(page, label).click()
        await expect(panel(page)).toBeVisible()
        await settle(page)
        const logoLeft = await page.locator('.pnav-logo svg:visible').first().evaluate((el) => el.getBoundingClientRect().left)
        const panelLeft = await panel(page).evaluate((el) => el.getBoundingClientRect().left)
        expect(Math.abs(panelLeft - logoLeft), `panel ${panelLeft} vs logo ${logoLeft}`).toBeLessThanOrEqual(1)
      })

      test(`${label}: no row wraps, and the panel hugs its content with no fixed height`, async ({ page }) => {
        watch(page, `${label} rows at ${width}`)
        await ready(page, '/create/palette')
        await chevron(page, label).click()
        await expect(panel(page)).toBeVisible()
        await settle(page)
        const m = await panel(page).evaluate((el) => {
          const rows = [...el.querySelectorAll('.mx-row, .mx-tool')].map((r) => ({
            text: r.textContent.trim(),
            h: r.getBoundingClientRect().height,
            tool: r.classList.contains('mx-tool'),
            // A tool's name may take two lines below 1280; a row's name never does.
            wrapped: (() => { const nm = r.querySelector('.mx-nm'); const max = r.classList.contains('mx-tool') && window.innerWidth < 1280 ? 41 : 21; return nm.getBoundingClientRect().height > max || nm.scrollHeight > nm.clientHeight + 1 })(),
          }))
          const inner = el.querySelector('.mx-panel-in').getBoundingClientRect().height
          const cs = getComputedStyle(el)
          return { rows, inline: el.style.height, height: el.getBoundingClientRect().height, inner, border: parseFloat(cs.borderTopWidth) + parseFloat(cs.borderBottomWidth) }
        })
        expect(m.rows.length, 'the panel lists rows').toBeGreaterThan(3)
        expect(m.rows.filter((r) => (!r.tool && r.h > 44.5) || r.wrapped).map((r) => `${r.text}: ${r.h}px, wrapped ${r.wrapped}`), 'rows that wrap').toEqual([])
        expect(m.inline, 'no inline height').toBe('')
        expect(Math.round(m.height), 'not the old fixed 594px stage height').not.toBe(594)
        expect(Math.abs(m.height - (m.inner + m.border)), `panel ${m.height}px vs content ${m.inner}px: it should hug its content`).toBeLessThanOrEqual(2)
      })
    }

    test('the chevron toggles aria-expanded with its panel, and Escape returns focus to it', async ({ page }) => {
      watch(page, `chevron keyboard at ${width}`)
      await ready(page, '/create/palette')
      const tools = chevron(page, 'Tools')
      await expect(tools).toHaveAttribute('aria-expanded', 'false')
      await expect(tools).not.toHaveAttribute('aria-controls', /./)
      await tools.focus()
      await page.keyboard.press('Enter')
      await expect(tools).toHaveAttribute('aria-expanded', 'true')
      await expect(tools).toHaveAttribute('aria-controls', 'pnav-mega')
      await expect(panel(page)).toBeVisible()
      await page.keyboard.press('Escape')
      await expect(panel(page)).toBeHidden()
      await expect(tools).toHaveAttribute('aria-expanded', 'false')
      await expect(tools).toBeFocused()
      // A second press of the same chevron toggles it closed.
      await tools.click()
      await expect(tools).toHaveAttribute('aria-expanded', 'true')
      await tools.click()
      await expect(tools).toHaveAttribute('aria-expanded', 'false')
    })

    test('the label link navigates, the chevron is a separate control, 32px for a mouse and 44px for a finger', async ({ page, browser }) => {
      watch(page, `split trigger at ${width}`)
      await ready(page, '/home')
      const b = await chevron(page, 'Tools').boundingBox()
      expect(Math.round(b.width), 'chevron width').toBe(32)
      expect(Math.round(b.height), 'chevron height').toBe(44)
      await page.locator('.pnav-dest-link--menu', { hasText: 'Tools' }).click()
      await expect(page).toHaveURL(/\/tools$/)
      const context = await browser.newContext({ viewport: { width, height: 900 }, hasTouch: true, isMobile: true })
      const touch = await context.newPage()
      await ready(touch, '/home')
      const t = await chevron(touch, 'Tools').boundingBox()
      expect([Math.round(t.width), Math.round(t.height)], 'chevron for a finger').toEqual([44, 44])
      await context.close()
    })

    test('the current page sits on a soft shape on /tools, and /home has none', async ({ page }) => {
      watch(page, `current tab at ${width}`)
      const tab = () => page.evaluate(() => {
        const item = document.querySelector('.pnav-dest.is-active')
        if (!item) return null
        const cs = getComputedStyle(item, '::after')
        const box = item.getBoundingClientRect()
        return {
          word: item.querySelector('.pnav-label').textContent.trim(),
          drawn: cs.content !== 'none' && cs.display !== 'none',
          colour: cs.backgroundColor,
          page: getComputedStyle(document.body).backgroundColor,
          bar: getComputedStyle(document.querySelector('.pnav')).backgroundColor,
          height: box.height - parseFloat(cs.top) - parseFloat(cs.bottom),
          bottom: box.bottom - parseFloat(cs.bottom),
          barBottom: document.querySelector('.pnav').getBoundingClientRect().bottom,
        }
      })
      await ready(page, '/tools')
      const here = await tab()
      expect(here, 'a shape on /tools').not.toBeNull()
      expect(here.word).toBe('Tools')
      expect(here.drawn).toBe(true)
      expect(here.bar, 'the bar takes the page colour').toBe(here.page)
      expect(here.colour, 'and the shape stands out from it').not.toBe(here.bar)
      expect(Math.round(here.height), 'the shape is 44 tall').toBe(44)
      expect(here.bottom, `shape bottom ${here.bottom} sits inside the bar, ${here.barBottom}`).toBeLessThan(here.barBottom)
      await ready(page, '/home')
      expect(await tab(), 'no shape on /home').toBeNull()
    })
  })
}
