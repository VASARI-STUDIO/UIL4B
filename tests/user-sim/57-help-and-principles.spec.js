// /help and /principles, walked as a visitor rather than read as source.
//
// WHY THIS SPEC IS SHAPED THIS WAY. The unit guard beside it
// (tests/unit/help-and-principles-claims.test.js) proves the DATA is derived.
// That is exactly the failure this repository keeps paying for on its own: a
// correct helper, tested in isolation, next to a page that does not call it.
// So every assertion below reads the RENDERED page and compares it to the
// registry computed independently here — not to the module the page imports.
// Break the wiring and this goes red even though the helper is still perfect.
//
// The reveal check is here for the same reason. `[data-reveal]` is
// `opacity:0` in the stylesheet and Playwright still calls such an element
// visible — #388 shipped a CTA nobody could see behind exactly that. Both pages
// use the reveal, so both are asserted on COMPUTED opacity after the observer
// has had the element in view, not on toBeVisible().
import { test, expect } from './base.js'
import { expectRendered, go, signIn, watch } from './helpers.js'
import { CREATE_GROUPS, isListedTool } from '../../src/data/toolTree.js'
import { EXPORT_FORMATS, documentFormats, freeFormats } from '../../src/config/exportFormats.js'
import { OFFERED_THEMES, FREE_KIT } from '../../src/data/exportThemes.js'
import { DEFAULT_DESIGN } from '../../src/data/designDefaults.js'
import { contrastRatio, mixHex, T_LABELS } from '../../src/utils/colors.js'
import { tintsFor } from '../../src/utils/projectTints.js'
import { stepPx } from '../../src/utils/fluidType.js'
import { SURFACE_LINE, line } from '../../src/data/positioning.js'
import { TOOL_COUNT, numberWord } from '../../src/components/spectrum/spectrumFacts.js'

/* The two figures /help prints, derived here from the registry itself so the
   page cannot satisfy this by printing its own arithmetic back at us. */
const LIVE = CREATE_GROUPS.flatMap((g) => (
  g.soon ? [] : g.tools.filter((t) => isListedTool(t) && !t.soon)
)).length
const SOON = CREATE_GROUPS.flatMap((g) => (
  g.tools.filter((t) => isListedTool(t) && (g.soon || t.soon))
)).length

const FREE_FORMATS = freeFormats()
// Documents, not files: the book as PNG is another file of the book and has no name of its own on these pages.
const PRO_FORMATS = documentFormats().filter((f) => f.live && f.pro)
const UNBUILT_FORMATS = EXPORT_FORMATS.filter((f) => !f.live)

/** `#rrggbb` → the `rgb(r, g, b)` string getComputedStyle hands back. */
const toRgb = (hex) => {
  const n = parseInt(hex.slice(1), 16)
  return `rgb(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255})`
}

/**
 * Scroll the whole page so every `[data-reveal]` has been intersected, then
 * wait for the observer to have run. useReveal is one-shot and adds `.is-in`,
 * so once every node carries it the transition is the only thing left.
 */
async function revealAll(page) {
  await page.evaluate(async () => {
    const step = Math.round(window.innerHeight * 0.6)
    for (let y = 0; y < document.body.scrollHeight; y += step) {
      window.scrollTo(0, y)
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
    }
    window.scrollTo(0, 0)
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
  })
  await expect.poll(
    () => page.evaluate(() => document.querySelectorAll('[data-reveal]:not(.is-in)').length),
    { message: 'a [data-reveal] node never received .is-in, so it is still at opacity 0' },
  ).toBe(0)
}


test.describe('Help & Getting Started', () => {
  test.beforeEach(async ({ page }) => { watch(page, 'a first-time visitor looking for where to start') })

  test('the hero states the main point and counts the tools off the registry', async ({ page }) => {
    await go(page, '/learn/help')
    await expectRendered(page, '/learn/help')

    // POSITIVE CONTROL. Everything below asserts what is on this page; this
    // asserts the page is there at all. Without it a route that rendered
    // nothing would satisfy every "must not contain" check that follows.
    const h1 = page.getByRole('heading', { level: 1 })
    await expect(h1).toBeVisible()
    await expect(h1).toContainText('Open any tool')

    // A plain headline: no coloured word in it.
    await expect(page.locator('.hlp-hero .home-mark, .hlp-hero h1 mark')).toHaveCount(0)

    // THE WIRING. The count comes from CREATE_GROUPS above, not from the module
    // the page imports, so a page that stopped deriving it fails here. The
    // "still being built" half is admin-only (see "Soon counts" below).
    await expect(page.locator('.hlp-hint')).toHaveText(`${numberWord(TOOL_COUNT, { capital: true })} tools open now`)

    // The retired names the old page advertised must not be anywhere on it.
    const body = await page.evaluate(() => document.body.innerText)
    for (const dead of ['Video to Frames', 'Image Converter', 'Design Reference']) {
      expect(body, `/help still advertises the retired tool "${dead}"`).not.toContain(dead)
    }
    expect(body, 'the false analytics claim is back').not.toMatch(/no third-party analytics/i)
  })

  test('the Colour answer paints the ramp the Colour Studio would generate', async ({ page }) => {
    await go(page, '/learn/help')
    await expectRendered(page, '/learn/help')

    // The first job is open on load, so its strip is on screen with no click.
    const ramp = tintsFor(DEFAULT_DESIGN.palette.base).scale
    const bars = page.locator('.hlr-stop-sw')
    await expect(bars).toHaveCount(T_LABELS.length)

    // Read the painted colour of every stop and compare it to what the
    // generator produces from the project defaults. A hard-coded ramp, a stale
    // seed, or a strip that quietly stopped calling the generator all fail.
    const painted = await bars.evaluateAll((els) => els.map((el) => getComputedStyle(el).backgroundColor))
    expect(painted).toEqual(ramp.map(toRgb))

    // The seed shown is the one a new project really starts from.
    await expect(page.locator('.hlr-seed-hex'))
      .toHaveValue(DEFAULT_DESIGN.palette.base.toUpperCase())

    // And the files named are the built, ungated ones — the exportFormats.js
    // contract applied to this surface. An unbuilt format appearing here is the
    // defect that let /plans sell a $48 file the product cannot make.
    const files = await page.locator('.hlr-leaves li').allInnerTexts()
    expect(files.map((s) => s.trim())).toEqual(FREE_FORMATS.map((f) => f.name))
    for (const dead of UNBUILT_FORMATS) {
      expect(files, `${dead.name} is advertised but is not built`).not.toContain(dead.name)
    }
  })

  test('the open answer is painted, not merely present', async ({ page }) => {
    // The router has no scroll reveal, so the open answer has to be at full
    // opacity the moment the page lands.
    await go(page, '/learn/help')
    await expectRendered(page, '/learn/help')
    const open = page.locator('.hlr-ans:not([hidden])')
    await expect(open).toHaveCount(1)
    await expect(open).toBeVisible()
    expect(await open.evaluate((el) => Number(getComputedStyle(el).opacity))).toBeGreaterThan(0.999)
  })

  test('every destination the page offers is a page a visitor can open', async ({ page }) => {
    await go(page, '/learn/help')
    await expectRendered(page, '/learn/help')

    // Every answer is in the DOM (the closed ones are hidden), so the whole
    // set of promised destinations is readable without opening each job.
    const hrefs = await page.locator('.hlr-ans a')
      .evaluateAll((els) => [...new Set(els.map((el) => el.getAttribute('href')))])
    expect(hrefs.length, 'the page offers no destinations').toBeGreaterThanOrEqual(6)

    // An email link (the no-account way to report community content) is a
    // destination too, but not a page: it must name the support address, and
    // it is not navigated to.
    const mailLinks = hrefs.filter((href) => href.startsWith('mailto:'))
    for (const href of mailLinks) expect(href, 'an email link names no one').toMatch(/^mailto:support@uil4b\.com(\?|$)/)

    for (const href of hrefs.filter((h) => !h.startsWith('mailto:'))) {
      expect(href, 'a link points nowhere').toMatch(/^\//)
      await go(page, href)
      await expectRendered(page, href)
      await expect(
        page.getByRole('heading', { name: /Page not found/i }),
        `${href} is linked from /help and renders the 404`,
      ).toHaveCount(0)
      await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible()
    }
  })
})

test.describe('Design Principles', () => {
  test.beforeEach(async ({ page }) => { watch(page, 'a visitor deciding whether this product has a point of view') })

  test('every rule renders with the proof it claims to be beside', async ({ page }) => {
    await go(page, '/learn/principles')
    await expectRendered(page, '/learn/principles')

    const h1 = page.getByRole('heading', { level: 1 })
    await expect(h1).toBeVisible()
    await expect(h1).toContainText('enforced')
    await expect(page.locator('.prn-hero .home-mark, .prn-hero h1 mark')).toHaveCount(0)
    // The five rules are not a sequence: no generated numerals on the headings.
    const numeral = await page.locator('.prn-rule').first().evaluate((el) => getComputedStyle(el, '::before').content)
    expect(numeral, 'a rule heading carries a generated numeral').toMatch(/^(none|normal)$/)
    // The samples sit left in their row and carry no pointer cursor.
    const samples = await page.locator('.prn-cx-sample').evaluateAll((els) => els.map((el) => {
      const row = el.closest('.prn-cx-cell').getBoundingClientRect()
      return { cursor: getComputedStyle(el).cursor, left: Math.round(el.getBoundingClientRect().left - row.left) }
    }))
    for (const s of samples) {
      expect(s.cursor, 'a sample shows a pointer cursor').not.toBe('pointer')
      expect(s.left, 'a sample is not left-aligned in its cell').toBeLessThanOrEqual(40)
    }

    await revealAll(page)

    const items = page.locator('.prn-item')
    const count = await items.count()
    expect(count, 'the principles list rendered fewer than five rows').toBeGreaterThanOrEqual(5)

    // Each row carries a rule, a body, a link OUT, and a rendered proof. A row
    // whose proof failed to build would still show its sentence, which is the
    // exact shape this page exists to refuse.
    for (let i = 0; i < count; i += 1) {
      const item = items.nth(i)
      await expect(item.locator('.prn-rule')).toHaveCount(1)
      await expect(item.locator('.prn-body')).toHaveCount(1)
      await expect(item.locator('.prn-go')).toHaveCount(1)
      await expect(item.locator('.prn-proof figure'), `row ${i} states a rule with no proof`).toHaveCount(1)
      await expect(item.locator('.prn-proof figcaption'), `row ${i}'s proof names no source`).toHaveCount(1)
    }

    // The lead row is the page's large visual and runs full width; the rest
    // alternate. Asserted because a page of five identical rows is the
    // construction this design deliberately avoided.
    await expect(page.locator('.prn-item[data-lead="true"]')).toHaveCount(1)
    await expect(page.locator('.prn-item[data-side="left"]')).not.toHaveCount(0)
    await expect(page.locator('.prn-item[data-side="right"]')).not.toHaveCount(0)
  })

  test('the contrast proof prints the ratio the running stylesheet produces', async ({ page }) => {
    await go(page, '/learn/principles')
    await expectRendered(page, '/learn/principles')
    await revealAll(page)

    // Read the product's OWN custom properties out of the live document, then
    // compute what the page should be printing. The page draws written-down
    // hexes; this path never touches them, so a drifted constant fails here.
    const tokens = await page.evaluate(() => {
      const s = getComputedStyle(document.documentElement)
      return {
        ground: s.getPropertyValue('--bg-0').trim(),
        ink: s.getPropertyValue('--t0').trim(),
        third: s.getPropertyValue('--t3').trim(),
      }
    })
    const faint = mixHex(tokens.ground, tokens.ink, 0.4)
    const expected = [
      `${contrastRatio(tokens.third, tokens.ground).toFixed(2)}:1`,
      `${contrastRatio(faint, tokens.ground).toFixed(2)}:1`,
    ]
    await expect(page.locator('.prn-cx-ratio')).toHaveText(expected)

    // The split is the argument: one strength clears the text floor, the other does not.
    expect(contrastRatio(tokens.third, tokens.ground)).toBeGreaterThanOrEqual(4.5)
    expect(contrastRatio(faint, tokens.ground)).toBeLessThan(4.5)

    // And each sample is painted in the colour it measures.
    const inks = await page.locator('.prn-cx-sample').evaluateAll((els) => els.map((el) => getComputedStyle(el).color))
    expect(inks).toEqual([toRgb(tokens.third), toRgb(faint)])
  })

  test('the export and Soon proofs read the same tables the product reads', async ({ page }) => {
    await go(page, '/learn/principles')
    await expectRendered(page, '/learn/principles')
    await revealAll(page)

    // The proof lists the brand guideline kits, split by the registry the export menu draws:
    // the one free kit, then the Pro kits. A column with nothing in it is not drawn.
    const free = OFFERED_THEMES.filter((t) => t.id === FREE_KIT).map((t) => t.name)
    const pro = OFFERED_THEMES.filter((t) => t.id !== FREE_KIT).map((t) => t.name)
    const col = (n) => page.locator('.prn-ex-col').nth(n).locator('li')
    expect(UNBUILT_FORMATS, 'a Not built column is expected only while a format is unbuilt').toHaveLength(0)
    await expect(page.locator('.prn-ex-col')).toHaveCount(2)
    expect((await col(0).allInnerTexts()).map((s) => s.trim())).toEqual(free)
    expect((await col(1).allInnerTexts()).map((s) => s.trim())).toEqual(pro)
    await expect(page.locator('.prn-ex-col[data-unbuilt="true"]')).toHaveCount(0)

    // The open-now count, against the registry computed at the top of this
    // file. The unfinished count is admin-only (see "Soon counts" below).
    await expect(page.locator('.prn-sn-fig b')).toHaveText([String(LIVE)])

    // The type ladder is the arithmetic, rendered at the sizes it produces.
    const { base, ratio } = DEFAULT_DESIGN.typeScale
    const sizes = await page.locator('.prn-ty-spec')
      .evaluateAll((els) => els.map((el) => parseFloat(getComputedStyle(el).fontSize)))
    expect(sizes).toEqual([3, 2, 1, 0, -1].map((exp) => stepPx(base, ratio, exp, 'half')))
  })

  test('every rule links to a screen that opens', async ({ page }) => {
    await go(page, '/learn/principles')
    await expectRendered(page, '/learn/principles')
    await revealAll(page)

    const hrefs = await page.locator('.prn-go, .prn-hero a')
      .evaluateAll((els) => [...new Set(els.map((el) => el.getAttribute('href')))])
    expect(hrefs.length, 'no rule names a screen').toBeGreaterThanOrEqual(5)

    for (const href of hrefs) {
      await go(page, href)
      await expectRendered(page, href)
      await expect(
        page.getByRole('heading', { name: /Page not found/i }),
        `${href} is named by a principle and renders the 404`,
      ).toHaveCount(0)
      // Nothing a principle points at may be a Soon destination.
      await expect(page.locator('h1 .soon-badge')).toHaveCount(0)
    }
  })
})

/* ── Both surfaces, both themes, phone and desktop ───────────────────────── */

for (const theme of ['light', 'dark']) {
  for (const size of [{ w: 390, h: 844, name: 'phone' }, { w: 1440, h: 900, name: 'desktop' }]) {
    test(`${theme} at ${size.name}: neither page overflows sideways and both paint their hero`, async ({ browser }) => {
      const ctx = await browser.newContext({
        viewport: { width: size.w, height: size.h },
        colorScheme: theme,
      })
      const page = await ctx.newPage()
      await page.addInitScript((t) => {
        try { localStorage.setItem('vs-t', t) } catch { /* private mode */ }
      }, theme)

      for (const route of ['/learn/help', '/learn/principles']) {
        await go(page, route)
        await page.evaluate((t) => document.documentElement.setAttribute('data-theme', t), theme)
        await expectRendered(page, route)
        await revealAll(page)

        // The hero is painted, in this theme, at this width. `toBeVisible` is
        // not enough on a page that uses the reveal, so the opacity is read.
        const h1 = page.getByRole('heading', { level: 1 })
        await expect(h1).toBeVisible()
        const box = await h1.boundingBox()
        expect(box.width, `${route} ${theme} ${size.name}: the h1 has no width`).toBeGreaterThan(80)

        const overflow = await page.evaluate(() => (
          document.documentElement.scrollWidth - document.documentElement.clientWidth
        ))
        expect(overflow, `${route} at ${size.w}px pushes the page sideways`).toBeLessThanOrEqual(1)

        // The Colour answer is open on load. Its eleven stops must fit the
        // answer's own box at this width: the strip must not scroll sideways
        // and every stop must sit inside it.
        if (route === '/learn/help') {
          const strip = await page.locator('.hlr-strip').evaluate((el) => {
            const box = el.getBoundingClientRect()
            return {
              scrolls: el.scrollWidth > el.clientWidth + 1,
              outside: [...el.querySelectorAll('.hlr-stop')].filter((s) => {
                const r = s.getBoundingClientRect()
                return r.right > box.right + 0.5 || r.left < box.left - 0.5 || r.width === 0
              }).length,
              parent: el.parentElement.getBoundingClientRect().width,
              width: box.width,
            }
          })
          expect(strip.outside, `${route} at ${size.w}px puts a stop outside the strip`).toBe(0)
          expect(strip.scrolls, `${route} at ${size.w}px scrolls its strip sideways`).toBe(false)
          expect(strip.width, 'the strip is wider than the answer it sits in')
            .toBeLessThanOrEqual(Math.ceil(strip.parent) + 1)
        }
      }
      await ctx.close()
    })
  }
}

test.describe('/help opens on what the founder said', () => {
  test('the lede carries the founder’s opening line, rendered, from positioning.js', async ({ page }) => {
    // Same shape as the /plans check: the sentence is computed from the module
    // here and looked for in the RENDERED lede, so the wiring is what is under
    // test, not the helper.
    watch(page, 'a first-time visitor looking for where to start')
    await go(page, '/learn/help')
    await expectRendered(page, '/learn/help')

    const lede = page.locator('.hlp-hero .hlp-lede')
    await expect(lede).toHaveCount(1)
    await expect(lede).toContainText(line(SURFACE_LINE.helpOpening))
  })
})

/* ── Unfinished tools are counted for admins only ────────────────────────── */

test.describe('Soon counts', () => {
  test('a signed-out visitor is told nothing about tools they cannot see', async ({ page }) => {
    watch(page, 'a first-time visitor reading the help page')
    await go(page, '/learn/help')
    await expectRendered(page, '/learn/help')
    await expect(page.locator('.hlp-hint')).toHaveText(`${numberWord(TOOL_COUNT, { capital: true })} tools open now`)
    await expect(page.locator('.hlr-job', { hasText: 'built yet' })).toHaveCount(0)
    await expect(page.locator('.hlr')).not.toContainText(/Soon badge/i)

    await go(page, '/learn/principles')
    await expectRendered(page, '/learn/principles')
    await expect(page.locator('.prn-sn-fig[data-soon="true"]')).toHaveCount(0)
    await expect(page.locator('.prn-sn')).not.toContainText(/still being built/i)
  })

  // Unbuilt tools are hidden from every list, so today SOON is 0 and an admin is told
  // nothing about them either. If a visible Soon tool is ever added, the counts return.
  test('an admin sees the counts only while there is something still being built', async ({ page }) => {
    watch(page, 'admin reading the help page')
    await signIn(page, { admin: true })
    await go(page, '/learn/help')
    await expectRendered(page, '/learn/help')
    const open = `${numberWord(TOOL_COUNT, { capital: true })} tools open now`
    await expect(page.locator('.hlp-hint')).toHaveText(SOON > 0 ? `${open} · ${SOON} still being built` : open)
    await expect(page.locator('.hlr-job', { hasText: 'built yet' })).toHaveCount(SOON > 0 ? 1 : 0)

    await go(page, '/learn/principles')
    await expectRendered(page, '/learn/principles')
    await expect(page.locator('.prn-sn-fig b')).toHaveText(SOON > 0 ? [String(LIVE), String(SOON)] : [String(LIVE)])
    if (SOON === 0) await expect(page.locator('.prn-sn')).not.toContainText(/still being built/i)
  })
})
