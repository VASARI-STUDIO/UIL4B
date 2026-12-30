// The colour picker behind the palette's first colour opens clear of the phone's docks, and a contrast figure is
// never rounded up to a limit it misses.
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'

for (const [width, height] of [[390, 664], [390, 600], [360, 740]]) {
  test(`the seed picker is all above the tab bar and can be used at ${width}x${height}`, async ({ browser }) => {
    const page = await (await browser.newContext({ viewport: { width, height }, isMobile: true, hasTouch: true })).newPage()
    watch(page, 'someone choosing a first colour on a phone')
    await go(page, '/create/palette')
    await page.locator('.plb-seedchip').first().tap()
    const panel = page.locator('.cpk-pop')
    await expect(panel).toBeVisible()
    await panel.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)))
    // Something is cut by the sheet's foot, so it reads as going on, and the fade reaches that foot.
    const foot = await panel.evaluate((el) => {
      const end = el.getBoundingClientRect().bottom
      const cut = [...el.querySelectorAll('button, input, .cpk-section-label')].some((n) => {
        const r = n.getBoundingClientRect()
        return r.height && r.top < end - 4 && r.bottom > end
      })
      return { more: el.scrollHeight > el.clientHeight + 2, cut, fade: getComputedStyle(el, '::after').bottom, pad: getComputedStyle(el).paddingBottom }
    })
    if (foot.more) expect(foot.cut, 'the sheet shows there is more below').toBe(true)
    if (foot.more) expect(foot.fade).toBe(`-${foot.pad}`)
    // Each control, once scrolled to, is the thing a finger lands on.
    const covered = await panel.evaluate(async (el) => {
      const out = []
      for (const control of el.querySelectorAll('button, input, [role="slider"]')) {
        if (!control.getClientRects().length) continue
        control.scrollIntoView({ block: 'center' })
        await new Promise((done) => requestAnimationFrame(done))
        const r = control.getBoundingClientRect()
        const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)
        if (!el.contains(hit)) out.push(control.getAttribute('aria-label') || control.className)
      }
      return out
    })
    expect(covered).toEqual([])
    // The colour being changed stays in sight above the sheet.
    const top = (await panel.boundingBox()).y
    const first = await page.locator('.pal-col .pal-hex').first().boundingBox()
    expect(first.y + first.height).toBeLessThanOrEqual(top)
    await page.context().close()
  })
}

test('Close stays on top of the hue handle when the sheet scrolls', async ({ browser }) => {
  const page = await (await browser.newContext({ viewport: { width: 360, height: 600 }, isMobile: true, hasTouch: true })).newPage()
  watch(page, 'someone closing the colour picker after scrolling it')
  await go(page, '/create/palette')
  await page.locator('.plb-seedchip').first().tap()
  const panel = page.locator('.cpk-pop')
  await expect(panel).toBeVisible()
  await panel.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)))
  // Put the handle's place in the strip under Close, then scroll the strip there.
  const hit = await panel.evaluate(async (el) => {
    const hue = el.querySelector('.cpk-hue'), close = el.querySelector('.cpk-close')
    const c = close.getBoundingClientRect(), x = c.left + c.width / 2, h = hue.getBoundingClientRect()
    const at = (x - h.left) / h.width
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(hue, String(Math.round(at * Number(hue.max))))
    hue.dispatchEvent(new Event('input', { bubbles: true }))
    el.scrollTop += h.top + h.height / 2 - (c.bottom - 8)
    await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))
    const now = hue.getBoundingClientRect(), y = now.top + now.height / 2
    const pinned = close.getBoundingClientRect()
    return { held: Math.abs(pinned.top - c.top) < 1, under: y > c.top && y < c.bottom, closes: close.contains(document.elementFromPoint(x, y)) }
  })
  expect(hit).toEqual({ held: true, under: true, closes: true })
  await page.context().close()
})

test('the picker keeps the field being typed in when a keyboard takes half the screen', async ({ browser }) => {
  const page = await (await browser.newContext({ viewport: { width: 390, height: 664 }, isMobile: true, hasTouch: true })).newPage()
  watch(page, 'someone typing a colour on an Android phone')
  await go(page, '/create/palette')
  await page.locator('.plb-seedchip').first().tap()
  const hex = page.locator('.cpk-pop .cpk-hex')
  await hex.tap()
  await hex.fill('#1a2b')
  await page.setViewportSize({ width: 390, height: 374 })
  await expect(hex).toBeFocused()
  await expect(hex).toHaveValue('#1a2b')
  await page.context().close()
})

const light = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

test('no contrast figure on the board is higher than the measured one', async ({ page }) => {
  watch(page, 'someone checking contrast')
  await page.setViewportSize({ width: 1440, height: 900 })
  await go(page, '/create/palette')
  let seen = 0
  for (let round = 0; round < 4; round += 1) {
    const rows = await page.locator('.pal-col').evaluateAll((cols) => cols.map((col) => ({
      hex: col.querySelector('.pal-hex').textContent.trim(), title: col.querySelector('.pal-ct').getAttribute('aria-label'), chip: col.querySelector('.pal-ct').lastElementChild.textContent,
    })))
    for (const { hex, title, chip } of rows) {
      const l = light(hex)
      const real = /light/i.test(title) ? 1.05 / (l + 0.05) : (l + 0.05) / 0.05
      expect(parseFloat(title), `${hex} ${title}`).toBeLessThanOrEqual(real + 0.001)
      expect(parseFloat(chip), `${hex} ${chip}`).toBeLessThanOrEqual(real + 0.001)
      seen += 1
    }
    await page.keyboard.press('Space')
    await page.waitForTimeout(500)
  }
  expect(seen).toBeGreaterThan(12)
})
