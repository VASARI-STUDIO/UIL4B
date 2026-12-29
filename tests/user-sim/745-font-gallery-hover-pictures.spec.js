// The Font Gallery's hover pictures are real colours, so three things have to hold:
// the small line over them reads, the two buttons on them bring their own ground, and
// the rows at rest stay quiet.
//
// MUTATIONS (each should turn a test red):
//   buttons   give `.fg-card-compare` its tonal fill back in a closed row, or drop the
//             `.fg-card.is-open :is(.fg-card-copy, .fg-card-compare)` ground
//   contrast  drop `--fg-ink-2: var(--fg-ink)` from `.is-open.has-backdrop`
//   phone     drop the phone `max-width` from `.fg-card-meta`
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'

const FONTS = [
  { family: 'Inter', category: 'sans-serif', variants: [400, 700], subsets: ['latin'], popularity: 0 },
  { family: 'Roboto Mono', category: 'monospace', variants: [400, 700], subsets: ['latin'], popularity: 1 },
  { family: 'Dokdo', category: 'display', variants: [400], subsets: ['latin'], popularity: 2 },
  { family: 'Playfair Display', category: 'serif', variants: [400, 700], subsets: ['latin'], popularity: 3 },
]

async function open(page, width, height, theme) {
  await page.emulateMedia({ colorScheme: theme })
  await page.setViewportSize({ width, height })
  await page.route('**/api/fonts', (route) => route.fulfill({ json: { fonts: FONTS } }))
  await go(page, '/create/font-gallery')
  await page.evaluate((t) => document.documentElement.setAttribute('data-theme', t), theme)
  await expect(page.locator('.fg-card.is-open.has-backdrop').first()).toBeVisible()
}

const buttons = (card) => card.evaluate((el) => ['.fg-card-copy', '.fg-card-compare'].map((s) => {
  const b = el.querySelector(s), r = b.getBoundingClientRect()
  const [, , , a = '1'] = getComputedStyle(b).backgroundColor.match(/[\d.]+/g)
  return { alpha: Number(a), right: Math.round(r.right) }
}))

for (const theme of ['dark', 'light']) {
  test(`${theme}: a row at rest has no filled buttons, the open row does, and they share an edge`, async ({ page }) => {
    watch(page, 'someone reading down the Font Gallery')
    await open(page, 1440, 900, theme)
    const rest = page.locator('.fg-card:not(.is-open)').first()
    await expect.poll(async () => (await buttons(rest)).map((b) => b.alpha)).toEqual([0, 0])
    const [copy, pick] = await buttons(page.locator('.fg-card.is-open').first())
    expect(copy.alpha).toBeGreaterThan(0.7)
    expect(pick.alpha).toBeGreaterThan(0.7)
    expect(copy.right).toBe(pick.right)
  })
}

test('dark: the small line over a picture is written in the full ink', async ({ page }) => {
  watch(page, 'someone reading a font row over its picture')
  await open(page, 1440, 900, 'dark')
  const ink = () => page.locator('.fg-card.is-open').first().evaluate((el) => {
    const probe = el.appendChild(document.createElement('i'))
    probe.style.color = 'var(--fg-ink)'
    const full = getComputedStyle(probe).color
    probe.remove()
    return getComputedStyle(el.querySelector('.fg-card-meta')).color === full
  })
  await expect.poll(ink).toBe(true)
})

for (const width of [320, 360, 390]) {
  test(`at ${width} the small line and Copy CSS never touch, at normal and 200% text`, async ({ page }) => {
    watch(page, 'someone with large text on a phone')
    await open(page, width, 664, 'dark')
    const gaps = () => page.locator('.fg-card').evaluateAll((cards) => cards.map((c) => (
      c.querySelector('.fg-card-copy').getBoundingClientRect().left - c.querySelector('.fg-card-meta').getBoundingClientRect().right
    )))
    expect(Math.min(...await gaps())).toBeGreaterThanOrEqual(4)
    // Nothing is cut at the normal size.
    expect(await page.locator('.fg-card-meta').evaluateAll((els) => els.filter((e) => e.scrollWidth > e.clientWidth + 1).length)).toBe(0)
    await page.locator('.fg-card-meta, .fg-card-copy').evaluateAll((els) => {
      const sizes = els.map((el) => parseFloat(getComputedStyle(el).fontSize))
      els.forEach((el, i) => el.style.setProperty('font-size', `${sizes[i] * 2}px`, 'important'))
    })
    expect(Math.min(...await gaps())).toBeGreaterThanOrEqual(4)
  })
}
