// On a phone, a sheet either shows everything it holds or fades its bottom edge while more sits below.
// The Gradient controls sheet stands on the bottom of the screen and shows every starting stop at once.
//
// MUTATION: take `ref={scrollCue}` off .grd-sheet-body, or the scrollCue effect out of the Save or share panel, and the
// fade tests fail. Put the sheet back on top of the dock (`bottom: calc(var(--tl-dock-h) + ...)`) and the
// stops test fails.
import { test, expect } from './base.js'
import { go, watch, openGradientControls } from './helpers.js'
import { startLinear } from './gradient-controls.js'

const more = (loc) => loc.evaluate((el) => ({
  flag: el.dataset.more,
  below: el.scrollHeight - el.scrollTop - el.clientHeight,
  faded: getComputedStyle(el).maskImage !== 'none' || getComputedStyle(el, '::after').position === 'sticky',
}))

async function fadesOnlyWhileMore(loc) {
  const top = await more(loc)
  if (top.below > 4) expect(top, 'rows are cut off with nothing to say so').toMatchObject({ flag: 'true', faded: true })
  await loc.evaluate((el) => { el.scrollTop = el.scrollHeight })
  await expect.poll(async () => (await more(loc)).faded, 'the fade goes at the end of the list').toBe(false)
  return top
}

for (const [width, height] of [[390, 664], [390, 600], [320, 568]]) {
  test.describe(`phone sheets at ${width}x${height}`, () => {
    test.use({ viewport: { width, height }, hasTouch: true, isMobile: true })

    test('Gradient controls: the sheet meets the tab bar and fades while there is more', async ({ page }) => {
      watch(page, 'a designer editing a gradient on a phone')
      await startLinear(page)
      await go(page, '/create/gradient')
      await openGradientControls(page)
      const sheet = await page.locator('.grd-sheet').boundingBox()
      // The tab bar stays in view under the tool's sheets, as drawn.
      const tabs = await page.getByRole('navigation').filter({ has: page.getByRole('link', { name: 'Tools', exact: true }).or(page.getByRole('button', { name: 'Tools', exact: true })) }).last().boundingBox()
      expect(tabs.y + tabs.height, 'the tab bar is at the bottom of the screen').toBeGreaterThanOrEqual(height - 1)
      expect(Math.abs(sheet.y + sheet.height - tabs.y), 'the sheet stands on the tab bar').toBeLessThanOrEqual(1)
      const body = page.locator('.grd-sheet-body')
      if (width === 390) {
        const rows = await page.locator('.grd-sheet .grd-stop-select').evaluateAll((els) => els.map((el) => el.getBoundingClientRect().bottom))
        expect(rows.length).toBe(3)
        expect(Math.max(...rows), 'every stop is on screen').toBeLessThanOrEqual(height - 40)
      }
      const top = await fadesOnlyWhileMore(body)
      expect(top.below, 'this sheet holds more than fits').toBeGreaterThan(4)
    })

    for (const tool of ['gradient', 'palette']) {
      test(`${tool} Save or share: every row fits, or the edge fades`, async ({ page }) => {
        watch(page, `someone saving a ${tool} on a phone`)
        await go(page, `/create/${tool}`)
        await page.getByRole('button', { name: 'Save or share' }).first().tap()
        const menu = page.locator('.sav')
        await expect(menu).toBeVisible()
        const top = await fadesOnlyWhileMore(menu)
        if (height === 664) expect(top.below, 'the whole list fits on a usual phone screen').toBeLessThanOrEqual(4)
        const box = await menu.boundingBox()
        expect(box.y, 'the sheet stays below the site header').toBeGreaterThanOrEqual(56)
      })
    }
  })
}
