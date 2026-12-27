// The chroma ring is the hover of every quiet outline button, whatever page it sits on; filled buttons, tabs and
// text links never wear it.
// Seen to fail: take `ui-ring` off any button below, or out of the ring rule in global.css.
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'
import { isHeldRoute } from '../../src/data/legacyRoutes.js'

test.use({ viewport: { width: 1440, height: 900 } })

const ring = (loc) => loc.evaluate((el) => {
  const s = getComputedStyle(el, '::before')
  return { drawn: s.content !== 'none' && /conic-gradient/.test(s.backgroundImage), opacity: Number(s.opacity), clip: getComputedStyle(el).overflow }
})

const BUTTONS = [
  ['/create/gradient', 'Preview', (p) => p.locator('.grd-bar-preview')],
  ['/create/font-gallery', 'Show more families', (p) => p.locator('.fg-more-btn')],
  ['/create/font-gallery', 'Copy CSS on a card', (p) => p.locator('.fg-card-copy')],
  ['/discover/buttons', 'Open', (p) => p.locator('.blib-act--open')],
  ['/learn/help', 'Contact support', (p) => p.locator('.hlp-contact-link:visible')],
  ['/learn/help', 'Feedback', (p) => p.locator('.global-feedback-btn')],
].filter(([route]) => !isHeldRoute(route))

for (const [route, name, find] of BUTTONS) {
  test(`${route}: ${name} wears the ring on hover`, async ({ page }) => {
    watch(page, 'moving the mouse over a quiet button')
    await go(page, route)
    const btn = find(page).first()
    await btn.scrollIntoViewIfNeeded()
    expect((await ring(btn)).opacity, 'no ring at rest').toBe(0)
    await btn.hover()
    await expect.poll(async () => (await ring(btn)).opacity).toBeCloseTo(0.92, 2)
    const on = await ring(btn)
    expect(on.drawn).toBe(true)
    expect(on.clip, 'a clipped button would cut the ring off').toBe('visible')
  })
}

test('a chosen format, a tab and the filled button have no ring', async ({ page }) => {
  watch(page, 'moving the mouse over the gradient tool')
  await go(page, '/create/gradient')
  for (const sel of ['.grd-fmt-btn', '.tl-btn--accent']) {
    const el = page.locator(`${sel}:visible`).first()
    await el.hover()
    await page.waitForTimeout(400)
    const r = await ring(el)
    expect(!r.drawn || r.opacity === 0, sel).toBe(true)
  }
})

test('on a phone Contact support is a plain text link, so it has no ring', async ({ page }) => {
  watch(page, 'a visitor looking for help on a phone')
  await page.setViewportSize({ width: 390, height: 664 })
  await go(page, '/learn/help')
  const link = page.locator('.hlp-contact-link:visible').first()
  await link.scrollIntoViewIfNeeded()
  await link.hover()
  expect((await ring(link)).drawn, 'under the pointer').toBe(false)
  await link.focus()
  expect((await ring(link)).drawn, 'with keyboard focus').toBe(false)
})

// Seen to fail: draw the ring with `padding` and a content-box mask again in global.css, or take out --chroma-snap.
for (const scale of [1, 2]) {
  test.describe(`at ${scale}x`, () => {
    test.use({ deviceScaleFactor: scale })
    test('the four sides are equally thick wherever the button lands', async ({ page }) => {
      watch(page, 'moving the mouse over a quiet button')
      await go(page, '/learn/help')
      const btn = page.locator('.hlp-contact-link:visible').first()
      await btn.scrollIntoViewIfNeeded()
      const sides = []
      for (const part of [0, 0.3, 0.5, 0.7]) {
        // Black on white with straight sides and a white surround, so a side's thickness is a count of dark pixels.
        await btn.evaluate((el, by) => {
          el.style.cssText = `position:fixed;left:${200 + by}px;top:${200 + by}px;width:${160 + by}px;height:44px;z-index:9999;border-color:#fff;border-radius:0;background:#fff;color:transparent;outline:0;box-shadow:0 0 0 30px #fff`
          document.body.append(el)
          const css = document.createElement('style')
          css.textContent = '.hlp-contact-link.hlp-contact-link::before{background-image:linear-gradient(#000,#000)!important;transition:none!important}'
          el.append(css)
        }, part)
        await btn.hover()
        const shot = (await page.screenshot({ clip: { x: 190, y: 190, width: 190, height: 70 } })).toString('base64')
        sides.push(await page.evaluate(async ({ data, scale }) => {
          const image = new Image()
          image.src = `data:image/png;base64,${data}`
          await image.decode()
          const g = Object.assign(document.createElement('canvas'), { width: image.width, height: image.height }).getContext('2d')
          g.drawImage(image, 0, 0)
          const count = (dx, dy) => {
            let n = 0
            for (let i = 0; i < 95 * scale; i++) {
              const x = 95 * scale + dx * i, y = 32 * scale + dy * i
              if (x < image.width && y >= 0 && y < image.height && g.getImageData(x, y, 1, 1).data[0] < 128) n++
            }
            return n
          }
          return [count(0, -1), count(1, 0), count(0, 1), count(-1, 0)].join('/')
        }, { data: shot, scale }))
      }
      expect(new Set(sides.map((s) => new Set(s.split('/')).size)), `top/right/bottom/left: ${sides.join(', ')}`).toEqual(new Set([1]))
      expect(Number(sides[0].split('/')[0]), 'thicker than the 1px it rests at on an ordinary screen').toBeGreaterThanOrEqual(2)
    })
  })
}
