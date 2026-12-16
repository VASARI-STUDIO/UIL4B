// Discover Library parity — the Palette Library and Gradient Library are two
// views of one product, so they must present the SAME masthead and results row
// (rendered by the shared DiscoverGalleryHero / DiscoverResultHead components)
// and use the same "… Library" vocabulary. These tests exist so a future edit
// to one page cannot silently drift the other.
import { test, expect } from './base.js'
import { go, watch, signIn } from './helpers.js'
import { LIBRARY_PALETTES, BRAND_LIBRARY_PALETTES, CURATED_LIBRARY_PALETTES } from '../../api/_lib/library/paletteLibrary.js'
import { BRAND_PALETTES } from '../../api/_lib/library/brandPalettes.js'
import { GALLERY_TIER_LIMITS } from '../../src/utils/lockedPreview.js'

// A withheld palette's COLOURS never reach the page (src/utils/lockedPreview.js).
// Behind a gate it appears only as a locked stand-in tile: its public name, a
// synthetic colour ramp, no button and no link.
//
// WHICH palettes those are now depends on the viewer's rung as well as on the
// flag: the tier cap (3 / 10 / everything) counts down the library in its own
// order and the brand systems sit after the 64 curated ones, so below Pro every
// brand is withheld whatever its flag says. The flag still decides what the
// Palette Builder will LOAD, which is why both sets are still named here.
const FREE_BRANDS = BRAND_PALETTES.filter((brand) => brand.free === true)
const PAID_BRANDS = BRAND_PALETTES.filter((brand) => brand.free !== true)

// The panel tiles. An OPEN tile is one the viewer can use: not a locked stand-in
// (`.vpt--locked`) and not inside the faded rows behind a gate. A locked stand-in
// carries the row's public name and a synthetic colour ramp, never its colours, and
// has no button or link. Brand systems are told apart by `data-kind="brand"` and by
// the "Brand system" lead of the meta line under the name (there is no badge now).
const OPEN_TILE = '.vpt:not(.vpt--locked):not([data-gate-fade] *)'
const COLLECTION_TRAY = '[aria-label^="Filter palettes by collection"]'
const COLLECTION_TRIGGER = '.pgl-toolbar .lbry-filtertrig:has(.lbry-filtertrig-k:text-is("Collection"))'
const BRAND_COUNT = BRAND_LIBRARY_PALETTES.length
const CURATED_COUNT = CURATED_LIBRARY_PALETTES.length

// Press a collection chip whether the group is a visible row of buttons, a menu
// behind a trigger, or (on a phone) inside the Filters sheet: the way a viewer
// reaches it.
async function pickCollection(page, label) {
  const chip = page.locator(COLLECTION_TRAY).getByRole('button', { name: label, exact: true })
  const sheetOpener = page.locator('.pgl-toolbar .lbry-filtersbtn')
  const opener = page.locator(COLLECTION_TRIGGER)
  if (!(await chip.first().isVisible()) && !(await opener.isVisible())) {
    await expect(sheetOpener, `no way to reach ${label}`).toBeVisible()
    await sheetOpener.click()
  }
  if (!(await chip.first().isVisible())) {
    await expect(opener, `no ${label} control on the toolbar`).toBeVisible()
    await opener.click()
  }
  await expect(chip.first(), `no chip for ${label}`).toBeVisible()
  await chip.first().click()
  const done = page.locator('.lbry-sheet-done')
  if (await done.isVisible()) await done.click()
}

/** The tile for a named palette (the heading is the tile's name). */
const tileNamed = (page, name) => page.locator('.vpt').filter({ has: page.getByRole('heading', { name, exact: true }) })

/** A colour as it can appear in markup: the hex, and the rgb() a browser prints for an inline style. */
function colourForms(hex) {
  const h = hex.replace('#', '').toLowerCase()
  const full = h.length === 3 ? h.replace(/./g, (c) => c + c) : h
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16))
  return [`#${h}`, `rgb(${r}, ${g}, ${b})`]
}

// `eyebrow` is the results-row label each library shows WHILE BROWSING, and the
// two are deliberately different now. Parity here is of STRUCTURE — same
// masthead, same results row, same live count — not of wording, and wording is
// the one thing that cannot be shared, because the two pages do not contain the
// same thing. The Gradient Library is curated end to end, so "Curated
// collection" names it exactly. The Palette Library browses in sections
// (Curated collection, then Brand systems), so the same label named the first
// of two groups as if it were the page, and printed a taxonomy eyebrow directly
// above an <h3> that repeated it verbatim — the motif this very file asserts
// gone from the hero six lines below. See src/pages/PaletteGallery.jsx.
const LIBRARIES = [
  // The Palette Library follows the app file's palettes
  // screen exactly: a blurb under the title, and a results row of h2 + count
  // with no eyebrow. The Gradient Library is not drawn in that file and keeps
  // its shape. `blurb` says whether the masthead carries a sentence.
  { route: '/discover/palettes', title: 'Palette Library', noun: 'palette', eyebrow: null, blurb: true },
  { route: '/discover/gradients', title: 'Gradient Library', noun: 'gradient', eyebrow: 'Gradients worth building with', blurb: false },
]

test.describe('Discover libraries share one header', () => {
  for (const library of LIBRARIES) {
    test(`${library.title} renders the shared Discover masthead`, async ({ page }) => {
      watch(page, `designer browsing the ${library.title}`)
      await go(page, library.route)

      const hero = page.locator('.dgh-hero')
      await expect(hero).toBeVisible()
      await expect(hero.getByRole('heading', { level: 1, name: library.title })).toBeVisible()
      // THE DESCRIPTION IS ASSERTED GONE, NOT PRESENT, and that is a reversal of
      // what this line said. It used to
      // read "Title + description are what make the two pages read as one
      // surface" and assert the paragraph was not empty. The paragraph is
      // exactly what stopped being shared: BOTH libraries ran one template
      // sentence, "...with a point of view ... make it yours.", and the parity
      // it produced was the parity of a filled-in blank. Both have been
      // deleted. What makes the two pages one surface is the shared component and
      // its rendered surface, which the two tests below this one measure
      // directly; a slot that is empty on both is still parity, and this
      // asserts the template cannot come back rather than asserting the slot.
      await expect(hero.locator('p')).toHaveCount(library.blurb ? 1 : 0)
      // REGRESSION GUARD (#surface-headers-read-as-ai). Both
      // of these read as AI on the Font Gallery masthead: a taxonomy eyebrow above an
      // h1 that already says it, and a display numeral counting the catalogue.
      // They are asserted GONE rather than merely un-asserted, so a future hero
      // edit cannot quietly reinstate them.
      await expect(hero.locator('.dgh-eyebrow')).toHaveCount(0)
      await expect(hero.locator('.dgh-mark')).toHaveCount(0)

      // Shared results row, with the live count announced politely.
      const resultHead = page.locator('.drh-head')
      await expect(resultHead).toBeVisible()
      // 9a935de7e: under the page title and the toolbar the second heading is visually hidden
      // (a quiet head). `eyebrow` in the table is now that heading's text; the old span is no longer drawn.
      await expect(resultHead.locator('span')).toHaveCount(0)
      if (library.eyebrow) {
        const h2 = resultHead.locator('h2')
        await expect(h2).toHaveText(library.eyebrow)
        await expect(h2).toHaveClass(/sr-only/)
      }
      await expect(resultHead.locator('p')).toHaveAttribute('aria-live', 'polite')
      await expect(resultHead.locator('p')).toContainText(new RegExp(`\\d+ ${library.noun}`))

      // Title case, no trailing full stop — the agreed library vocabulary.
      const h1 = await page.getByRole('heading', { level: 1 }).first().innerText()
      expect(h1.endsWith('.')).toBe(false)
    })
  }

  test('the two libraries agree on their masthead structure', async ({ page }) => {
    watch(page, 'reviewer comparing the two Discover libraries')
    const shapes = []
    for (const library of LIBRARIES) {
      await go(page, library.route)
      await expect(page.locator('.dgh-hero')).toBeVisible()
      shapes.push(await page.evaluate(() => {
        const hero = document.querySelector('.dgh-hero')
        const styles = getComputedStyle(hero)
        return {
          eyebrow: !!hero.querySelector('.dgh-eyebrow'),
          h1: !!hero.querySelector('h1'),
          // The DESCRIPTION is per library (the palettes
          // screen draws one, the Gradient Library is not drawn), and the
          // first test in this block asserts it per library. Structure is
          // what is compared here.
          mark: !!hero.querySelector('.dgh-mark'),
          radius: styles.borderTopLeftRadius,
          background: styles.backgroundColor,
          resultHead: !!document.querySelector('.drh-head h2'),
        }
      }))
    }
    expect(shapes[0]).toEqual(shapes[1])
  })

  // ── Every library browse surface, not just the Discover two ──────────────
  // The Icon/Emoji surface was the case this file could not see. #292 moved its
  // TOOLBAR onto the shared Library components but left the hero on a bespoke
  // `.lib-head` — flush, light, 56px — so for months the two galleries agreed
  // with each other and the third page disagreed with both, and nothing failed.
  // This is the assertion that would have caught it.
  //
  // It compares the masthead's RENDERED SURFACE across pages — ground, radius,
  // padding, the type ramp of the headline and description — rather than
  // asserting a class name, which any hand-rolled copy could satisfy.
  const BROWSE_SURFACES = [
    { route: '/discover/palettes', title: 'Palette Library', v3: true },
    { route: '/discover/gradients', title: 'Gradient Library', v3: true },
    { route: '/create/icons', title: 'Icon Library' },
    { route: '/create/emoji', title: 'Emoji Library' },
  ]

  test('every library browse surface wears the one masthead', async ({ page }) => {
    watch(page, 'reviewer checking the libraries still read as one product')
    const shapes = []
    for (const surface of BROWSE_SURFACES) {
      await go(page, surface.route)
      const hero = page.locator('.dgh-hero')
      await expect(hero).toBeVisible()

      // The page's own identity, through the shared slots.
      await expect(hero.getByRole('heading', { level: 1, name: surface.title })).toBeVisible()
      // The description slot is OPTIONAL now. The two Discover libraries no
      // longer fill it (see the note on the per-library test above); the two
      // Create surfaces still do, from their own locale strings. So this
      // asserts what is actually required of the slot - if a surface fills it,
      // it must not be filled with the empty string - rather than requiring
      // every surface to have something to say.
      const description = hero.locator('p')
      if (await description.count()) await expect(description.first()).not.toBeEmpty()
      // Same regression guard as above, across all four browse surfaces.
      await expect(hero.locator('.dgh-eyebrow')).toHaveCount(0)
      await expect(hero.locator('.dgh-mark')).toHaveCount(0)

      // Title case, no trailing full stop — the agreed library vocabulary. This
      // is what "Icons for every interface." used to fail.
      expect(surface.title.endsWith('.')).toBe(false)
      const h1 = await hero.getByRole('heading', { level: 1 }).innerText()
      expect(h1.endsWith('.')).toBe(false)

      // THE DESCRIPTION RAMP MOVED OUT OF THIS OBJECT and is
      // compared separately below. It used to be read as
      // `getComputedStyle(el.querySelector('p'))` unconditionally, which throws
      // outright on a masthead with no description - and two of these four have
      // none since the shared template sentence was removed. Folding a
      // null into the shape object instead would have been worse than throwing:
      // `{ pSize: null }` and `{ pSize: '19px' }` are unequal, so the parity
      // assertion would have started failing for a difference in CONTENT while
      // claiming the masthead's rendered surface had drifted.
      shapes.push(await page.evaluate(() => {
        const el = document.querySelector('.dgh-hero')
        const s = getComputedStyle(el)
        const h = getComputedStyle(el.querySelector('h1'))
        const p = el.querySelector('p')
        const ps = p ? getComputedStyle(p) : null
        return {
          shape: {
            background: s.backgroundColor,
            radius: s.borderTopLeftRadius,
            padding: s.paddingTop,
            colour: s.color,
            h1Family: h.fontFamily,
            h1Size: h.fontSize,
            h1Weight: h.fontWeight,
            h1LineHeight: h.lineHeight,
          },
          description: ps ? { pSize: ps.fontSize, pColour: ps.color } : null,
        }
      }))
    }
    // One masthead means one set of numbers. The Palette and Gradient libraries were
    // rebuilt to the V3 boards (LibraryR2A: 180px band, 36px/40px padding, its own
    // type), so the family is compared within itself: the two V3 libraries match each
    // other, and the two Create libraries still match each other. (Buttons is V3 too and
    // is covered by the V3 specs; it is not a `.dgh-hero` browse surface here.)
    for (const group of [true, false]) {
      const idx = BROWSE_SURFACES.map((s, i) => (Boolean(s.v3) === group ? i : -1)).filter((i) => i >= 0)
      for (const i of idx.slice(1)) {
        expect(shapes[i].shape, `${BROWSE_SURFACES[i].route} has drifted from ${BROWSE_SURFACES[idx[0]].route}`)
          .toEqual(shapes[idx[0]].shape)
      }
      // And wherever a description IS rendered, it is rendered the one way. This
      // is the same claim the ramp was making inside the object above, made
      // against the surfaces that actually have one.
      const described = idx.map((i) => shapes[i]).filter((x) => x.description)
      for (const d of described) {
        expect(d.description, 'the description ramp has drifted between browse surfaces')
          .toEqual(described[0].description)
      }
      if (!group) {
        expect(described.length, 'no Create library rendered a description, so the ramp was never compared')
          .toBeGreaterThanOrEqual(2)
      }
    }
  })

  // The right-hand column used to carry a decorative count on the galleries and
  // the library tablist on the Icon/Emoji surface. The count is gone at every
  // width now (#surface-headers-read-as-ai); the tablist may never go — it is
  // the only route to the other library, and a control that only exists above
  // 720px is a control half the users lack. That asymmetry was the whole point
  // of the old mark/aside split, and it is what this test still protects.
  test('the masthead carries no count on a phone but keeps its controls', async ({ page }) => {
    watch(page, 'designer opening the libraries on a phone')
    await page.setViewportSize({ width: 390, height: 844 })

    await go(page, '/discover/palettes')
    await expect(page.locator('.dgh-hero')).toBeVisible()
    await expect(page.locator('.dgh-mark')).toHaveCount(0)

    await go(page, '/create/icons')
    const aside = page.locator('.dgh-aside')
    await expect(aside).toBeVisible()
    // Both libraries reachable, and the active one legible without hovering.
    await expect(aside.getByRole('tab', { name: /Icons/ })).toBeVisible()
    const emojiTab = aside.getByRole('tab', { name: /Emoji/ })
    await expect(emojiTab).toBeVisible()
    await expect(aside.getByRole('tab', { name: /Icons/ })).toHaveAttribute('aria-selected', 'true')
    await expect(emojiTab).toHaveAttribute('aria-selected', 'false')

    // The persistent marker is a real painted difference, not a hover rule. The library stylesheet is deferred, so until
    // it lands both tabs are the browser default (transparent, seen on CI); poll to the painted state.
    // The tabs' background is a transition: read it only once the finite animations and transitions have finished,
    // or a loaded CI runner samples it before the first frame (both tabs still transparent).
    await expect.poll(() => page.evaluate(async () => {
      await Promise.all(document.getAnimations().filter((a) => Number.isFinite(a.effect.getComputedTiming().endTime)).map((a) => a.finished.catch(() => {})))
      const [a, b] = [...document.querySelectorAll(".lib-switch-btn")].map((t) => getComputedStyle(t).backgroundColor)
      if (a !== b) return true
      // Once the slide indicator has measured the tablist ([data-slide]) the active tab paints only its label and the
      // tablist's ::before is the marker: that pill must itself be painted (a visible fill) and sized.
      const list = document.querySelector('.lib-switch[data-slide]')
      if (!list) return false
      const pill = getComputedStyle(list, '::before')
      return pill.backgroundColor !== 'rgba(0, 0, 0, 0)' && parseFloat(pill.width) > 0 && parseFloat(pill.height) > 0
    }), { message: "the active and inactive tabs paint the same background", timeout: 15000 }).toBe(true)

    await emojiTab.click()
    await expect(page.getByRole('heading', { level: 1, name: 'Emoji Library' })).toBeVisible()
  })

  // The masthead test above proves the two pages LOOK alike. These prove they
  // are the same implementation — which is the only version of that claim a
  // future edit cannot quietly break. Before the shared Library language the
  // two toolbars were separate CSS: one sticky and one not, one glass and one
  // flat, with three filter idioms between them.
  test('both libraries render the one shared toolbar, filter and empty implementation', async ({ page }) => {
    const shapes = []
    for (const library of LIBRARIES) {
      await go(page, library.route)
      await expect(page.locator('.lbry-toolbar')).toBeVisible()
      shapes.push(await page.evaluate(() => {
        const bar = getComputedStyle(document.querySelector('.lbry-toolbar'))
        const tray = getComputedStyle(document.querySelector('.lbry-filters'))
        return {
          // Sticky is the one that actually mattered: on ~100 cards the
          // Gradient Library's filters scrolled away exactly when you wanted them.
          position: bar.position,
          radius: bar.borderTopLeftRadius,
          padding: bar.paddingTop,
          trayRadius: tray.borderTopLeftRadius,
          trayBackground: tray.backgroundColor,
          searchHeight: getComputedStyle(document.querySelector('.lbry-search')).minHeight,
        }
      }))
    }
    expect(shapes[0].position).toBe('sticky')
    expect(shapes[0]).toEqual(shapes[1])
  })

  test('the active filter option is tinted itself: the sliding indicator is gone from V3', async ({ page }) => {
    watch(page, 'designer switching filters in the Gradient Library')
    await go(page, '/discover/gradients')

    // The V3 board (LibraryR2A) has no sliding pill under the segmented tray: the active
    // option carries the tint (`data-active`) and `.lbry-filter-ind` is `display:none`.
    // What this still protects: exactly one option is active at a time, it is the one just
    // chosen, `aria-pressed` agrees with it, and nothing is drawn by a leftover indicator.
    // MUTATION: drop `.lbry-filters .lbry-filter-ind{display:none}` in library-v3.css and the
    // indicator assertion goes red; stop setting `data-active` in LibraryFilterGroup.jsx and
    // the active-option assertions go red.
    const tray = page.locator('.lbry-filters').first()
    await expect(tray.locator('.lbry-filter-ind')).toBeHidden()
    // 9a935de7e: a plain press toggles a type, so the tray is multi-select. Pressing Radial then
    // Conic leaves both active; "All types" resets to that one option. Each step is read against
    // the count that step should leave, and the option just pressed is always one of the active.
    for (const [label, active] of [['Radial', 1], ['Conic', 2], ['All types', 1]]) {
      const option = tray.getByRole('button', { name: label, exact: true })
      await option.click()
      await expect(option).toHaveAttribute('data-active', 'true')
      await expect(option).toHaveAttribute('aria-pressed', 'true')
      await expect(tray.locator('[data-active="true"]')).toHaveCount(active)
    }
  })

  test('every library empty state offers the way back unconditionally', async ({ page }) => {
    // The Gradient Library used to render its reset only when it could prove a
    // filter was set, hiding it in the one case where undoing by hand is hardest.
    for (const library of LIBRARIES) {
      await go(page, library.route)
      await page.locator('.lbry-search input').fill('zzzzz-no-such-thing')
      const empty = page.locator('.lbry-empty')
      await expect(empty).toBeVisible()
      await expect(empty).toHaveAttribute('role', 'status')
      await expect(empty.getByRole('button', { name: 'Clear filters' })).toBeVisible()
    }
  })

  test('the Gradient Library keeps its no-results recovery path', async ({ page }) => {
    watch(page, 'designer filtering the Gradient Library down to nothing')
    await go(page, '/discover/gradients')
    await expect(page.locator(OPEN_TILE).first()).toBeVisible()

    await page.getByLabel('Search gradients').fill('zzzzz-no-such-gradient')
    await expect(page.locator(OPEN_TILE)).toHaveCount(0)
    const empty = page.locator('.grg-empty')
    await expect(empty).toBeVisible()
    await expect(empty).toContainText('No gradients match')

    await empty.getByRole('button', { name: 'Clear filters' }).click()
    await expect(page.locator(OPEN_TILE).first()).toBeVisible()
    await expect(page.locator('.drh-head p')).toContainText(/\d+ gradients/)
  })
})

// ── Brand palettes in the Palette Library ────────────────────────────────────
// BRAND_PALETTES existed but only the Palette Builder could see them. They now
// browse alongside the curated set, and must stay TELLABLE APART from it.
test.describe('the Palette Library carries the brand systems', () => {
  // ── WHICH VIEWER SEES A BRAND SYSTEM, SINCE THE TIER CAP ──────
  //
  // The tier rungs are 3 / 10 / everything, counted down the library in
  // its own order, and the brand systems sit after the 64 curated palettes. So
  // below the top rung no brand card renders AT ALL — not even a `free: true`
  // one. The flag still decides what the Palette Builder will LOAD (44 covers
  // that panel, which is unchanged); in the gallery the cap now decides first.
  //
  // These tests are therefore about what a subscriber's library holds, and the
  // last one is about what everyone else's withholds.
  test('every brand palette is present and badged for a subscriber', async ({ page }) => {
    // This test used to assert all 36 brand cards signed out. That assertion was
    // pinning the leak: a Pro brand card printed its five hex codes as visible
    // text and made each swatch a copy-to-clipboard button, so the paid product
    // was on a public page.
    watch(page, 'a subscriber looking for a brand palette in the library')
    await signIn(page, { plan: 'pro' })
    await go(page, '/discover/palettes')

    await expect(page.locator(OPEN_TILE)).toHaveCount(LIBRARY_PALETTES.length)
    await expect(page.locator('.vpt[data-kind="brand"]')).toHaveCount(BRAND_COUNT)
    await expect(page.locator('.vpt[data-kind="curated"]')).toHaveCount(CURATED_COUNT)

    // Every brand, free-flagged or paid, is a real tile for this viewer — and
    // nothing is teased, because nothing is withheld.
    for (const brand of PAID_BRANDS) {
      await expect(tileNamed(page, brand.name)).toHaveCount(1)
    }
    await expect(page.locator('.geg')).toHaveCount(0)
    await expect(page.locator('.vpt--locked')).toHaveCount(0)

    // Distinguishable: the tiles have no badge now, so a brand system is told
    // apart by its meta line ("Brand system · 5 colours"), and no curated tile
    // reads that way.
    await expect(page.locator('.vpt[data-kind="brand"] .vpt-meta').filter({ hasText: /^Brand system · \d+ colours?$/ })).toHaveCount(BRAND_COUNT)
    await expect(page.locator('.vpt[data-kind="curated"] .vpt-meta').filter({ hasText: /Brand/ })).toHaveCount(0)

    // The hero count and the section headings both tell the truth about the mix.
    //
    // This used to assert a `.pgl-note` sentence — "36 of these are published
    // brand systems" — printed above one flat grid. The library now BROWSES IN
    // SECTIONS, so the same fact is carried by the Brand systems heading and its
    // own count, next to the cards it is about rather than in a preamble. The
    // note still renders for a filtered or searched view, where there are no
    // sections; see tests/user-sim/34-palette-library-sections.spec.js.
    // The hero used to restate the LIBRARY's size next to this. That numeral is
    // gone (#surface-headers-read-as-ai), and the honesty argument did not
    // depend on it: the section counts below name the free and locked halves,
    // and the upgrade wall names the remainder in the next breath.
    await expect(page.locator('.dgh-mark')).toHaveCount(0)
    const sections = page.locator('.pgl-section-head')
    await expect(sections.filter({ hasText: 'Brand systems' }).locator('.pgl-section-count'))
      .toHaveText(`${BRAND_LIBRARY_PALETTES.length} palettes`)
    await expect(sections.filter({ hasText: 'Curated collection' }).locator('.pgl-section-count'))
      .toHaveText(`${CURATED_LIBRARY_PALETTES.length} palettes`)
  })

  test('the Brand filter isolates brand systems and Curated excludes them', async ({ page }) => {
    watch(page, 'a subscriber filtering the library down to brand systems')
    await signIn(page, { plan: 'pro' })
    await go(page, '/discover/palettes')

    await pickCollection(page, 'Brand')
    await expect(page.locator(OPEN_TILE)).toHaveCount(BRAND_COUNT)
    await expect(page.locator('.vpt[data-kind="curated"]')).toHaveCount(0)
    // The design's heading for the Brand filter (App file, galHeading).
    await expect(page.locator('.drh-head h2')).toHaveText('Brand palettes')
    // The count line names the filter: "37 brand systems" (filterNoun), not "37 palettes".
    await expect(page.locator('.drh-head p')).toHaveText(`${BRAND_COUNT} brand systems`)

    await pickCollection(page, 'Curated')
    await expect(page.locator(OPEN_TILE)).toHaveCount(CURATED_COUNT)
    await expect(page.locator('.vpt[data-kind="brand"]')).toHaveCount(0)
    await expect(page.locator('.drh-head p')).toHaveText(`${CURATED_COUNT} curated palettes`)

    await pickCollection(page, 'All palettes')
    await expect(page.locator(OPEN_TILE)).toHaveCount(LIBRARY_PALETTES.length)
  })

  test('search reaches a brand by name, and no-results recovers', async ({ page }) => {
    watch(page, 'a subscriber searching the library for a specific brand')
    await signIn(page, { plan: 'pro' })
    await go(page, '/discover/palettes')

    const search = page.getByPlaceholder('Search palettes')
    await search.fill('Netflix')
    await expect(page.locator(OPEN_TILE)).toHaveCount(1)
    await expect(page.locator('.vpt-name')).toHaveText('Netflix')
    await expect(page.locator('.vpt-meta')).toHaveText(/^Brand system · \d+ colours?$/)

    // A hex from a brand palette finds it too. DERIVE the hex rather than
    // repeating it here: this test's subject is "search matches on hex", and a
    // literal pinned a brand colour as a side effect. It broke when Spotify's
    // green was corrected from the retired #1DB954 to #1ED760 — a true fix
    // failing an unrelated test. brandPalettes.js is the one source now.
    const spotify = BRAND_PALETTES.find((brand) => brand.id === 'spotify')
    await search.fill(spotify.colors[0])
    await expect(page.locator('.vpt-name')).toHaveText(spotify.name)

    await search.fill('zzzzz-not-a-palette')
    await expect(page.locator(OPEN_TILE)).toHaveCount(0)
    const empty = page.locator('.pgl-empty')
    await expect(empty).toBeVisible()
    await empty.getByRole('button', { name: 'Clear filters' }).click()
    await expect(page.locator(OPEN_TILE)).toHaveCount(LIBRARY_PALETTES.length)
  })

  test('a withheld brand system is withheld, not routed around', async ({ page }) => {
    // The old contract: a Pro brand rendered a full card whose only concession
    // was that its "Open" link pointed at the builder instead of carrying ?c=.
    // The colours were still on the page, still copyable from each stripe, and
    // still printed as text. Routing around a gate is not a gate.
    //
    // Run at the FREE rung, which is where "withheld" now means something: the
    // cap stops at ten curated palettes, so every brand system — paid or
    // free-flagged — is behind it, and the Brand filter legitimately empties
    // the grid rather than showing a shortened brand list.
    watch(page, 'a free account meeting the brand systems in the library')
    await signIn(page, { plan: 'free' })
    await go(page, '/discover/palettes')

    // An open palette still hands off straight to the builder with its colours
    // (now from the preview dialog's primary link, since the tile has no link of
    // its own), so "no deep link" below is a statement about the withheld rows and
    // not about a page that has stopped linking anywhere.
    await page.locator(OPEN_TILE).first().getByRole('button', { name: /^Preview / }).click()
    const preview = page.getByRole('dialog')
    await expect(preview.getByRole('link', { name: 'Open in Palette Builder' })).toHaveAttribute('href', /^\/create\/palette\?c=/)
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog')).toHaveCount(0)

    await pickCollection(page, 'Brand')
    await expect(page.locator(OPEN_TILE)).toHaveCount(0)
    // A locked stand-in offers nothing to press or follow.
    const fadeTiles = page.locator('[data-gate-fade] .vpt--locked')
    await expect.poll(() => fadeTiles.count(), { message: 'the gate draws locked stand-ins, so the checks below are not vacuous' }).toBeGreaterThan(0)
    await expect(page.locator('[data-gate-fade] a, [data-gate-fade] button')).toHaveCount(0)

    // No withheld brand has an open tile, a link or a colour anywhere — not the
    // paid ones, and not the free-flagged ones the cap has not reached.
    for (const brand of [PAID_BRANDS[0], FREE_BRANDS[0]]) {
      await expect(page.locator(OPEN_TILE).filter({ has: page.getByRole('heading', { name: brand.name, exact: true }) })).toHaveCount(0)
      for (const hex of brand.colors) {
        await expect(page.locator(`a[href*="${hex.replace('#', '')}"]`)).toHaveCount(0)
      }
    }

    // The colours of a locked stand-in are synthetic: none of a withheld brand's
    // own, in the markup of any tile on the page.
    const tilesHtml = async () => (await page.locator('.vpt').evaluateAll((els) => els.map((el) => el.outerHTML).join('\n'))).toLowerCase()
    for (const brand of [PAID_BRANDS[0], FREE_BRANDS[0]]) {
      const html = await tilesHtml()
      for (const hex of brand.colors) {
        for (const form of colourForms(hex)) expect(html, `${brand.name}'s ${hex} (${form}) is in a tile`).not.toContain(form)
      }
    }

    // And the search box is not a way round it. A withheld row is matched on its
    // public name only (the name is already on the page), so a name search may
    // find a locked stand-in, but it opens nothing; and a HEX search finds
    // nothing at all. The haystack indexes every palette's hex values, so
    // filtering the FULL library would let a visitor CONFIRM a locked brand's
    // colours by typing them — a disclosure dressed as a search.
    const search = page.getByPlaceholder('Search palettes')
    const paid = PAID_BRANDS[0]
    await search.fill(paid.name)
    await expect(page.locator(OPEN_TILE)).toHaveCount(0)
    await expect(page.locator('[data-gate-fade] a, [data-gate-fade] button')).toHaveCount(0)
    await search.fill(paid.colors[0])
    await expect(page.locator(OPEN_TILE)).toHaveCount(0)
    await expect(page.locator('.vpt'), 'a hex search must not surface a locked row').toHaveCount(0)
    await search.fill('')

    // What replaces them: the free account's gate over faded stand-in tiles,
    // naming the true remainder.
    await pickCollection(page, 'All palettes')
    const gate = page.locator('.geg[data-gate="free"]')
    await expect(gate).toHaveCount(1)
    // The remainder as a NUMBER: a substring check for "91" is satisfied by
    // "191" and by any other figure that happens to contain it.
    const remaining = LIBRARY_PALETTES.length - GALLERY_TIER_LIMITS.free
    expect((await gate.locator('.geg-h').innerText()).match(/\d+/g).map(Number))
      .toContain(remaining)
    const fade = gate.locator('[data-gate-fade]')
    expect(await fade.locator('.vpt--locked').count(), 'the gate has no faded tiles - the check below would be vacuous').toBeGreaterThan(0)
    const fadedHtml = (await fade.evaluate((el) => el.innerHTML)).toLowerCase()
    for (const brand of [PAID_BRANDS[0], FREE_BRANDS[0]]) {
      for (const hex of brand.colors) {
        for (const form of colourForms(hex)) expect(fadedHtml, `${brand.name}'s ${hex} (${form}) is in the faded tiles`).not.toContain(form)
      }
    }
  })
})

// The icon library is reachable from the Discover tab. The library itself did
// not move — it is still
// /create/icons, and #292/#306 had already dressed it in the shared Discover
// browse language — so what is pinned here is the REACH: a visitor who is on
// Discover, on a phone or a desktop, can get to it without going via Create.
test.describe('the Icon Library is reachable from Discover', () => {
  test('the Discover landing offers the Icon Library as a live card', async ({ page }) => {
    watch(page, 'designer on Discover looking for icons')
    await go(page, '/discover')

    // The Discover index draws each library as a door (`.surface-card`, a div)
    // whose title is the one link (`.surface-card--link`), so the href lives on
    // the link, not on the card.
    const door = page.locator('.surface-card', { hasText: 'Icon Library' }).first()
    await expect(door).toBeVisible()
    const card = door.locator('a.surface-card--link')
    // Live, not staged: a "Soon" badge here would be a dead end.
    await expect(door.locator('.soon-badge, .srf-soon')).toHaveCount(0)
    await expect(card).toHaveAttribute('href', '/create/icons')

    await card.click()
    await expect(page).toHaveURL(/\/create\/icons$/)
    await expect(page.getByRole('heading', { level: 1, name: 'Icon Library' })).toBeVisible()
  })

  test('the Discover menu lists it on a desktop and on a phone', async ({ page }) => {
    watch(page, 'designer opening the Discover tab from the nav')
    // ON /discover, NOT ON `/`. This drove the mega-menu from `/home`, and the
    // front door does not have one any more: `/` and `/home` both render
    // src/pages/Spectrum.jsx, which mounts `<PillNav variant="spectrum" />` —
    // SpectrumNav, a marketing pill with its own full-screen menu — instead of
    // the app header. So every `.pnav-*` selector below was asserting the app
    // header on the one page that deliberately does not have it. The app header
    // still renders unchanged on /discover, /learn and every /create/* route;
    // verified there before this was re-pointed. Same move, same reason, as
    // 43-mega-menu-contents in a66748a0.
    await go(page, '/discover')

    // Desktop: the Discover pill opens the mega-menu. Clicking, not hovering —
    // affordances must not depend on hover.
    await page.getByRole('button', { name: 'Discover menu', exact: true }).click()
    const desktopRow = page.locator('a[href="/create/icons"]', { hasText: 'Icon Library' }).first()
    await expect(desktopRow).toBeVisible()

    // Phone: there is no menu sheet to open on Discover any more. The Discover tab goes to /discover, and the
    // library is a card on that page.
    await page.setViewportSize({ width: 390, height: 844 })
    await go(page, '/create/palette')
    await page.locator('nav.pnav-tabs').getByRole('link', { name: 'Discover', exact: true }).click()
    await expect(page).toHaveURL(/\/discover$/)
    const sheetRow = page.locator('main a[href="/create/icons"]').first()
    await expect(sheetRow).toBeVisible()
    // A tap target, not a hover target: the title link stretches over its whole card, so a tap at the middle of
    // the card lands on the link and the card is at least 44px tall.
    const card = page.locator('.srf-door--ico')
    await card.scrollIntoViewIfNeeded()
    const box = await card.boundingBox()
    expect(box.height).toBeGreaterThanOrEqual(44)
    const lands = await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.closest('a')?.getAttribute('href'), { x: box.x + box.width / 2, y: box.y + box.height / 2 })
    expect(lands, 'a tap in the middle of the card hits the Icon Library link').toBe('/create/icons')
  })
})
