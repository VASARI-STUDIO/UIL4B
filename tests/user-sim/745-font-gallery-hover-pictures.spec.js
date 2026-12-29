// The Font Gallery's hover pictures are real colours, so these have to hold:
// the small line over them reads, the two buttons on them bring their own ground, a font
// with its own colours gets no picture, and the rows at rest stay quiet.
//
// MUTATIONS (each should turn a test red):
//   buttons   give `.fg-card-compare` its tonal fill back in a closed row, or drop the
//             `.fg-card.is-open :is(.fg-card-copy, .fg-card-compare)` ground
//   contrast  drop `--fg-ink-2: var(--fg-ink)` from `.is-open.has-backdrop`
//   colour    empty COLOUR_FAMILIES in src/utils/galleryBackdrop.js
//   phone     drop the `.fg-results--large` rules
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'

const FONTS = [
  { family: 'Inter', category: 'sans-serif', variants: [400, 700], subsets: ['latin'], popularity: 0 },
  { family: 'Roboto Mono', category: 'monospace', variants: [400, 700], subsets: ['latin'], popularity: 1 },
  { family: 'Dokdo', category: 'display', variants: [400], subsets: ['latin'], popularity: 2 },
  { family: 'Blaka Ink', category: 'display', variants: [400], subsets: ['latin'], popularity: 3 },
  { family: 'Playfair Display', category: 'serif', variants: [400, 700], subsets: ['latin'], popularity: 4 },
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

for (const theme of ['dark', 'light']) {
  test(`${theme}: a colour font opens on the plain ground, not a picture`, async ({ page }) => {
    watch(page, 'someone opening a font that brings its own colours')
    await open(page, 1440, 900, theme)
    const row = page.locator('.fg-card', { has: page.locator('[title="Blaka Ink"]') })
    await row.hover()
    await expect(row).toHaveClass(/is-open/)
    await page.waitForTimeout(500)
    await expect(row).not.toHaveClass(/has-backdrop/)
    // Picking it for compare must not put grey under the letters.
    const ground = () => row.evaluate((el) => getComputedStyle(el).backgroundColor)
    const plain = theme === 'dark' ? 'rgb(12, 12, 14)' : 'rgb(255, 255, 255)'
    await expect.poll(ground).toBe(plain)
    await row.locator('.fg-card-compare').click()
    await expect(row).toHaveClass(/fg-card--comparing/)
    await page.waitForTimeout(400)
    expect(await ground()).toBe(plain)
  })
}

test('Tab goes down the row: the pick button, then Copy CSS under it', async ({ page }) => {
  watch(page, 'someone using the keyboard on a font row')
  await open(page, 1440, 900, 'dark')
  await page.locator('.fg-card-open').first().focus()
  await page.keyboard.press('Tab')
  await expect(page.locator('.fg-card-compare').first()).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(page.locator('.fg-card-copy').first()).toBeFocused()
})

for (const width of [320, 360, 390]) {
  test(`at ${width} the small line is whole and clear of its neighbours, at normal and 200% text`, async ({ page }) => {
    watch(page, 'someone with large text on a phone')
    await open(page, width, 664, 'dark')
    const faults = () => page.locator('.fg-card').evaluateAll((cards) => cards.flatMap((c) => {
      const el = c.querySelector('.fg-card-meta'), meta = el.getBoundingClientRect(), out = []
      const hits = (s) => {
        const r = c.querySelector(s).getBoundingClientRect()
        return Math.min(r.right, meta.right) - Math.max(r.left, meta.left) > 0 && Math.min(r.bottom, meta.bottom) - Math.max(r.top, meta.top) > 0
      }
      if (el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1) out.push(`${el.textContent} is cut`)
      for (const s of ['.fg-card-copy', '.fg-card-compare']) if (hits(s)) out.push(`${el.textContent} is under ${s}`)
      if (meta.bottom > c.getBoundingClientRect().bottom) out.push(`${el.textContent} runs out of the row`)
      return out
    }))
    expect(await faults()).toEqual([])
    await page.evaluate(() => {
      const all = [...document.querySelectorAll('body *')].filter((el) => el.style).map((el) => [el, parseFloat(getComputedStyle(el).fontSize)])
      for (const [el, size] of all) el.style.setProperty('font-size', `${size * 2}px`, 'important')
    })
    await expect.poll(faults).toEqual([])
  })
}
