// The Font Gallery's hover pictures are real colours, so these have to hold:
// the small line over them reads, the two buttons on them bring their own ground, a font
// with its own colours gets no picture, and the rows at rest stay quiet.
//
// MUTATIONS (each should turn a test red):
//   buttons   give `.fg-card-compare` its tonal fill back in a closed row, or drop the
//             `.fg-card.is-open :is(.fg-card-copy, .fg-card-compare)` ground
//   contrast  drop `--fg-ink: #fff` or `--fg-ink-2: #fff` from `.is-open.has-backdrop`
//   print     return 1.33 from dotSize in printPicture.js
//   fetching  call queueBackdrop without waiting for the row to be on the screen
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

for (const theme of ['dark', 'light']) {
  test(`${theme}: the type over a picture is white, and a row at rest keeps its own ink`, async ({ page }) => {
    watch(page, 'someone reading a font row over its picture')
    await open(page, 1440, 900, theme)
    const inks = (row) => row.evaluate((el) => ['.fg-card-name', '.fg-card-meta'].map((s) => getComputedStyle(el.querySelector(s)).color))
    await expect.poll(() => inks(page.locator('.fg-card.is-open').first())).toEqual(['rgb(255, 255, 255)', 'rgb(255, 255, 255)'])
    expect((await inks(page.locator('.fg-card:not(.is-open)').first()))[1]).not.toBe('rgb(255, 255, 255)')
  })
}

test('the picture is drawn to fill its row, one dot to a whole number of screen pixels', async ({ page }) => {
  watch(page, 'someone looking at a font row')
  await open(page, 1440, 900, 'dark')
  // The dots are drawn in slices, and the canvas takes its size when they are done.
  await expect(page.locator('.fg-card.is-open .fg-card-print canvas').first()).toHaveAttribute('style', /width/)
  const got = await page.locator('.fg-card.is-open').first().evaluate((el) => {
    const c = el.querySelector('.fg-card-print canvas'), r = c.getBoundingClientRect(), row = el.querySelector('.fg-card-print').getBoundingClientRect()
    const p = c.getContext('2d').getImageData(0, 0, c.width, c.height).data
    return {
      dot: (r.width / c.width) * devicePixelRatio, wide: r.width >= row.width, tall: r.height >= row.height, whole: el.getBoundingClientRect().height - row.height <= 1,
      colours: new Set(Array.from({ length: p.length / 4 }, (_, i) => `${p[i * 4]},${p[i * 4 + 1]},${p[i * 4 + 2]}`)).size,
    }
  })
  expect(Math.abs(got.dot - Math.round(got.dot))).toBeLessThan(0.001)
  expect([got.wide, got.tall, got.whole]).toEqual([true, true, true])
  // Four strengths of three inks: a print, not a photo, and not a blank.
  expect(got.colours).toBeGreaterThan(8)
  expect(got.colours).toBeLessThanOrEqual(64)
})

test('pictures are fetched for the rows on screen only, once each, and move nothing', async ({ page }) => {
  watch(page, 'someone scrolling a long font list')
  const many = Array.from({ length: 40 }, (_, i) => ({ family: `Sample ${i} Sans`, category: 'sans-serif', variants: [400], subsets: ['latin'], popularity: i }))
  const asked = []
  page.on('request', (r) => { if (/gallery-bg\/print-/.test(r.url())) asked.push(new URL(r.url()).pathname) })
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.route('**/api/fonts', (route) => route.fulfill({ json: { fonts: many } }))
  await go(page, '/create/font-gallery')
  await expect(page.locator('.fg-card.is-open.has-backdrop').first()).toBeVisible()
  await page.waitForTimeout(2500)
  expect(asked.length).toBeLessThanOrEqual(5)
  const tops = () => page.locator('.fg-card').evaluateAll((els) => els.slice(0, 4).map((e) => Math.round(e.getBoundingClientRect().top)))
  const before = await tops()
  await page.locator('.fg-card').nth(1).hover()
  await expect(page.locator('.fg-card').nth(1).locator('.fg-card-print canvas')).toBeVisible()
  await page.waitForTimeout(500)
  expect(await tops()).toEqual(before)
  await expect(page.locator('.fg-card-print')).toHaveCount(1)
  expect(new Set(asked).size).toBe(asked.length)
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

test('a row changes only when its picture is drawn, and fades in every time', async ({ page }) => {
  watch(page, 'someone moving back and forth between two rows')
  await open(page, 1440, 900, 'light')
  // The first row opens by itself. Its fade ends before the counting starts.
  await expect(page.locator('.fg-card.is-open .fg-card-print').first()).toHaveCSS('opacity', '1')
  await page.waitForTimeout(100)
  await page.evaluate(() => {
    window.__empty = 0
    window.__shown = 0
    window.__fades = 0
    document.addEventListener('transitionend', (e) => { if (e.target.matches('.is-open .fg-card-print') && e.elapsedTime > 0.3) window.__fades++ }, true)
    const look = () => {
      for (const el of document.querySelectorAll('.fg-card.is-open.has-backdrop')) {
        // The canvas takes its size when the dots are on it.
        if (el.querySelector('.fg-card-print canvas')?.style.width) window.__shown++
        else window.__empty++
      }
      requestAnimationFrame(look)
    }
    look()
  })
  for (const n of [1, 0, 1, 0]) {
    await page.locator('.fg-card').nth(n).hover()
    await expect(page.locator('.fg-card').nth(n)).toHaveClass(/is-open.*has-backdrop/)
    await page.waitForTimeout(500)
  }
  // Mutation: add has-backdrop as soon as the file is in, not when it is drawn.
  expect(await page.evaluate(() => [window.__empty, window.__shown > 0])).toEqual([0, true])
  // Mutation: take the transition off `.is-open.has-backdrop .fg-card-print`.
  expect(await page.evaluate(() => window.__fades)).toBe(4)
})
