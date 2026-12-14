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
        const logoLeft = await page.locator('.pnav-logo').first().evaluate((el) => el.getBoundingClientRect().left)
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
          const rows = [...el.querySelectorAll('.mx-row')].map((r) => ({
            text: r.textContent.trim(),
            h: r.getBoundingClientRect().height,
            wrapped: (() => { const nm = r.querySelector('.mx-nm'); return nm.getBoundingClientRect().height > 21 || nm.scrollHeight > nm.clientHeight + 1 })(),
          }))
          const inner = el.querySelector('.mx-panel-in').getBoundingClientRect().height
          const cs = getComputedStyle(el)
          return { rows, inline: el.style.height, height: el.getBoundingClientRect().height, inner, border: parseFloat(cs.borderTopWidth) + parseFloat(cs.borderBottomWidth) }
        })
        expect(m.rows.length, 'the panel lists rows').toBeGreaterThan(3)
        expect(m.rows.filter((r) => r.h > 44.5 || r.wrapped).map((r) => `${r.text}: ${r.h}px, wrapped ${r.wrapped}`), 'rows that wrap').toEqual([])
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

    test('the label link navigates, the chevron is a separate 44px square', async ({ page }) => {
      watch(page, `split trigger at ${width}`)
      await ready(page, '/home')
      const b = await chevron(page, 'Tools').boundingBox()
      expect(Math.round(b.width), 'chevron width').toBe(44)
      expect(Math.round(b.height), 'chevron height').toBe(44)
      await page.locator('.pnav-dest-link--menu', { hasText: 'Tools' }).click()
      await expect(page).toHaveURL(/\/tools$/)
    })

    test('the location capsule is flush with the bar bottom on /tools and absent on /home', async ({ page }) => {
      watch(page, `capsule at ${width}`)
      const capsule = () => page.evaluate(() => {
        const label = document.querySelector('.pnav-dest.is-active .pnav-label')
        if (!label) return null
        const cs = getComputedStyle(label, '::after')
        if (cs.content === 'none' || cs.display === 'none') return null
        let holder = label
        while (holder && getComputedStyle(holder).position === 'static') holder = holder.parentElement
        const hr = holder.getBoundingClientRect()
        const border = parseFloat(getComputedStyle(holder).borderBottomWidth) || 0
        const bar = document.querySelector('.pnav').getBoundingClientRect()
        const bottom = hr.bottom - border - parseFloat(cs.bottom)
        return { position: cs.position, w: parseFloat(cs.width), h: parseFloat(cs.height), bottom, barBottom: bar.bottom }
      })
      await ready(page, '/tools')
      const here = await capsule()
      expect(here, 'a capsule on /tools').not.toBeNull()
      expect(here.position).toBe('absolute')
      expect([here.w, here.h], 'a 28 x 3 capsule').toEqual([28, 3])
      expect(Math.abs(here.bottom - here.barBottom), `capsule bottom ${here.bottom} vs bar bottom ${here.barBottom}`).toBeLessThanOrEqual(1)
      await ready(page, '/home')
      expect(await capsule(), 'no capsule on /home').toBeNull()
    })
  })
}
