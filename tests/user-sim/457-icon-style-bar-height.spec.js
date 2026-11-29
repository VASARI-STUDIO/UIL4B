// ICON LIBRARY: THE STYLE BAR KEEPS ONE HEIGHT IN EVERY CATEGORY, AND BRANDS ARE NEVER INVERTED.
//
//   1. At 1440, 768 and 390 the style bar (weight, Coloured icon type, Animated icon set, Editable icon pack)
//      is the same height in All, Coloured, Animated, Editable and Coloured > Brands, so the toolbar never
//      jumps as a category changes.
//   2. In Brands a colour logo is never drawn with the `ig-inv` tint. Only a single-colour near-black mark
//      may carry it (the grid draws that in page ink on purpose), so every inverted Brands image must be
//      single-colour art, and the sprite glyphs used for mono packs do not appear there at all.
//
// HOW TO SEE EACH FAIL (src/ unless named):
//   give one bar its own height, e.g. `.iel-page .ig-weight[aria-label="Animated icon set"]{height:44px}`
//     in icon-emoji-library.css                                              -> item 1 at every width
//   make BrandGlyph add `ig-inv` whenever it renders (solidInk always true)  -> item 2 "multi-colour art is never inverted"
//   render Brands cells through MonoGlyph / SpriteGlyph (invClass)           -> item 2 "no mono glyph in Brands"
//
// Artwork is served from the Iconify fixture (tests/user-sim/iconify-stub.js).
import { test, expect } from './base.js'
import { go, signIn, watch } from './helpers.js'
import { isMulticolourSvg } from '../../src/utils/iconPaint.js'
import { answerIconifyBatches } from './iconify-stub.js'

const REAL_CELL = '.ig .ic:not(.ig-skel)'
const CATEGORIES = [
  { name: 'All', query: '', bar: 'Icon weight' },
  { name: 'Coloured', query: '?category=coloured', bar: 'Coloured icon type' },
  // The Iconify fixture holds no animated pack, so this category shows its "couldn't reach" state instead of cells.
  // The bar's height is what is measured, and it does not depend on the grid under it.
  { name: 'Animated', query: '?category=animated', bar: 'Animated icon set', cells: false },
  { name: 'Editable', query: '?category=editable', bar: 'Editable icon pack' },
  { name: 'Brands', query: '?category=coloured&style=brands', bar: 'Coloured icon type' },
]

/** Show the style bar wherever the toolbar keeps it at this width (inline, or inside the Filters panel). */
async function showBar(page, label) {
  await expect(page.locator('.ig-toolbar')).toBeVisible({ timeout: 20000 })
  await page.evaluate(() => document.fonts.ready)
  const bar = page.getByRole('group', { name: label })
  await expect(async () => {
    if (!await bar.isVisible()) {
      const filters = page.getByRole('button', { name: /^Filters\b/ })
      if (await filters.isVisible() && await filters.getAttribute('aria-expanded') !== 'true') await filters.click({ timeout: 2000 })
    }
    await expect(bar).toBeVisible({ timeout: 2000 })
  }).toPass({ timeout: 20000 })
  return bar
}

async function open(page, width, query, { cells = true } = {}) {
  await page.setViewportSize({ width, height: 900 })
  await signIn(page, { plan: 'pro' })
  await go(page, `/create/icons${query}`)
  if (cells) await expect(page.locator(REAL_CELL).first()).toBeVisible({ timeout: 20000 })
}

// One drawing per brand: colour art (two fills) for most names, single near-black art for every third name by
// character sum, so Brands has both kinds on screen (the fixture's one shared line drawing has neither).
const sum = (name) => [...name].reduce((n, ch) => n + ch.charCodeAt(0), 0)
const COLOUR_ART = '<path fill="#e11d48" d="M2 2h10v20H2z"/><path fill="#2563eb" d="M12 2h10v20H12z"/>'
const NEAR_BLACK_ART = '<path fill="#111111" d="M3 3h18v18H3z"/>'
const brandArt = (_prefix, name) => (sum(name) % 3 === 0 ? NEAR_BLACK_ART : COLOUR_ART)

for (const width of [1440, 768, 390]) {
  test(`${width}: the style bar is one height in every category`, async ({ page }) => {
    watch(page, `someone moving between icon categories at ${width}px`)
    const heights = {}
    for (const { name, query, bar, cells } of CATEGORIES) {
      await open(page, width, query, { cells })
      const box = await (await showBar(page, bar)).boundingBox()
      heights[name] = Math.round(box.height * 2) / 2
    }
    const [first, ...rest] = Object.values(heights)
    for (const h of rest) expect(h, `style bar heights ${JSON.stringify(heights)}`).toBeCloseTo(first, 0)
  })
}

test('Brands: colour logos are never inverted and no mono glyph is drawn', async ({ page }) => {
  watch(page, 'someone browsing brand logos')
  await answerIconifyBatches(page, brandArt)
  await open(page, 1440, '?category=coloured&style=brands')
  await expect.poll(() => page.locator('.ig .ic:not(.ig-skel) img').count(), { timeout: 20000 }).toBeGreaterThan(8)
  await page.waitForTimeout(1500)

  // MUTATION: render Brands cells through MonoGlyph or SpriteGlyph -> a .ig-sym or inverted mono image appears.
  expect(await page.locator('.ig .ic .ig-sym').count(), 'no mono glyph in Brands').toBe(0)

  const inverted = await page.locator('.ig .ic img.ig-inv').evaluateAll((imgs) => Promise.all(
    imgs.map((img) => fetch(img.currentSrc || img.src).then((r) => r.text()).catch(() => '')),
  ))
  const plain = await page.locator('.ig .ic img:not(.ig-inv)').evaluateAll((imgs) => Promise.all(
    imgs.map((img) => fetch(img.currentSrc || img.src).then((r) => r.text()).catch(() => '')),
  ))
  // Positive controls: Brands show colour logos, drawn as they are, and the near-black marks do take the tint.
  expect(inverted.length, 'near-black marks drawn in page ink').toBeGreaterThan(0)
  expect(plain.filter((s) => isMulticolourSvg(s)).length, 'colour logos drawn untinted').toBeGreaterThan(0)
  // MUTATION: make BrandGlyph always set solidInk -> a multi-colour logo is inverted.
  for (const svg of inverted) expect(isMulticolourSvg(svg), 'multi-colour art is never inverted').toBe(false)
})
