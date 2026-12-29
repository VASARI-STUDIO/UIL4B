// At phone width the System and Vision lists opened from the More menu replace
// it: a card and Cancel at the foot of the screen, over the tab bar.
//
// Each test names the code to break to see it fail (MUTATION lines).
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'

const IOS_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1'

/** A context at an exact width: touch metrics on a phone, a mouse above it. */
async function at(browser, width, { theme = 'light', height } = {}) {
  const ctx = await browser.newContext(width < 700
    ? { viewport: { width, height: height ?? 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: IOS_UA }
    : { viewport: { width, height: height ?? 900 } })
  await ctx.addInitScript((t) => { try { localStorage.setItem('vs-t', t) } catch { /* private mode */ } }, theme)
  const page = await ctx.newPage()
  watch(page, `palette visitor at ${width}px`)
  await go(page, '/create/palette')
  await expect(page.locator('.pal-col')).toHaveCount(5)
  return { ctx, page }
}

test.describe('System and Vision lists opened from the More menu (phone)', () => {
  for (const theme of ['light', 'dark']) {
    for (const [label, name] of [['System', 'Colour system'], ['Vision', 'Colour vision check']]) {
      // MUTATION: in palette-new.css give `.pal-menu--sheet` a bottom of 80px.
      test(`${label} list takes the place of the menu and sits at the foot of the screen at 390 (${theme})`, async ({ browser }) => {
        const { ctx, page } = await at(browser, 390, { theme })
        await page.locator('.pal-bar').getByRole('button', { name: 'More tools', exact: true }).click()
        const menu = page.getByRole('menu', { name: 'More tools' })
        await expect(menu).toBeVisible()
        await menu.getByRole('menuitem', { name: new RegExp(`^${label}`) }).click()
        const list = page.getByRole('menu', { name })
        await expect(list).toBeVisible()
        await expect(menu, 'the menu behind has gone').toHaveCount(0)
        // the list slides in; wait for it to stop moving
        const bottom = () => list.evaluate((el) => el.getBoundingClientRect().bottom)
        await expect.poll(async () => { const first = await bottom(); await page.waitForTimeout(120); return first === await bottom() }, { message: 'the list has settled' }).toBe(true)

        const r = await list.evaluate((el) => {
          const b = el.getBoundingClientRect()
          const vh = window.innerHeight
          const probe = (y) => { const hit = document.elementFromPoint(b.left + b.width / 2, y); return !!hit && (hit === el || el.contains(hit)) }
          return { bottom: b.bottom, vh, probeBottom: probe(b.bottom - 4) }
        })
        expect(r.vh - r.bottom, 'the card floats just clear of the screen edge').toBeGreaterThanOrEqual(0)
        expect(r.vh - r.bottom).toBeLessThanOrEqual(16)
        expect(r.probeBottom, 'Cancel can be pressed: nothing covers the foot of the list').toBe(true)
        await ctx.close()
      })
    }
  }
})
