// Filled buttons are plain: a centred label with no arrow. On the /mobile sales page the button also draws
// the colour ring outside its edge on hover, and never together with the focus ring.
// Seen to fail: put an icon back inside any of these buttons, or push its label to one side.
import { test, expect } from './base.js'
import { go, signIn, watch } from './helpers.js'

const FONTS = {
  items: [
    { family: 'Inter', category: 'sans-serif', variants: [400, 700], subsets: ['latin'], popularity: 1 },
    { family: 'Merriweather', category: 'serif', variants: [400, 700], subsets: ['latin'], popularity: 2 },
  ],
}

async function isPlain(button) {
  await expect(button).toBeVisible()
  await expect(button.locator('svg'), 'the button has no icon').toHaveCount(0)
  const m = await button.evaluate((el) => {
    const text = document.createRange()
    text.selectNodeContents(el)
    const t = text.getBoundingClientRect(), b = el.getBoundingClientRect()
    return { left: t.left - b.left, right: b.right - t.right, h: b.height }
  })
  expect(Math.abs(m.left - m.right), `label centred: ${m.left} left, ${m.right} right`).toBeLessThanOrEqual(1.5)
  expect(m.left, 'room beside the label').toBeGreaterThanOrEqual(16)
}

for (const width of [390, 1440]) {
  test(`filled buttons are plain and centred at ${width}`, async ({ page }) => {
    watch(page, 'someone about to press the main button')
    await page.setViewportSize({ width, height: width === 390 ? 664 : 900 })

    await go(page, '/mobile')
    await isPlain(page.locator('.mk-intro .mk-pill'))

    await go(page, '/no-such-page')
    await isPlain(page.locator('.ed-pill').first())

    await page.route('**/api/fonts', (route) => route.fulfill({ json: FONTS }))
    await go(page, '/create/font-gallery')
    await page.locator('.fg-card-compare').nth(0).click()
    await page.locator('.fg-card-compare').nth(1).click()
    await isPlain(page.locator('.fg-compare-tray .fg-dock-ink'))
  })

  test(`the setup steps' buttons are plain, and saving does not move the label, at ${width}`, async ({ page }) => {
    watch(page, 'a new account naming its first kit')
    await page.setViewportSize({ width, height: width === 390 ? 664 : 900 })
    await signIn(page, { onboarded: false, plan: 'free' })
    await go(page, '/onboarding')
    const main = page.locator('[data-go]')
    await isPlain(main)
    await main.click()
    await isPlain(main)
    await main.click()
    await page.locator('#onb-name').fill('Harbour kit')
    await isPlain(main)
    // Stand the spinner in the button exactly where saving puts it.
    const moved = await main.evaluate((el) => {
      const box = () => {
        const r = document.createRange()
        r.selectNodeContents(el.lastChild)
        return [el.getBoundingClientRect().width, r.getBoundingClientRect().left].map(Math.round)
      }
      const before = box()
      const spin = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
      spin.setAttribute('class', 'ob-spin')
      el.prepend(spin)
      const after = box()
      spin.remove()
      return { before, after }
    })
    expect(moved.after, 'the label and the width hold still while saving').toEqual(moved.before)
  })
}

test('on /mobile the ring shows on hover and gives way to the focus ring', async ({ page }) => {
  watch(page, 'pointing at Open the toolkit')
  await page.setViewportSize({ width: 1440, height: 900 })
  await go(page, '/mobile')
  const pill = page.locator('.mk-intro .mk-pill')
  const ring = () => pill.evaluate((el) => {
    const s = getComputedStyle(el, '::before')
    return s.content === 'none' ? 'none' : Number(s.opacity)
  })
  expect(await ring()).toBe(0)
  await pill.hover()
  await expect.poll(ring).toBe(1)
  await page.mouse.move(5, 5)
  await page.keyboard.press('Tab')
  await pill.focus()
  await expect.poll(ring).toBe('none')
})
