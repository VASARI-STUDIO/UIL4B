// V3 Libraries, palettes and gradients: a filter whose matches are all behind
// the tier. The page used to count only the rows the viewer can open, so a
// Radial filter read "0 gradients", showed "Nothing open to you matches those
// filters." and no gate, while the library holds radial gradients. The gate and
// a count that says so must appear whenever anything in the library matches.
//
// Until the Pro stubs carry `type` (gradients) and `moods` (palettes) a locked
// row cannot be matched against a Type or Mood filter, so those facets are
// "unknown" and the page uses the unfiltered library copy; the assertions that
// need a true total wait on the stub fields (see gradientStubsCarryType).
//
// MUTATIONS this file goes red on:
//   - count only `browsable` for the empty state in GradientGallery.jsx: the
//     "no empty state" and gate assertions go red;
//   - render the fade without `data-gate-fade`, or with buttons or links in a
//     tile: the fade assertions go red;
//   - put a real Pro colour into a stand-in: the colour assertion goes red.
import { test, expect } from './base.js'
import { go, watch, signIn } from './helpers.js'
import { GALLERY_TIER_LIMITS } from '../../src/utils/lockedPreview.js'
import { STANDIN_COLOURS } from '../../src/utils/gateStandins.js'
import { LIBRARY_PALETTES } from '../../api/_lib/library/paletteLibrary.js'
import { classifyPalette, MOOD_IDS } from '../../src/utils/paletteMood.js'
import {
  gradientStubsCarryType, paletteStubsCarryMoods, loginDialog,
  pickGradientType, pickPaletteMood, hexesIn,
} from './gallery-filter-helpers.js'

const VIEWPORTS = [
  { name: '1440', use: { viewport: { width: 1440, height: 900 } } },
  { name: '390', use: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } },
]

// A palette filter whose every match is behind the tier, worked out per tier from
// the data. The free depth is forty rows, so no single mood is left without an
// open match; a mood together with one palette's full name is. For each tier we
// take the rows it opens (non-Pro, in library order, up to its limit), then the
// first other palette whose name appears in no open row at all (the whole record
// is searched, so an open row cannot match it through the search box) and pair
// its first mood with that name.
const openRows = LIBRARY_PALETTES.filter((p) => p.pro !== true)
function lockedOnlyFilter(limit) {
  const open = openRows.slice(0, limit)
  const openText = open.map((p) => JSON.stringify(p).toLowerCase())
  for (const target of LIBRARY_PALETTES) {
    if (open.includes(target)) continue
    const query = String(target.name || '').toLowerCase()
    const mood = MOOD_IDS.find((m) => classifyPalette(target.colors)[m])
    if (!query || !mood) continue
    if (openText.some((t) => t.includes(query))) continue
    return { mood, query: target.name }
  }
  return null
}
const LOCKED_ONLY = {
  'signed out': lockedOnlyFilter(GALLERY_TIER_LIMITS.anonymous),
  free: lockedOnlyFilter(GALLERY_TIER_LIMITS.free),
}

const countLine = (page) => page.locator('.drh-head p')

// The count line never reads "0 <noun>" while the gate shows. Until the stubs
// carry the filter field the filtered total is unknown, and the page leaves the
// line out rather than print a number it does not have; either way no zero.
async function expectNoZeroCount(page, noun) {
  await expect(countLine(page).filter({ hasText: new RegExp(`^0 ${noun}`) })).toHaveCount(0)
}

async function expectFadeIsClean(fade) {
  await expect(fade).toHaveAttribute('aria-hidden', 'true')
  expect(await fade.locator('button, a').count(), 'a locked tile offers nothing to focus or follow').toBe(0)
  expect(await fade.innerText(), 'no hex text in the fade').not.toMatch(/#[0-9a-f]{3,8}\b/i)
}

for (const vp of VIEWPORTS) {
  test.describe(`locked filter matches at ${vp.name}`, () => {
    test.use(vp.use)

    test('gradients, signed out, Radial: a count that is not 0, the gate, the fade, and both doors to log in', async ({ page }) => {
      watch(page, 'a signed-out visitor filtering gradients to Radial')
      await go(page, '/discover/gradients')
      await pickGradientType(page, 'Radial')

      await expect(page.getByText('Nothing open to you')).toHaveCount(0)
      await expectNoZeroCount(page, 'gradients')
      const gate = page.locator('[data-gate="anon"]')
      await expect(gate).toBeVisible()
      if (gradientStubsCarryType) {
        await expect(countLine(page)).toHaveText(/^\d+ radial gradients? · \d+ shown$/)
        await expect(gate.getByRole('heading')).toHaveText(/radial gradients?/)
      } else {
        // The locked rows cannot answer the type, so the heading names what is open under it.
        await expect(gate.getByRole('heading')).toHaveText(/^(Showing [\d,]+|No open) radial gradients?$/)
      }
      const fade = page.locator('[data-gate-fade]')
      await expect(fade).toHaveCount(1)
      expect(await fade.locator('.vpt').count(), 'the fade holds locked tiles').toBeGreaterThan(0)
      await expectFadeIsClean(fade)

      await gate.getByRole('button', { name: 'Create a free account' }).click()
      await expect(loginDialog(page)).toBeVisible()
      await page.keyboard.press('Escape')
      await expect(loginDialog(page)).toHaveCount(0)

      await fade.locator('.vpt').first().click({ force: true })
      await expect(loginDialog(page), 'a click on the fade opens the same dialog').toBeVisible()
    })

    test('gradients, signed in on Free, Radial: the Pro gate, a /plans link and a fade of neutral colours only', async ({ page }) => {
      watch(page, 'a free member filtering gradients to Radial')
      await signIn(page, { plan: 'free' })
      await go(page, '/discover/gradients')
      await pickGradientType(page, 'Radial')

      await expect(page.getByText('Nothing open to you')).toHaveCount(0)
      const gate = page.locator('[data-gate="free"]')
      await expect(gate).toBeVisible()
      if (gradientStubsCarryType) {
        await expect(gate.getByRole('heading')).toHaveText(/^\d+ more radial gradients? with Pro$/)
      }
      await expect(gate.getByRole('link', { name: 'See what Pro adds' })).toHaveAttribute('href', '/plans')

      const fade = page.locator('[data-gate-fade]')
      await expectFadeIsClean(fade)
      const colours = await fade.evaluate((el) => [el, ...el.querySelectorAll('[style*="background"]')]
        .flatMap((n) => { const s = getComputedStyle(n); return [s.backgroundColor, s.backgroundImage] }))
      const found = colours.flatMap(hexesIn)
      const allowed = new Set(STANDIN_COLOURS.map((h) => h.toUpperCase()))
      expect(found.length, 'the fade is painted').toBeGreaterThan(0)
      expect(found.filter((h) => !allowed.has(h)), 'every colour in the fade is a stand-in').toEqual([])
    })

    test('gradients: a query that matches nothing in the library gets the empty state and no gate', async ({ page }) => {
      watch(page, 'a visitor searching gradients for a word nothing contains')
      await go(page, '/discover/gradients')
      await page.getByRole('searchbox').fill('zzzz')
      await expect(page.getByRole('status').getByText('No gradients match “zzzz”.')).toBeVisible()
      await expect(page.locator('[data-gate]')).toHaveCount(0)
      await expect(countLine(page)).toHaveText('0 gradients matching “zzzz”')
    })

    for (const who of ['signed out', 'free']) {
      test(`palettes, ${who}, a mood and a name only locked palettes match: the gate, no empty state, a fade`, async ({ page }) => {
        const filter = LOCKED_ONLY[who]
        expect(filter, `the data has a mood and name whose matches are all behind the ${who} tier`).toBeTruthy()
        watch(page, `a ${who} visitor filtering palettes to a locked-only mood`)
        if (who === 'free') await signIn(page, { plan: 'free' })
        await go(page, '/discover/palettes')
        await pickPaletteMood(page, filter.mood)
        await page.getByPlaceholder('Search palettes').fill(filter.query)

        await expect(page.getByText('Nothing open to you')).toHaveCount(0)
        await expectNoZeroCount(page, 'palettes')
        const gate = page.locator(who === 'free' ? '[data-gate="free"]' : '[data-gate="anon"]')
        await expect(gate).toBeVisible()
        await expect(gate.getByRole('heading')).toHaveText(/(\w+) palettes?|brand systems?|palettes/)
        if (paletteStubsCarryMoods) {
          await expect(countLine(page)).toHaveText(/^\d+ \w+ palettes? · \d+ shown$/)
        }
        const fade = page.locator('[data-gate-fade]')
        await expect(fade).toHaveCount(1)
        expect(await fade.locator('.vpt').count()).toBeGreaterThan(0)
        await expectFadeIsClean(fade)
      })
    }
  })
}
