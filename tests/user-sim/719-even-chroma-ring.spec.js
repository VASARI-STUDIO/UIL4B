// The chroma ring is the hover of every quiet outline button, whatever page it sits on; filled buttons, tabs and
// text links never wear it.
// Seen to fail: take `ui-ring` off any button below, or out of the ring rule in global.css.
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'

test.use({ viewport: { width: 1440, height: 900 } })

const ring = (loc) => loc.evaluate((el) => {
  const s = getComputedStyle(el, '::before')
  return { drawn: s.content !== 'none' && /conic-gradient/.test(s.backgroundImage), opacity: Number(s.opacity), clip: getComputedStyle(el).overflow }
})

const BUTTONS = [
  ['/create/gradient', 'Copy CSS', (p) => p.locator('.grd-copy')],
  ['/create/font-gallery', 'Show more families', (p) => p.locator('.fg-more-btn')],
  ['/create/font-gallery', 'Copy CSS on a card', (p) => p.locator('.fg-card-copy')],
  ['/discover/buttons', 'Open', (p) => p.locator('.blib-act--open')],
  ['/learn/help', 'Contact support', (p) => p.locator('.hlp-contact-link:visible')],
  ['/learn/help', 'Feedback', (p) => p.locator('.global-feedback-btn')],
]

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
