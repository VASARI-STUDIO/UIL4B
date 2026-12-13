// ICON LIBRARY: THE BAND AT THE END OF THE GALLERY, SIGNED OUT AND FREE, AT 320 AND 1440.
//
// Signed out, the band ("Log in to access N icons") closes the 60-icon sample; a Free account meets
// "Brand marks, flags and emoji files are on Pro." at the true end of a result list (here one pack, so the list ends).
//   1. The band is on screen with its heading, body, one filled pill of at least 44px and (signed out) a text link.
//      Nothing overflows sideways at 320, and every line of text is at least 12px.
//   2. Every text line, and the pill's label on the pill, reads at 4.5:1 or better against what is behind it
//      (computed from the live colours, so a token change that costs contrast fails here).
//   3. Signed out, the blurred rows above it are two whole rows of the live grid's columns, hold no name and
//      take no focus.
//   4. At 1440, with the toolbar stuck under the nav, no glyph (grid cell or blurred row) is drawn in the strip
//      between the nav and the toolbar's lower edge: what is hit-tested there is the nav or the toolbar.
//
// HOW TO SEE EACH FAIL (src/ unless named):
//   set .geg .geg-p colour to var(--t3) in components/library/GalleryEndGate.css      -> item 2 (body) can fail in light
//   set .geg-detail font-size to 11px in GalleryEndGate.css                            -> item 1 (12px floor)
//   give .ig-end-cell a z-index of 60 in styles/deferred/library.css                   -> item 4 (a glyph over the toolbar)
//   remove the `background:var(--bg-0)` from `.iel-page .ig-band` in icon-emoji-library.css -> item 4
//   make pickTeaseIcons return 5 cells whatever the count                              -> item 3
//
// Artwork is served from the Iconify fixture (tests/user-sim/iconify-stub.js).
import { test, expect } from './base.js'
import { go, signIn, watch } from './helpers.js'
import { isLiveIconify } from './iconify-stub.js'

const LIVE = 'UIL4B_LIVE_ICONIFY is set: the live catalogue is not the fixture, so nothing here is measurable'
test.beforeEach(() => { test.skip(isLiveIconify(), LIVE) })

// One pack that a signed-out visitor may open, so both audiences meet a band at the end of a short list.
const ROUTE = '/create/icons?category=editable&style=lucide'
const WIDTHS = [320, 1440]
const AUDIENCES = [
  { name: 'signed out', plan: null, kind: 'anon' },
  { name: 'Free', plan: 'free', kind: 'free' },
]

async function reachBand(page, { width, plan, kind }) {
  await page.setViewportSize({ width, height: width < 600 ? 700 : 900 })
  if (plan) await signIn(page, { plan })
  await go(page, ROUTE)
  await expect(page.locator('.ig .ic:not(.ig-skel)').first()).toBeVisible({ timeout: 20000 })
  const band = page.locator(`.geg[data-end="${kind}"]`)
  await expect(async () => {
    // Follow the gallery's own end (its load-more sentinel, then the band), not the document's: the
    // "About this tool" article and the footer sit under the gallery now, and at 320 they are tall enough
    // to put the sentinel out of reach of a jump to the very bottom.
    await page.evaluate(() => {
      const end = document.querySelector('.ig-sentinel') || document.querySelector('.geg')
      if (end) end.scrollIntoView({ block: 'center' })
      else window.scrollTo(0, document.documentElement.scrollHeight)
    })
    await expect(band).toBeVisible({ timeout: 1500 })
  }).toPass({ timeout: 30000 })
  await band.scrollIntoViewIfNeeded()
  return band
}

for (const width of WIDTHS) {
  for (const who of AUDIENCES) {
    test.describe(`${width}: ${who.name}`, () => {
      test('the band is whole: heading, body, a pill of at least 44px, nothing sideways, no text under 12px', async ({ page }) => {
        watch(page, `a ${who.name} visitor at the end of the icon gallery at ${width}px`)
        const band = await reachBand(page, { width, ...who })
        await expect(band.locator('.geg-h')).not.toBeEmpty()
        await expect(band.locator('.geg-p')).not.toBeEmpty()
        const pill = band.locator('.geg-pill')
        await expect(pill).toBeVisible()
        expect((await pill.boundingBox()).height, 'the pill is a real target').toBeGreaterThanOrEqual(44)
        if (who.kind === 'anon') await expect(band.locator('.geg-link')).toBeVisible()
        const sizes = await band.locator('.geg-h, .geg-p, .geg-detail, .geg-pill, .geg-link').evaluateAll(
          (els) => els.map((el) => parseFloat(getComputedStyle(el).fontSize)),
        )
        for (const px of sizes) expect(px, 'font size in px').toBeGreaterThanOrEqual(12)
        const wide = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
        expect(wide, 'no sideways scroll').toBeLessThanOrEqual(0)
      })

      test('every line of text reads at 4.5:1 or better', async ({ page }) => {
        watch(page, `a ${who.name} visitor reading the end band at ${width}px`)
        const band = await reachBand(page, { width, ...who })
        const ratios = await band.evaluate((root) => {
          const toRgba = (css) => {
            const m = css.match(/rgba?\(([^)]+)\)/) || css.match(/color\(srgb ([^)]+)\)/)
            if (!m) return null
            const parts = m[1].split(/[\s,/]+/).filter(Boolean).map(Number)
            const scale = css.startsWith('color(') ? 255 : 1
            return { r: parts[0] * scale, g: parts[1] * scale, b: parts[2] * scale, a: parts[3] ?? 1 }
          }
          const over = (top, under) => ({
            r: top.r * top.a + under.r * (1 - top.a),
            g: top.g * top.a + under.g * (1 - top.a),
            b: top.b * top.a + under.b * (1 - top.a),
            a: 1,
          })
          const lum = ({ r, g, b }) => {
            const f = (c) => { const v = c / 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 }
            return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b)
          }
          const ratio = (a, b) => { const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x); return (hi + 0.05) / (lo + 0.05) }
          // What is behind an element: the first opaque background up its ancestors, layered over the ones above it.
          const ground = (el) => {
            const stack = []
            for (let n = el; n; n = n.parentElement) {
              const c = toRgba(getComputedStyle(n).backgroundColor)
              if (c && c.a > 0) { stack.push(c); if (c.a >= 1) break }
            }
            let base = { r: 255, g: 255, b: 255, a: 1 }
            for (const c of stack.reverse()) base = over(c, base)
            return base
          }
          const out = {}
          for (const sel of ['.geg-h', '.geg-p', '.geg-detail', '.geg-link']) {
            const el = root.querySelector(sel)
            if (!el) continue
            const text = toRgba(getComputedStyle(el).color)
            const back = ground(el)
            out[sel] = ratio(over(text, back), back)
          }
          const pill = root.querySelector('.geg-pill')
          const pillBack = ground(pill)
          out['.geg-pill'] = ratio(over(toRgba(getComputedStyle(pill).color), pillBack), pillBack)
          return out
        })
        expect(Object.keys(ratios).length, 'the lines were found').toBeGreaterThanOrEqual(3)
        for (const [sel, value] of Object.entries(ratios)) expect(value, `${sel} contrast`).toBeGreaterThanOrEqual(4.5)
      })
    })
  }

  test(`${width}: signed out, the blurred rows above the band are two whole rows, nameless and unfocusable`, async ({ page }) => {
    watch(page, `a signed-out visitor looking at the blurred rows at ${width}px`)
    const band = await reachBand(page, { width, plan: null, kind: 'anon' })
    const tease = band.locator('.ig-end-tease')
    const cols = await page.locator('.ig').first().evaluate((el) => getComputedStyle(el).gridTemplateColumns.split(' ').filter(Boolean).length)
    await expect(tease.locator('> *')).toHaveCount(cols * 2)
    await expect(tease).toHaveAttribute('aria-hidden', 'true')
    await expect(tease.locator('[tabindex], a, button, title, .ic-name')).toHaveCount(0)
  })
}

test('1440: with the toolbar stuck, no glyph is drawn in the strip between the nav and the toolbar', async ({ page }) => {
  watch(page, 'a signed-out visitor scrolling the icon gallery to its end')
  const band = await reachBand(page, { width: 1440, plan: null, kind: 'anon' })
  await expect(page.locator('.ig-band')).toHaveAttribute('data-stuck', 'true', { timeout: 10000 })
  await band.scrollIntoViewIfNeeded()
  const stray = await page.evaluate(() => {
    const nav = document.querySelector('.pnav').getBoundingClientRect()
    const stuck = document.querySelector('.ig-band').getBoundingClientRect()
    const hits = []
    for (let y = Math.floor(nav.top); y <= Math.ceil(stuck.bottom); y += 2) {
      for (let x = 8; x < window.innerWidth; x += Math.floor(window.innerWidth / 24)) {
        const el = document.elementFromPoint(x, y)
        if (!el) continue
        if (el.closest('.pnav, .ig-band')) continue
        // The page's own empty margin is not a glyph; only gallery art showing through counts.
        if (!el.closest('.ig, .ic, .ig-end-cell, .ig-end-tease, img, svg')) continue
        hits.push(`${Math.round(x)},${y}:${el.tagName.toLowerCase()}.${String(el.className.baseVal ?? el.className).slice(0, 30)}`)
      }
    }
    return hits
  })
  expect(stray, 'gallery art hit-tested in the nav and toolbar strip').toEqual([])
  const covered = await page.evaluate(() => {
    const stuck = document.querySelector('.ig-band').getBoundingClientRect()
    const nav = document.querySelector('.pnav').getBoundingClientRect()
    // The seam: the pixel row just above the toolbar must be the nav's or the toolbar's, never the grid's.
    const el = document.elementFromPoint(window.innerWidth / 2, Math.max(nav.bottom, stuck.top) + 0.5)
    return !!el?.closest('.pnav, .ig-band')
  })
  expect(covered, 'the seam under the nav belongs to the nav or the toolbar').toBe(true)
})
