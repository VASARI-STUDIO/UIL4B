// The contrast words in Tint's columns stay whole at every computer width, with the colour picker open or closed,
// and so does the colour code in its field.
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'

const steps = (page, n) => page.getByRole('radio', { name: n, exact: true }).or(page.getByRole('button', { name: n, exact: true })).first()

// Every word whose ink passes the edge of its own column.
const cut = (page) => page.evaluate(() => {
  const out = []
  for (const col of document.querySelectorAll('.tn-scale .tn-c')) {
    const box = col.getBoundingClientRect()
    for (const el of col.querySelectorAll('.tn-who, .tn-use strong, .tn-use em, .tn-lo span, .tn-lvw, .tn-hex')) {
      const range = document.createRange()
      range.selectNodeContents(el)
      const ink = range.getBoundingClientRect()
      if (ink.width && (ink.right > box.right || ink.left < box.left)) out.push(`${col.dataset.step} ${el.textContent}`)
    }
  }
  return out
})

// The lightness line crosses every column, so each column's graph has to start and end level with the others.
const graphs = (page) => page.evaluate(() => {
  const all = [...document.querySelectorAll('.tn-scale .tn-graph')].map((el) => el.getBoundingClientRect())
  return Math.max(...all.map((b) => b.bottom)) - Math.min(...all.map((b) => b.bottom))
})

// `standIn` is the local font that shows until the site's own arrives.
for (const [width, standIn] of [1024, 1099, 1100, 1140, 1180, 1220, 1279, 1308, 1366, 1440, 1524].flatMap((w) => [[w, false], [w, true]])) {
  test(`${width}: the contrast words are whole with the picker closed and open${standIn ? ', before the font arrives' : ''}`, async ({ page }) => {
    if (standIn) await page.route(/\.woff2/, (route) => route.abort())
    watch(page, 'designer checking contrast on a small laptop')
    await page.setViewportSize({ width, height: 820 })
    await go(page, '/create/tint')
    await expect(page.locator('.tn-yours')).toBeVisible()
    const check = async (state) => {
      for (const n of ['9', '11', '13']) {
        await steps(page, n).click()
        await expect(page.locator('.tn-scale .tn-c')).toHaveCount(Number(n))
        expect(await cut(page), `${n} steps, picker ${state}`).toEqual([])
        if (width >= 1100) expect(await graphs(page), `${n} steps, picker ${state}: the line joins`).toBeLessThanOrEqual(1)
      }
    }
    await check('closed')
    await page.getByRole('button', { name: 'Pick your colour' }).filter({ visible: true }).first().click()
    await expect(page.locator('.tn[data-picking]')).toBeVisible()
    await check('open')
  })
}

test.describe('the colour code in its field', () => {
  for (const hasTouch of [false, true]) {
    for (const width of [768, 1023, 1100, 1140, 1180, 1300, 1440]) {
      test(`${width}: is never cut, with two colours and with the picker open, ${hasTouch ? 'touch' : 'mouse'}`, async ({ browser }) => {
        const context = await browser.newContext({ hasTouch, isMobile: hasTouch })
        const page = await context.newPage()
        watch(page, 'designer comparing two colours')
        await page.setViewportSize({ width, height: 900 })
        await go(page, '/create/tint')
        await page.evaluate(() => sessionStorage.clear())
        await page.reload()
        const field = page.locator('.tn-yours .tn-entry input')
        await expect(field).toBeVisible()
        const cut = () => field.evaluate((el) => el.scrollWidth - el.clientWidth)
        for (const n of ['9', '13', '11']) {
          await steps(page, n).click()
          await expect(page.locator('.tn-scale .tn-c')).toHaveCount(Number(n))
          expect(await cut(), `one colour, ${n} steps, ${width}`).toBeLessThanOrEqual(0)
        }
        await page.getByRole('button', { name: 'Add a colour' }).click()
        await expect(page.locator('.tn[data-many]')).toBeVisible()
        expect(await cut(), `two colours, ${width}`).toBeLessThanOrEqual(0)
        if (width === 768) expect(await page.evaluate(() => {
          const ink = (el) => { const r = document.createRange(); r.selectNodeContents(el); return r.getBoundingClientRect() }
          return ink(document.querySelector('.tn-who')).left - ink(document.querySelector('.tn-lvw')).right
        }), 'room between Lightness and the contrast words').toBeGreaterThanOrEqual(3)
        await page.getByRole('button', { name: 'Pick your colour' }).filter({ visible: true }).first().click()
        await expect(page.locator('.tn[data-picking]')).toBeVisible()
        await expect.poll(cut, `the picker open, ${width}`).toBeLessThanOrEqual(0)
        await page.getByRole('radio', { name: '13', exact: true }).or(page.getByRole('button', { name: '13', exact: true })).first().click()
        await expect(page.locator('.tn-scale .tn-c')).toHaveCount(13)
        await expect.poll(cut, `the picker open and 13 steps, ${width}`).toBeLessThanOrEqual(0)
        await context.close()
      })
    }
  }
})

