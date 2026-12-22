// Target size on the Create tools — WCAG 2.5.8 (AA), 24x24 CSS px.
//
// `audit-coverage-not-run` swept target size at six widths on eighteen routes
// and recorded the result honestly: the sub-24px hits are real, but they are
// "almost all footer nav links at about 21x21 and inline swatch controls", so
// it was queued at POLISH weight rather than raised as its own P1. This spec
// is the part of that queue that sits INSIDE the Create tools, measured again
// on 2026-09-06 at all twenty widths from 320 to 1920.
//
// It covers three classes, and deliberately not a fourth:
//
//   1. THE CROSS-TOOL HANDOFF LINKS. Seven of them, 18.1–21.4px tall, and they
//      are how a person moves between tools — Tint → Palette, Type Scale →
//      Font Pair, Contrast → Tint, Gradient → Gradient Library. Four were the
//      same declaration copied to four places, so one rule fixes all seven.
//
//   2. THE PALETTE ADJUSTMENT SLIDERS. Hue / Saturation / Tone / Temperature
//      measured 154.7 x 14 at every width 820–1920 and 186.5 x 14 at 390. They
//      are the tool's fine adjustment and the thing a phone user drags.
//
//   3. THE LIBRARY SEARCH FIELD's hit area, which is a different fault wearing
//      the same number — see the test for why it needs a real click.
//
// NOT COVERED, and left deliberately: the app footer's links (~18–21.4px) and
// the nav's, which are the app shell and are being audited separately; and
// `.ggn-handle`, the 20x20 gradient stop handle, where growing the target
// changes how the gradient bar is dragged and is a design call rather than a
// defect fix.
import { test, expect } from './base.js'
import { go, watch, openGradientControls } from './helpers.js'

const MIN = 24

const settle = async (page) => {
  await page.waitForLoadState('networkidle', { timeout: 5000 }).catch(() => {})
  // Settle by geometry stability across frames, never by a stopwatch.
  await page.evaluate(async () => {
    let prev = ''
    let stable = 0
    for (let i = 0; i < 90 && stable < 4; i += 1) {
      const cur = `${document.documentElement.scrollHeight}:${document.body.scrollWidth}`
      if (cur === prev) stable += 1
      else { stable = 0; prev = cur }
      await new Promise((r) => requestAnimationFrame(r))
    }
  })
}

// route -> the handoff link on it, and the words a person reads.
const HANDOFF = [
  // /create/tint is not listed: its
  // drawn screen has no cross-tool links, and its back button is the shared
  // toolbar's (see 100-tool-toolbar-one-row).
  // Type Scale and Font Pair are not listed: on the 1440 toolbar the type-tools
  // switcher (Gallery, Pair, Scale) is the way between the three, and its links
  // are measured in the next block.
  ['/create/font-gallery', '.fg-pair-link', 'Build a font pair'],
  // '/create/contrast' is not listed: its drawn screen has no
  // cross-tool links (the Create menu carries them), so the link is gone.
  // '/create/gradient' is not listed: its header link to the library is gone
  // (the Explore panel is the one way in).
]

test.describe('cross-tool handoff links meet the 24px target floor', () => {
  for (const [route, selector, words] of HANDOFF) {
    test(`${selector} on ${route} — "${words}"`, async ({ page }) => {
      watch(page, 'a designer moving from one Create tool to the next')
      await page.setViewportSize({ width: 1440, height: 900 })
      await go(page, route)
      const link = page.locator(selector).first()
      await expect(link).toBeVisible()
      await settle(page)

      // POSITIVE CONTROL. A height assertion on a locator that matched nothing
      // would pass vacuously, so prove the link is really there and really is
      // the one a person would read.
      const text = (await link.textContent()).replace(/\s+/g, ' ').trim()
      expect(text, `${selector} should read like a handoff to another tool`).toContain(words)

      const box = await link.boundingBox()
      expect(box, `${selector} has no box`).not.toBeNull()
      expect(
        Math.round(box.height * 10) / 10,
        `${selector} is ${box.height.toFixed(1)}px tall — WCAG 2.5.8 asks ${MIN}px`,
      ).toBeGreaterThanOrEqual(MIN)
    })
  }
})

// The way between the three type tools is the switcher on the toolbar. Its
// links are 36px tall with a 4px-per-side extension of the hit area, so the
// target is measured the way a finger meets it: how far above and below the
// link a point still lands on it.
//
// MUTATION: drop the `::after` extension from `.ttn-link` in type-tools-nav.css
// and the 44px check goes red at 36px; drop a link from the switcher and the
// count goes red.
const TOUCH_TARGET = 44

const SWITCHER = [
  ['/create/font-gallery', 'Gallery'],
  ['/create/font-pair', 'Pair'],
  ['/create/type-scale', 'Scale'],
]

test.describe('the type-tools switcher meets the 44px target on all three tools', () => {
  for (const [route, here] of SWITCHER) {
    test(`Gallery, Pair and Scale on ${route}`, async ({ page }) => {
      watch(page, 'a designer moving between the type tools')
      await page.setViewportSize({ width: 1440, height: 900 })
      await go(page, route)
      const links = page.locator('[data-tool-toolbar] nav[aria-label="Type tools"] .ttn-link')
      await expect(links, 'the switcher holds Gallery, Pair and Scale').toHaveCount(3)
      await expect(links.nth(0)).toHaveAccessibleName(/^Font Gallery/)
      await expect(links.nth(1)).toHaveAccessibleName(/^Font Pair/)
      await expect(links.nth(2)).toHaveAccessibleName(/^Type Scale/)
      // POSITIVE CONTROL: the tool being shown is the one marked as the page.
      const current = await links.evaluateAll((els) => els.map((el) => el.getAttribute('aria-current')))
      expect(current, `${here} is the current link on ${route}`).toEqual(['Gallery', 'Pair', 'Scale'].map((n) => (n === here ? 'page' : null)))
      await settle(page)

      for (let i = 0; i < 3; i += 1) {
        const link = links.nth(i)
        await expect(link).toBeVisible()
        const box = await link.boundingBox()
        expect(box, `link ${i} has no box`).not.toBeNull()
        expect(Math.round(box.height * 10) / 10, `link ${i} is ${box.height.toFixed(1)}px tall — WCAG 2.5.8 asks ${MIN}px`).toBeGreaterThanOrEqual(MIN)
        const reach = await link.evaluate((el) => {
          const r = el.getBoundingClientRect()
          const x = r.left + r.width / 2
          const hits = (y) => { const t = document.elementFromPoint(x, y); return !!t && el.contains(t) }
          const centre = r.top + r.height / 2
          let up = centre
          let down = centre
          while (hits(up - 0.5) && centre - up < 40) up -= 0.5
          while (hits(down + 0.5) && down - centre < 40) down += 0.5
          return { height: down - up }
        })
        expect(reach.height, `link ${i}: a finger lands on it over ${reach.height}px of height, ${TOUCH_TARGET} asked`).toBeGreaterThanOrEqual(TOUCH_TARGET - 0.5)
      }
    })
  }
})

test.describe('Palette Builder adjustment sliders are draggable on a phone', () => {
  // MUTATION: put `height:14px` back on `.tl-slider input[type="range"]` in
  // tool-layout.css and all four go red at 14px.
  const SLIDERS = [
    ['#plb-h', 'Hue'],
    ['#plb-s', 'Saturation'],
    ['#plb-b', 'Lightness'],
    ['#plb-temp', 'Temperature'],
  ]

  // The Adjust bar shows one slider at a time on a phone, the one a pill picks
  // (Hue to begin with), so each slider is measured once its pill is chosen, and
  // the pills are held to the same floor.
  test('all four are at least 24px tall at 390px', async ({ page }) => {
    watch(page, 'a designer nudging a palette one-handed on a phone')
    await page.setViewportSize({ width: 390, height: 844 })
    await go(page, '/create/palette')
    await expect(page.locator('#plb-h')).toBeVisible()
    await settle(page)

    const short = []
    const pills = page.getByRole('group', { name: 'Adjustment to show' })
    for (const [selector, label] of SLIDERS) {
      await pills.getByRole('button', { name: label }).click()
      const el = page.locator(selector)
      await expect(el).toBeVisible()
      const pill = await pills.getByRole('button', { name: label }).boundingBox()
      if (pill.height < MIN) short.push(`${label} pill: ${pill.height.toFixed(1)}px`)
      // POSITIVE CONTROL: it is the range input the label names, not a wrapper.
      await expect(el).toHaveAttribute('type', 'range')
      const box = await el.boundingBox()
      expect(box, `${selector} (${label}) has no box`).not.toBeNull()
      expect(box.width, `${selector} should span the row`).toBeGreaterThan(80)
      if (box.height < MIN) short.push(`${label} (${selector}): ${box.height.toFixed(1)}px`)
    }
    expect(short, `sliders under the ${MIN}px target floor:\n  ${short.join('\n  ')}`).toEqual([])
  })
})

test.describe('the small in-page controls that actually do something', () => {
  // Three controls that act on a click and were 3, 4 and 9px short. Measured
  // signed out across 320-1920 before the fix:
  //   button.plb-hex      67.5 x 21   the hex on a palette swatch; copies it
  //   button.snapv-value    56 x 23   the number beside a slider; click to type
  //   button.ggn-copy     28.5 x 15   copies the gradient's CSS
  //
  // MUTATION: drop min-height:24px from either rule and the matching case goes
  // red at its measured height above.
  const CASES = [
    ['/create/palette', '.plb-hex', 'the hex on a swatch'],
    // Not listed: '.snapv-value — the value beside a slider'. The drawn
    // Adjust bar's value is a readout (D:1043), not a click-to-type control,
    // so it is no longer a target; its alignment is held below.
    ['/create/gradient', '.grd-copy', 'the code well Copy button'],
    ['/create/gradient', '.grd-wheel', 'the angle wheel'],
    ['/create/gradient', '.grd-angle-input', 'the angle number field'],
  ]

  for (const [route, selector, human] of CASES) {
    test(`${selector} on ${route} — ${human}`, async ({ page }) => {
      watch(page, 'someone copying a value out of a tool on a phone')
      await page.setViewportSize({ width: 390, height: 844 })
      await go(page, route)
      // On a phone the angle wheel and its field sit behind "Angle and interpolation".
      if (route === '/create/gradient' && selector.startsWith('.grd-') && selector !== '.grd-copy') {
        await page.getByRole('button', { name: 'Angle and interpolation' }).click()
      }
      // The code well is in the Controls sheet on a phone.
      if (selector === '.grd-copy') await openGradientControls(page)
      const el = page.locator(selector).first()
      await expect(el).toBeVisible()
      await settle(page)

      // POSITIVE CONTROL. These are the opposite case to `.stc-sc-link` and
      // `.stc-sc-ghost`, which are specimen elements with tabIndex={-1} and no
      // handler and are deliberately NOT held to this floor. So prove this one
      // is really reachable before asserting it is really big enough.
      const reachable = await el.evaluate((node) => node.tabIndex >= 0 && !node.disabled)
      expect(reachable, `${selector} should be a control a person can reach`).toBe(true)

      const box = await el.boundingBox()
      expect(box, `${selector} has no box`).not.toBeNull()
      expect(
        Math.round(box.height * 10) / 10,
        `${selector} is ${box.height.toFixed(1)}px tall — WCAG 2.5.8 asks ${MIN}px`,
      ).toBeGreaterThanOrEqual(MIN)
    })
  }

  test('the slider value keeps its right edge after being made taller', async ({ page }) => {
    // The value sits in a fixed 34px column of the slider's grid, and
    // `text-align:right` is what keeps the digits flush to its right edge: set
    // it to `center` and every number drifts into the middle of the column.
    //
    // ASSERTED AT 390px, AND ONLY THERE, because that is the only width where
    // "a column of digits" exists: below 720px the bar shows one slider at a time,
    // so each field's value is measured in turn (its pill is chosen first) and the
    // four must end on one right edge. From 720px the four sit side by side and
    // having four different right edges is correct.
    await page.setViewportSize({ width: 390, height: 844 })
    await go(page, '/create/palette')
    await expect(page.locator('.plb-adjust .plb-adjust-one .tl-slider.is-chosen .tl-slider-v')).toBeVisible()
    await settle(page)

    // MEASURE THE TEXT, NOT THE BOX. The box is a fixed 34px and never moves,
    // so `text-align:center` would re-centre every number while leaving
    // every bounding rect identical — an assertion on the element's own rect
    // CANNOT FAIL for the thing this test exists to defend. The first draft did
    // exactly that, and the mutation proved it: re-centring the values left the
    // test green. A Range over the text node reports where the digits actually
    // sit.
    const readValue = () => page.evaluate(() => {
      const v = document.querySelector('.plb-adjust .plb-adjust-one .tl-slider.is-chosen .tl-slider-v')
      const box = v.getBoundingClientRect()
      // Hue's degree sign hangs past the column on purpose (.plb-deg), so
      // measure up to the end of the digits, not the end of the element.
      const range = document.createRange()
      range.selectNodeContents(v)
      const deg = v.querySelector('.plb-deg')
      if (deg) range.setEndBefore(deg)
      const text = range.getBoundingClientRect()
      return {
        right: Math.round(text.right),
        // how far the digits stop short of the box's right edge
        inset: Math.round(box.right - text.right),
      }
    })
    const vals = []
    for (const name of ['Hue', 'Saturation', 'Lightness', 'Temperature']) {
      await page.getByRole('group', { name: 'Adjustment to show' }).getByRole('button', { name }).click()
      vals.push(await readValue())
    }
    expect(vals.length, 'the four adjustment sliders each have a value').toBe(4)
    expect(
      new Set(vals.map((v) => v.right)).size,
      `the digits no longer share a right edge: ${vals.map((v) => v.right).join(', ')}`,
    ).toBe(1)
    // And they are flush right inside their box, not floating in the middle of
    // it. The box has no padding, so the digits should touch its right edge;
    // anything past ~8px means the text has been re-centred.
    for (const v of vals) {
      expect(
        v.inset,
        `the value sits ${v.inset}px in from its own right edge — it has been re-centred`,
      ).toBeLessThanOrEqual(8)
    }
  })
})

test.describe('the library search field accepts a click anywhere in it', () => {
  // THIS ONE CANNOT BE A HEIGHT ASSERTION, which is why it clicks.
  //
  // `.lbry-search` is a plain <div> with `min-height:46px`, NOT a <label>, so
  // it forwards nothing to the input inside it. With the flex default
  // (`align-items:center`) the input sat at its own 18px content height in the
  // middle of that 46px field and the 14px above and below it was dead.
  // MEASURED before the fix on /create/font-gallery at 1440: wrapper 360x46,
  // input 306x18, and a real click 4px inside the wrapper's top edge left
  // `document.activeElement` on `main.rail-content`. The field LOOKS 46px tall
  // and accepted a click in the middle 18px only.
  //
  // A bounding-box assertion on the wrapper would have passed the whole time —
  // it was always 46px. Only a click can tell the two apart.
  //
  // MUTATION: drop `align-self:stretch` from `.lbry-search input` and the
  // top and bottom clicks go red while the middle one stays green.
  for (const route of ['/create/font-gallery', '/create/icons']) {
    test(`clicking near the top and bottom edges focuses the input on ${route}`, async ({ page }) => {
      watch(page, 'someone tapping a search field to filter a library')
      await page.setViewportSize({ width: 1440, height: 900 })
      await go(page, route)
      const field = page.locator('.lbry-search').first()
      await expect(field).toBeVisible()
      await settle(page)

      const geom = await page.evaluate(() => {
        const wrap = document.querySelector('.lbry-search')
        const input = wrap.querySelector('input')
        const rw = wrap.getBoundingClientRect()
        const ri = input.getBoundingClientRect()
        return {
          wrapTop: rw.top, wrapHeight: rw.height,
          inputCentreX: ri.left + ri.width / 2, inputHeight: ri.height,
        }
      })

      // POSITIVE CONTROL: the field really is the tall control it looks like,
      // so a passing click cannot come from a collapsed 0px box.
      // The Gallery's search is a toolbar control at 1440 (36px, like the pills
      // beside it); the icon library's is a page search (44px).
      const fullHeight = route === '/create/font-gallery' ? 36 : 40
      expect(geom.wrapHeight, 'the search field should be its full height').toBeGreaterThanOrEqual(fullHeight)

      const missed = []
      for (const dy of [3, 8, geom.wrapHeight - 8, geom.wrapHeight - 3]) {
        await page.evaluate(() => document.activeElement?.blur())
        await page.mouse.click(Math.round(geom.inputCentreX), Math.round(geom.wrapTop + dy))
        const focused = await page.evaluate(() => document.activeElement?.tagName)
        if (focused !== 'INPUT') missed.push(`${Math.round(dy)}px from the top focused <${focused}>`)
      }
      expect(
        missed,
        `the search field ignored a click inside its own box:\n  ${missed.join('\n  ')}`,
      ).toEqual([])
    })
  }
})
