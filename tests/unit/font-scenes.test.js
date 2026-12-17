import test from 'node:test'
import assert from 'node:assert/strict'
import { familyRole, familyShape, fontsInUseSearchUrl } from '../../src/utils/fontScenes.js'

// What is left of the old scene engine: the role and shape of a family (the
// Font In Use preview and its Code-scene gate read these) and the outbound
// fontsinuse link. The invented example scenes were deleted, along with their
// tests; the dialog's Examples panel is now FontInUsePreview (see
// tests/unit/font-in-use.test.js).
//
// EVERY FIXTURE BELOW IS REAL: read out of Google's family metadata
// (fonts.google.com/metadata/fonts, snapshot of 2026-09-04).



const F = (family, category, classifications, stroke, variants, italics) =>
  ({ family, category, classifications, stroke, variants, italics })

const playfair = F('Playfair Display', 'serif', ['Display'], 'Serif', [400, 500, 600, 700, 800, 900], true)
const anton = F('Anton', 'sans-serif', ['Display'], 'Sans Serif', [400], false)
const bebas = F('Bebas Neue', 'sans-serif', ['Display'], 'Sans Serif', [400], false)
const dmSerifDisplay = F('DM Serif Display', 'serif', ['Display'], 'Serif', [400], true)
const roboto = F('Roboto', 'sans-serif', [], 'Sans Serif', [100, 200, 300, 400, 500, 600, 700, 800, 900], true)
const lora = F('Lora', 'serif', [], 'Serif', [400, 500, 600, 700], true)
const robotoSlab = F('Roboto Slab', 'serif', [], 'Slab Serif', [100, 200, 300, 400, 500, 600, 700, 800, 900], false)
const robotoMono = F('Roboto Mono', 'monospace', ['Monospace'], '', [100, 200, 300, 400, 500, 600, 700], true)
const courierPrime = F('Courier Prime', 'monospace', ['Monospace'], 'Serif', [400, 700], true)
const pacifico = F('Pacifico', 'handwriting', ['Handwriting'], '', [400], false)
const greatVibes = F('Great Vibes', 'handwriting', ['Display', 'Handwriting'], '', [400], false)
const barcode = F('Libre Barcode 39', 'display', ['Symbols', 'Display'], '', [400], false)

// The degraded catalogue: family/category/variants and nothing else. This is
// what src/data/fallbackFonts.js holds, and what a deployment carrying
// VITE_GOOGLE_FONTS_API_KEY gets from the WebFonts API.
const thin = (font) => ({
  family: font.family, category: font.category, variants: font.variants,
})


test('a display face wearing a serif category is treated as a display face', () => {
  assert.equal(playfair.category, 'serif')
  assert.equal(familyRole(playfair).role, 'display')
  assert.equal(familyRole(playfair).basis, 'classifications')
})

test('every family the catalogue mislabels as text is caught, not just Playfair', () => {
  for (const font of [anton, bebas, dmSerifDisplay]) {
    assert.equal(familyRole(font).role, 'display', `${font.family} is a display face`)
  }
})

test('Symbols beats Display, so a barcode family is never read as a poster face', () => {
  assert.deepEqual(barcode.classifications, ['Symbols', 'Display'])
  assert.equal(familyRole(barcode).role, 'symbol')
})

test('Handwriting beats Display, so a decorative script stays a script', () => {
  assert.deepEqual(greatVibes.classifications, ['Display', 'Handwriting'])
  assert.equal(familyRole(greatVibes).role, 'script')
})

test('Monospace beats stroke, so a mono face with serifs is still mono', () => {
  assert.equal(courierPrime.stroke, 'Serif')
  assert.equal(familyRole(courierPrime).role, 'mono')
})

test('stroke recovers Slab Serif, which category erases into Serif', () => {
  assert.equal(robotoSlab.category, 'serif')
  assert.equal(familyShape(robotoSlab), 'slab')
  assert.equal(familyRole(robotoSlab).role, 'slab')
  assert.equal(familyRole(robotoSlab).basis, 'stroke')
})


test('with neither field the role degrades to category — worse, but not wrong', () => {
  // Not a different answer: a script is still a script, a mono still a mono.
  assert.equal(familyRole(thin(pacifico)).role, 'script')
  assert.equal(familyRole(thin(robotoMono)).role, 'mono')
  assert.equal(familyRole(thin(lora)).role, 'serif')
  assert.equal(familyRole(thin(roboto)).role, 'sans')
  for (const font of [pacifico, robotoMono, lora, roboto]) {
    assert.equal(familyRole(thin(font)).basis, 'category')
  }
})

test('what the degraded path actually loses is the sharpening, and it says so', () => {
  // Playfair reads as a text serif and Roboto Slab as a plain serif. That is
  // the documented cost, pinned here so nobody claims the fallback is lossless.
  assert.equal(familyRole(thin(playfair)).role, 'serif')
  assert.equal(familyRole(thin(robotoSlab)).role, 'serif')
  assert.equal(familyRole(thin(barcode)).role, 'display')
})


// ── The outbound link ───────────────────────────────────────────────────────

test('the fontsinuse link uses terms=, the parameter that actually searches', () => {
  // `?q=` returns HTTP 200 and a plausible page for every family — but it is
  // the EMPTY-QUERY page. Verified 2026-09-04 at their Crawl-delay of 10:
  // terms=Playfair%20Display returns 59 real /uses/ links.
  const url = fontsInUseSearchUrl('Playfair Display')
  assert.equal(url, 'https://fontsinuse.com/search?terms=Playfair%20Display')
  assert.ok(!url.includes('?q='), 'q= is the burned parameter and silently matches nothing')
})

test('a family name cannot break out of the query', () => {
  const url = fontsInUseSearchUrl('Rock & Roll #1')
  assert.ok(url.includes('%26') && url.includes('%231'), 'the name must be percent-encoded')
  assert.equal(url.split('?').length, 2)
})

test('no family name yields no link at all', () => {
  assert.equal(fontsInUseSearchUrl(''), '')
  assert.equal(fontsInUseSearchUrl(null), '')
  assert.equal(fontsInUseSearchUrl('   '), '')
})
