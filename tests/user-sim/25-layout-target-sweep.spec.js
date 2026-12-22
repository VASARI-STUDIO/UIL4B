// The defect sweep — layout checks from two QA audits.
//
// The responsive audit (M1, M6, N1–N8) and the mobile audit (S3, S4, S5, S10,
// and S16 above 768px). Homepage-scoped findings are not covered here.
//
// ─────────────────────────────────────────────────────────────────────────────
// WHY EVERY ASSERTION HERE IS RENDERED GEOMETRY
// ─────────────────────────────────────────────────────────────────────────────
// The faults in these audits are invisible to the DOM. A swatch row collapsed
// to 24px still contains all seven of its buttons, with correct accessible
// names, at their full 32x32 CSS size — they simply sit on top of each other, so
// `elementFromPoint` at the centre of "Lock PRIMARY" returns `.plb-name`. A
// truncated font name still reports the whole string in `textContent`. A chip
// row that has scrolled its last option 1160px out of view still has the option
// in the tree. So nothing below counts nodes or reads text: it measures boxes,
// hit-tests points, and compares a label's own DOM Range against the box that is
// supposed to contain it.
//
// Real device metrics (`isMobile` + `hasTouch`) are used for the phone
// viewports, because a desktop Chromium narrowed to 390px still reports
// `hover: hover` and hides this whole class of defect.
import { test, expect } from './base.js'
import { go, restingScrollY, signIn, watch, chooseIconPack, chooseIconFacet, openGradientControls } from './helpers.js'
import { openTypeScalePreview } from './type-scale-view.js'
import { openRoles } from './semantic-stage.js'
import { GALLERY_GRADIENTS } from '../../api/_lib/library/gradientGallery.js'

const IOS_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1'
const IPAD_UA = 'Mozilla/5.0 (iPad; CPU OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1'

// EVERY CREATE PATH BELOW IS A `/create/*` URL, and that is not cosmetic. The
// Create tools moved (/emoji → /create/emoji, /color/palette →
// /create/palette, and 22 more — src/data/legacyRoutes.js has the table) and
// every retired URL gets a 301. Playwright FOLLOWS a redirect, so a test on an
// old URL would pass while exercising the redirect rather than the route, and
// nothing in the run would say so. A route that has to be redirected to before it can be
// measured is not the route the test claims to cover, and the day one of those
// 301s is dropped the test would start measuring a 404 shell instead.

/**
 * Wait until the page is geometrically settled, rather than for a fixed number
 * of milliseconds.
 *
 * This was `waitForTimeout(400)` on every iteration. Measured per phase, that
 * was ~405ms of a 580–930ms iteration — over half the cost of this whole file —
 * and it was never the right condition anyway. What every assertion here
 * depends on is the WEB FONTS having resolved: all of them measure a box whose
 * width is a function of the face rendering it, which is the entire subject of
 * N1, N3 and M6. A blind sleep neither guarantees that nor stretches when the
 * machine is slow, which is the wrong behaviour in both directions.
 * `document.fonts.ready` is the thing itself, and it measured 22–143ms.
 *
 * Two rounds, not one: a face first REQUESTED by the layout that round one
 * settled would otherwise be measured mid-swap. The paired frames let the
 * layout each swap triggers land before anything is read.
 */
async function settle(page) {
  await page.evaluate(async () => {
    for (let round = 0; round < 2; round++) {
      await document.fonts.ready
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
    }
  })
}

// ─────────────────────────────────────────────────────────────────────────────
// TIMEOUT BUDGETS
// ─────────────────────────────────────────────────────────────────────────────
// Playwright's 30s default (playwright.config.js) is a budget for a test that
// opens ONE page. Nothing in this file opens one page as a rule: the cheapest
// test here opens one, the dearest opens twelve, and every open is a fresh
// `browser.newContext()` with real device metrics, a navigation, a lazy route
// chunk and a render. Measured on this machine a warm iteration costs 0.58–0.93s
// and a cold route chunk 2.0s; on a contended CI runner the same iteration cost
// roughly four times that. Three tests here hit exactly 30.000s on CI while
// passing in 10s locally. That is not an assertion failing — it is a
// single-load budget being applied to a twelve-load test.
//
// So the budget is DERIVED from how many pages the test actually opens, off the
// very arrays that drive its own loops. Adding a width or a surface raises the
// budget in the same edit, which is the property a hand-tuned number does not
// have, and it is what stops this being "the timeout somebody nudges up every
// time CI trips".
//
// Headroom, not permission to be slow. The per-iteration cost is held down by
// `settle()` above; a test that blows even this budget is hung, not busy.
const LOAD_BUDGET_MS = 6000
const budget = (loads) => test.setTimeout(15000 + loads * LOAD_BUDGET_MS)

/**
 * Open `path` at an exact viewport under real touch device metrics.
 * `waitFor` is a selector that must be attached before the measurement runs —
 * a fixed sleep is not allowed to be the thing that decides whether the element
 * exists, which is a trap this suite has already been caught by once.
 */
async function open(browser, width, height, path, waitFor, { touch = true, as = null } = {}) {
  const tablet = width >= 700
  const ctx = await browser.newContext({
    viewport: { width, height },
    ...(touch ? { deviceScaleFactor: tablet ? 2 : 3, isMobile: true, hasTouch: true, userAgent: tablet ? IPAD_UA : IOS_UA } : {}),
  })
  const page = await ctx.newPage()
  watch(page, `defect sweep ${width}x${height} ${path}`)
  // `as` exists for the three galleries that meter by account. It must run
  // BEFORE the navigation — signIn() installs init scripts, so a page that has
  // already loaded is signed in for nobody. Every caller that does not pass it
  // is unchanged and browses signed out, which is what most of this file is
  // about.
  if (as) await signIn(page, as)
  // One Tap is not stubbed here. It is stubbed for the whole suite in base.js,
  // on the context, so it covers this hand-built one too. A per-page stub would
  // race it: a page route takes precedence over a context route, so the
  // per-spec stub would be the silent winner. One place; see base.js.
  await go(page, path)
  await page.waitForLoadState('load').catch(() => {})
  if (waitFor) await page.locator(waitFor).first().waitFor({ state: 'attached', timeout: 15000 })
  await settle(page)
  // Landed on the route it asked for, not on a redirect's destination. This is
  // the guard for the staleness above: without it a retired path in the table
  // keeps passing, silently, on whatever the 301 sends it to.
  expect(new URL(page.url()).pathname.replace(/\/$/, '') || '/', `${path} did not answer for itself — it redirected to ${new URL(page.url()).pathname}`).toBe(path.split('#')[0])
  return { ctx, page }
}

// ─────────────────────────────────────────────────────────────────────────────
// /info accordion regions have an accessible name
// ─────────────────────────────────────────────────────────────────────────────
// Each panel's `aria-labelledby` named the panel's OWN id, so the region was
// labelled by itself and computed no accessible name — a screen-reader user
// opening one heard "region" and nothing that said which of the twelve it was.
//
// The assertion goes through the ROLE and NAME, resolved by the browser's own
// ARIA computation on the rendered page, rather than by reading the attribute
// back. Reading the attribute would have passed on the broken build: it was
// present, well-formed, and pointed at an element that genuinely existed.

test('/info · every accordion panel is a region with its section name', async ({ browser }) => {
  budget(1)
  const { ctx, page } = await open(browser, 1280, 900, '/info', '.ic-acc-head', { touch: false })

  const headings = await page.locator('.ic-acc-title').allInnerTexts()
  expect(headings.length, 'expected the /info accordion sections').toBeGreaterThan(5)

  // A region labelled by its own id resolves to no name, so this count is 0 on
  // the broken build and equals the number of panels once it is fixed.
  const named = []
  const unnamed = []
  for (const title of headings) {
    const region = page.getByRole('region', { name: title, exact: true })
    if (await region.count() > 0) named.push(title)
    else unnamed.push(title)
  }

  // And the name must not be the panel's own body text leaking in as a fallback.
  const selfLabelled = await page.evaluate(() =>
    [...document.querySelectorAll('.ic-acc-body')]
      .filter((el) => el.getAttribute('aria-labelledby') === el.id)
      .map((el) => el.id))

  await ctx.close()
  // Name first: it is the property that matters, and it is the one a future
  // wrong-but-not-self-referential id would break.
  expect(unnamed, `accordion panels with no accessible region name: ${unnamed.join(', ')}`).toEqual([])
  expect(selfLabelled, `panels labelled by their own id: ${selfLabelled.join(', ')}`).toEqual([])
  expect(named.length).toBe(headings.length)
})

// ─────────────────────────────────────────────────────────────────────────────
// S16 above 768px · the half the phone test does not cover
// ─────────────────────────────────────────────────────────────────────────────
// 24-mobile-overhaul.spec.js pins the phone half of S16 (≤768px). This is the
// rest: from 769px upward, being wider than a phone is not enough on its
// own, because specimens can still be cut (3 to 5 of the 9, showing 31–59% of
// the string).
//
// Measured on BOTH axes for the same reason the phone test does: the fault
// clips horizontally, a line clamp would clip vertically, and a width-only
// check calls the second one clean. The assertion is the fraction of the string
// that renders.
//
// 1024x768 is in the list and is the worst case — worse than 769 — because the
// two-column grid arrives at 981px and takes 340px back. This test asserts the
// specimen is whole whatever width the grid gives it, so it does not depend on
// the grid's column widths.

const TSC_WIDE = [[769, 900], [800, 600], [834, 1194], [844, 390], [900, 900], [980, 900], [1024, 768], [1180, 820], [1280, 900], [1440, 900]]

test('S16 · no Type Scale preview text is cut above 768px either', async ({ browser }) => {
  budget(TSC_WIDE.length)
  const damage = []
  for (const [w, h] of TSC_WIDE) {
    const { ctx, page } = await open(browser, w, h, '/create/type-scale', '.tsc-output', { touch: w < 1000 })
    // The specimens are in the preview dialog's scenes; check each scene.
    const dialog = await openTypeScalePreview(page)
    await expect(dialog.locator('.tsd-t').first()).toBeAttached()
    const tabs = dialog.getByRole('tab')
    const sceneCount = Math.max(1, await tabs.count())
    const r = { rows: 0, hidden: [] }
    for (let i = 0; i < sceneCount; i += 1) {
      if (await tabs.count()) await tabs.nth(i).click()
      await expect(dialog.locator('.tsd-t').first()).toBeAttached()
      const part = await page.evaluate(() => {
      const rows = [...document.querySelectorAll('.tsd-t')]
      const hidden = []
      for (const el of rows) {
        // Wrapped text is fine; what is not is a line cut off sideways, or a box that hides its own overflow.
        const cs = getComputedStyle(el)
        const vScale = cs.overflowY !== 'visible' && el.scrollHeight > el.clientHeight + 1 ? el.scrollHeight / el.clientHeight : 1
        const needs = el.scrollWidth * vScale
        const gets = el.clientWidth
        if (needs > gets + 1) {
          hidden.push(`${getComputedStyle(el).fontSize}: ${Math.round((gets / needs) * 100)}% shown (${gets} of ${Math.round(needs)}px)`)
        }
      }
      return { rows: rows.length, hidden }
      })
      r.rows += part.rows
      r.hidden.push(...part.hidden)
    }
    await ctx.close()
    expect(r.rows, `${w}x${h}: expected the preview text blocks`).toBeGreaterThanOrEqual(4)
    if (r.hidden.length) damage.push(`${w}x${h}: ${r.hidden.length} of ${r.rows} preview blocks cut — ${r.hidden.slice(0, 2).join(', ')}`)
  }
  expect(damage, damage.join('\n')).toEqual([])
})

// ─────────────────────────────────────────────────────────────────────────────
// S3 / S4 · chip rows that were scrollers with no affordance
// ─────────────────────────────────────────────────────────────────────────────
// One shape recurs across this stylesheet: a row of options turned into
// `overflow-x:auto` with the scrollbar suppressed, which under touch emulation
// paints nothing at all to say it scrolls. S1, S2 and S8 are the same shape and
// are fixed by wrapping.
//
// Counting chips in the DOM proves nothing — they were all present the whole
// time. What is asserted is how many sit inside their own container's box.
//
// The route list is wider than the audit's, on purpose: S4 only records the
// Emoji Library, but the defect is a property of a SHARED filter row, and every
// surface that mounts one has it. /create/icons (4 of 7 off at 320px) and
// /discover/prompts (3 of 6) were never written down.
//
// ─────────────────────────────────────────────────────────────────────────────
// WHY THIS TEST CARRIES A SELECTOR PER SURFACE
// ─────────────────────────────────────────────────────────────────────────────
// A single hard-coded `.pl-chips` / `.pl-chip` pair would match nothing on a
// surface built on the shared Library components: /discover/gradients renders
// `.lbry-filters` / `.lbry-filter` and no `.pl-chips` at all.
//
// Two idioms are live, so the table names each surface's own container and item
// classes rather than assuming one shape for all of them.
//
// THE ROW AND ITEM COUNTS ARE BOTH ASSERTED, and that is deliberate:
//
//   - `rows` is the guard against the failure that produced this repair. A
//     selector that matches NOTHING measures nothing, reports no damage, and
//     passes. Asserting how many containers the selector found turns that into a
//     red test with a message that says which surface changed shape.
//   - `items` is the total across all of them, because a surface can mount more
//     than one filter group — /discover/gradients mounts two (mood, then type),
//     and the old single-row `expected` could not describe that. A total plus
//     "no row is empty" pins both the sum and the split, where a per-row
//     expectation would have to be re-derived every time an option is added.
//
// The item selector also has to exclude the tray's own furniture:
// `.lbry-filter-ind` is a decorative sliding indicator and `.lbry-filter-dot` is
// a colour swatch inside a button. Neither is a chip. Neither carries the
// `lbry-filter` class token, so `.lbry-filter` already excludes them — and the
// `items` total is what would catch it if a future rename folded one back in.

// [path, container selector, item selector, rows, items across all rows]
const CHIP_WIDTHS = [320, 390, 768, 1180]

// The shared Library tray no longer renders inline across the whole of that
// list. Between 641 and 980px it collapses to a trigger plus a menu — the band
// that previously had no layout of its own and wrapped the toolbar to three and
// four rows (see `.lbry-search` in global.css and LibraryFilterGroup.jsx).
//
// 768 is inside that band, so the tray widths drop it and the collapsed form is
// measured at 768 and 834 by the test below instead. The MEASUREMENT is the
// same one either way — every option inside its own container's box, and that
// container not quietly a horizontal scroller — asked of whichever form is
// actually on screen. Dropping 768 from one list without asking the question
// somewhere else would have been a coverage hole disguised as a green run.
const TRAY_WIDTHS = [320, 390, 1180]
const COLLAPSED_WIDTHS = [768, 834]

// The original `.pl-chips` idiom — one wrapping row of outlined pills — no
// longer has a browse consumer. /create/emoji, /create/icons and the Prompt
// Library all use the shared Library tray. Every browse surface is in
// FILTER_TRAYS below, asked the same question through the shared selectors.
//
// `.pl-chip` itself is still live OUTSIDE this suite's scope (BoxShadow presets,
// Projects folders, the AI prompt and alt-text pickers, ColorStudio's
// named-library switch). None of them is a browse filter row, which is what
// this block measures, so none of them belongs in it.

// The shared Library segmented tray, which is the filter row on the browse
// surfaces. /discover/gradients mounts TWO trays — 8 mood options and
// 4 type options — so it is the surface the single-row shape could not describe.
// /discover/palettes is here for the reason the list above is
// wider than the audit: the tray is shared CSS, and a fix measured on one
// consumer has already been shown to leave another broken.
//
// [path, box, item, expandedRows, expandedChips, onlyWidths, collapsedTriggers]
//
// The last field exists because a surface's EXPANDED tray count and its
// COLLAPSED trigger count are not always the same number. It defaults to
// `expandedRows`.
const FILTER_TRAYS = [
  // ONE expanded tray — Type, 4 chips. Mood (8 options) is a
  // labelled menu at every width, as on palettes below and for the same
  // measured reason: beside the type tray it wrapped the sticky toolbar to
  // two rows (122px) at 1024. Two triggers in the collapsed band.
  ['/discover/gradients', '.lbry-filters', '.lbry-filter', 1, 4, null, 2],
  // TWO GROUPS, with two different shapes on purpose.
  // Collection (All palettes / Curated / Brand) is the page's primary split and
  // stays a visible segmented row — that is the one expanded tray with 3 chips
  // measured here. Mood is a nine-value facet and is a labelled menu at EVERY
  // width, so it contributes a trigger and no chip row: nine chips took the
  // sticky toolbar to 314px at 320px wide and wrapped it to two rows at 1280.
  // The two together are the two triggers the collapsed test below counts.
  ['/discover/palettes', '.lbry-filters', '.lbry-filter', 1, 3, null, 2],
  // The two Create libraries, which match the galleries. Emoji
  // carries the widest tray in the app — 12 categories — which is what makes it
  // the surface any tray regression shows up on first.
  // EMOJI IS MEASURED NARROW ONLY, and that is a statement about the fix rather
  // than an exemption. Its tray wants 1478px — twelve categories each carrying a
  // glyph, a label and a count — so it needs 1928px of toolbar row before it
  // fits beside a capped search field and the skin-tone control. No desktop
  // anyone has offers that, so the tray collapses to its trigger wherever it
  // does not fit. Wrapping would take the toolbar to 213px against 68px on the
  // icon tab: a 145px jump on a tab switch, on one page. At 1180px there is no
  // expanded tray to measure and the surface is asserted in the collapsed test
  // below instead.
  //
  // THERE IS NO EXPANDED TRAY AT ANY WIDTH, which is why this row names zero
  // rows, zero chips and no widths at all. Showing the chips as a full-width
  // column stack below 641 would be the defect rather than the baseline:
  // twelve chips wrap to SEVEN rows at 320 and six at 390, take the toolbar to
  // 414px — 49% of an 844px phone — and put ZERO emoji on the first screen at
  // 320, 360, 390 and 430. An emoji library showing no emoji.
  //
  // So this surface makes the same decision as `/discover/palettes` mood
  // nine rows above, for the same reason and with a larger facet: twelve values
  // is a labelled menu at EVERY width. It contributes a trigger and no chip
  // row, so the expanded measurement has nothing to measure and the collapsed
  // test below owns the surface — `collapsedTriggers` is stated explicitly
  // because it can no longer default to the (now zero) group count.
  //
  // Coverage: 87-tools-breakpoints asserts this trigger, its
  // `aria-haspopup`/`aria-expanded` contract and the absence of the tray at all
  // ten breakpoints in both themes, and hit-tests every option in the open menu.
  ['/create/emoji', '.lbry-filters', '.lbry-filter', 0, 0, [], 1],
  // /create/icons is not in this table: its toolbar is the bubble bar (`.ibub`), which has no `.lbry-filters`
  // tray and no collapsed triggers. Its band behaviour (More at tablet width, the Filters sheet on a phone,
  // one row, whole controls) is held by 106-icon-library-ground-and-toolbar.
  // /discover/prompts is not in this table any more. Its list state has its own
  // toolbar (`.pl-toolbar`: category chips, then Sort and Access as segmented
  // radios, behind a Filters button on a phone), not the shared Library tray, so
  // these selectors would match nothing. The same questions — one line, nothing
  // outside its box, nothing lost behind the collapse — are asked of it by the
  // Prompt Library toolbar tests below, with its own selectors.
]

// chipRowDamage() lived here: it measured trays that were ALLOWED to wrap,
// which is the layout the no-wrap rule below retired. Its question is asked
// of the new layout by the test that follows.

// ── S4, REWRITTEN FOR THE NO-WRAP RULE ─────────────────
// Toolbars never wrap, on any width, desktop included. When controls don't
// fit, they collapse into a menu or sheet. So the old
// question — does every chip sit inside a tray that is allowed to wrap onto
// more lines? — is now the defect itself. What is asked instead, of every
// library surface at a phone and a desktop width:
//
//   · the toolbar's main row is ONE line: everything on it shares a top;
//   · every chip in an on-screen tray shares one line too, and sits inside
//     its tray — except the phone's quick row (`.lbry-toolbar-quick`), the one
//     container that is SUPPOSED to scroll sideways (one scrollable chip row
//     plus a filter sheet);
//   · the page itself never scrolls sideways;
//   · and whatever left the row is still reachable: a phone has a Filters
//     control whenever it has a group that is not on the quick row.
// Font Gallery is on the shared tool toolbar now; 100-tool-toolbar-one-row holds it.
// /discover/prompts has its own toolbar and its own test, right after this one.
const NO_WRAP_SURFACES = ['/discover/gradients', '/discover/palettes', '/create/emoji', '/create/icons']
const NO_WRAP_WIDTHS = [320, 390, 1024, 1180, 1440]

test('S4 · no Library toolbar wraps, at any width, and nothing it hides is lost', async ({ browser }) => {
  budget(NO_WRAP_SURFACES.length * NO_WRAP_WIDTHS.length)
  const damage = []
  for (const path of NO_WRAP_SURFACES) {
    for (const w of NO_WRAP_WIDTHS) {
      const barSel = path === '/create/icons' ? '.ibub' : '.lbry-toolbar'
      const { ctx, page } = await open(browser, w, 900, path, barSel, { touch: w < 800 })
      // Let the toolbar settle: it measures itself on fonts.ready and on every
      // resize, and steps down a stage at a time.
      await page.evaluate(() => document.fonts.ready.catch(() => {}))
      await page.waitForTimeout(250)
      const r = await page.evaluate((barSel) => {
        const vis = (e) => e && e.offsetParent !== null
        const bar = [...document.querySelectorAll(barSel)].find(vis)
        if (!bar) return null
        // The Icon Library's bubble bar holds its controls as direct children; the others use a row.
        const bubble = barSel === '.ibub'
        const row = bubble ? bar : bar.querySelector(':scope > .lbry-toolbar-row')
        // The Palette Library's phone toolbar (<= 640px) is two deliberate rows: the search field alone on
        // the first, the collection switch, Filters and Create sharing the second. The rule is that the
        // CONTROLS share a line, so the search is taken out of that count and checked to sit above them.
        const twoRow = location.pathname === '/discover/palettes' && window.innerWidth <= 640
        const centre = (e) => Math.round(e.getBoundingClientRect().top + e.getBoundingClientRect().height / 2)
        const tops = [...row.children].filter(vis).filter((e) => !(twoRow && e.classList.contains('lbry-search'))).map(centre)
        const quickEl = twoRow ? bar.querySelector(':scope > .lbry-toolbar-quick') : null
        if (quickEl && vis(quickEl)) tops.push(centre(quickEl))
        const searchEl = twoRow ? row.querySelector(':scope > .lbry-search') : null
        const searchAbove = !twoRow || (!!searchEl && vis(searchEl) && tops.every((t) => t > searchEl.getBoundingClientRect().bottom - 1))
        const trays = [...bar.querySelectorAll('.lbry-filters')].filter(vis).map((t) => {
          const quick = !!t.closest('.lbry-toolbar-quick')
          const tb = t.getBoundingClientRect()
          const chips = [...t.querySelectorAll('.lbry-filter')].map((c) => c.getBoundingClientRect())
          return {
            name: t.getAttribute('aria-label'),
            quick,
            chips: chips.length,
            lines: new Set(chips.map((c) => Math.round(c.top))).size,
            outside: quick ? 0 : chips.filter((c) => c.right > tb.right + 0.5 || c.left < tb.left - 0.5).length,
          }
        })
        return {
          rowLines: new Set(tops).size,
          searchAbove,
          trays,
          filtersBtn: bubble ? [...bar.querySelectorAll('.ibub-chip')].some((c) => /^Filters/.test(c.textContent.trim())) : !!bar.querySelector('.lbry-filtersbtn'),
          stage: bubble ? null : bar.dataset.stage,
          overflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth,
          pastBar: bubble ? [...bar.children].filter(vis).filter((c) => { const b = c.getBoundingClientRect(); const bb = bar.getBoundingClientRect(); return b.right > bb.right + 0.5 || b.left < bb.left - 0.5 }).length : 0,
        }
      }, barSel)
      await ctx.close()
      if (!r) { damage.push(`${path} @${w}px: no toolbar rendered`); continue }
      if (r.rowLines !== 1) damage.push(`${path} @${w}px: the toolbar row wraps onto ${r.rowLines} lines (stage ${r.stage})`)
      if (!r.searchAbove) damage.push(`${path} @${w}px: the search field is not on its own row above the controls`)
      for (const t of r.trays) {
        if (!t.chips) damage.push(`${path} @${w}px: tray “${t.name}” is empty`)
        if (t.lines > 1) damage.push(`${path} @${w}px: tray “${t.name}” wraps onto ${t.lines} lines`)
        if (t.outside) damage.push(`${path} @${w}px: ${t.outside} chip(s) outside tray “${t.name}”`)
      }
      if (r.pastBar) damage.push(`${path} @${w}px: ${r.pastBar} control(s) outside the bubble bar`)
      if (r.overflowX > 1) damage.push(`${path} @${w}px: the page scrolls sideways by ${r.overflowX}px`)
      if (path === '/create/icons') { if (w < 641 && !r.filtersBtn) damage.push(`${path} @${w}px: a phone bubble bar has no Filters control`) }
      else if (w < 641 && r.stage !== '2' && r.stage !== '3') damage.push(`${path} @${w}px: a phone toolbar at stage ${r.stage} — its groups should be behind Filters`)
    }
  }
  expect(damage, damage.join('\n')).toEqual([])
})

// THE PROMPT LIBRARY'S OWN TOOLBAR (`.pl-toolbar`), the same questions.
//
// It has two states. On the overview it is the search field alone. In the list
// (`#all`) it adds Category chips, then Sort and Access as segmented radios; at
// 640px and below those three groups sit behind a "Filters" button that opens
// them inline. Asked of it at a phone, a tablet and two desktops:
//
//   · the toolbar's main row is ONE line (the search field and, on a phone,
//     the Filters button share a top);
//   · on a phone the groups are CLOSED until Filters is pressed, and pressing
//     it makes every option reachable: nothing the collapse hides is lost;
//   · the options on screen all sit inside the toolbar's box;
//   · on a desktop the Category chips share one line, and Sort and Access share
//     one;
//   · the page never scrolls sideways.
//
// 11 options is the count the page renders today: All + 5 categories, Popular /
// Newest, Any / Free / Pro. The number is asserted so a selector that matches
// nothing cannot pass.
const PROMPT_WIDTHS = [320, 390, 1024, 1440]
const PROMPT_OPTIONS = 11

async function promptToolbar(page) {
  return page.evaluate(() => {
    const vis = (e) => e && e.offsetParent !== null && e.getBoundingClientRect().width > 0
    const bar = document.querySelector('.pl-toolbar')
    const bb = bar.getBoundingClientRect()
    const mainRow = [...bar.querySelectorAll('.pl-tb-search input[type="search"], .pl-filters-btn')].filter(vis)
      .map((e) => Math.round(e.getBoundingClientRect().top + e.getBoundingClientRect().height / 2))
    const opts = [...bar.querySelectorAll('.pl-tb-body input[type="radio"]')].filter(vis)
    const lines = (sel) => new Set([...bar.querySelectorAll(sel)].filter(vis).map((e) => Math.round(e.getBoundingClientRect().top))).size
    return {
      mainLines: new Set(mainRow).size,
      filtersBtn: vis(bar.querySelector('.pl-filters-btn')),
      expanded: bar.querySelector('.pl-filters-btn')?.getAttribute('aria-expanded') ?? null,
      bodyShown: vis(bar.querySelector('.pl-tb-body')),
      options: opts.length,
      outside: opts.filter((o) => { const b = o.getBoundingClientRect(); return b.right > bb.right + 0.5 || b.left < bb.left - 0.5 }).length,
      catLines: lines('.pl-tb-cat input[type="radio"]'),
      sortAccessLines: lines('.pl-tb-sortacc input[type="radio"]'),
      overflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    }
  })
}

// parked: only an admin can open /discover/prompts, so these pages are opened signed in as one.
test('S4 · the Prompt Library toolbar is one line at any width, and the Filters button loses nothing', async ({ browser }) => {
  budget(PROMPT_WIDTHS.length * 2)
  const damage = []
  for (const w of PROMPT_WIDTHS) {
    const phone = w <= 640
    // The overview: the search field alone, one line, no groups yet.
    {
      const { ctx, page } = await open(browser, w, 900, '/discover/prompts', '.pl-toolbar', { touch: phone, as: { admin: true } })
      const r = await promptToolbar(page)
      await ctx.close()
      if (r.mainLines !== 1) damage.push(`overview @${w}px: the toolbar row is ${r.mainLines} lines`)
      if (r.options || r.filtersBtn) damage.push(`overview @${w}px: the overview shows filter controls (${r.options} options, Filters button ${r.filtersBtn})`)
      if (r.overflowX > 1) damage.push(`overview @${w}px: the page scrolls sideways by ${r.overflowX}px`)
    }
    // The list: the three groups.
    {
      const { ctx, page } = await open(browser, w, 900, '/discover/prompts#all', '.pl-toolbar', { touch: phone, as: { admin: true } })
      let r = await promptToolbar(page)
      if (r.mainLines !== 1) damage.push(`list @${w}px: the toolbar row is ${r.mainLines} lines`)
      if (phone) {
        if (!r.filtersBtn) damage.push(`list @${w}px: a phone has no Filters button`)
        if (r.expanded !== 'false') damage.push(`list @${w}px: Filters starts ${r.expanded === 'true' ? 'open' : 'without aria-expanded'}`)
        if (r.bodyShown || r.options) damage.push(`list @${w}px: the groups are on screen before Filters is pressed (${r.options} options)`)
        await page.locator('.pl-filters-btn').click()
        r = await promptToolbar(page)
        if (r.expanded !== 'true') damage.push(`list @${w}px: Filters did not report that it opened`)
        if (r.options !== PROMPT_OPTIONS) damage.push(`list @${w}px: opening Filters shows ${r.options} of ${PROMPT_OPTIONS} options — something was lost behind the collapse`)
        if (r.mainLines !== 1) damage.push(`list @${w}px: opening Filters broke the toolbar row onto ${r.mainLines} lines`)
      } else {
        if (r.filtersBtn) damage.push(`list @${w}px: a ${w}px screen shows a Filters button it does not need`)
        if (r.options !== PROMPT_OPTIONS) damage.push(`list @${w}px: ${r.options} of ${PROMPT_OPTIONS} options are on screen`)
        if (r.catLines !== 1) damage.push(`list @${w}px: the Category chips wrap onto ${r.catLines} lines`)
        if (r.sortAccessLines !== 1) damage.push(`list @${w}px: Sort and Access are on ${r.sortAccessLines} lines`)
      }
      if (r.outside) damage.push(`list @${w}px: ${r.outside} option(s) outside the toolbar`)
      if (r.overflowX > 1) damage.push(`list @${w}px: the page scrolls sideways by ${r.overflowX}px`)
      await ctx.close()
    }
  }
  expect(damage, damage.join('\n')).toEqual([])
})

// THE TAB SWITCH, measured as one number.
//
// /create/icons and /create/emoji mount the same component and toggle `hidden`,
// so a difference in toolbar height is one page moving under the cursor (68px
// against 213px at 1440 when the tray wraps). The tray collapsing when it does not
// fit is what removes the difference, so this asserts the OUTCOME (the two
// toolbars agree) rather than the mechanism, and separately that the collapse
// did not simply throw the options away.
test('S4 · the Icon and Emoji toolbars are the same height on a desktop, and the emoji categories survive the collapse', async ({ browser }) => {
  budget(2)
  const heights = {}
  for (const path of ['/create/icons', '/create/emoji']) {
    // A FINE POINTER, unlike the rest of this block. This is the standard
    // desktop case, and under coarse-pointer metrics
    // the two tabs legitimately differ by 4px: @media(pointer:coarse) floors
    // .lbry-filter at the WCAG 44px target, which makes the icon tray 50px tall
    // against the 46px collapsed trigger on the emoji side. That is the touch
    // floor doing its job, not the defect, and asserting it away would mean
    // either loosening this threshold until it stopped measuring anything or
    // shrinking a touch target to make a test pass.
    const barSel = path === '/create/icons' ? '.ibub' : '.lbry-toolbar'
    const { ctx, page } = await open(browser, 1440, 900, path, barSel, { touch: false })
    // POLL UNTIL IT SETTLES. The tray re-measures itself on document.fonts.ready
    // — the option widths move when the UI font swaps in — so a single read can
    // catch the toolbar mid-reflow and report a height no user ever sees. Read
    // 72px that way once while the settled value was 68px.
    heights[path] = await page.evaluate(async (barSel) => {
      const read = () => {
        const t = [...document.querySelectorAll(barSel)].find((x) => x.offsetParent !== null)
        return t ? Math.round(t.getBoundingClientRect().height) : null
      }
      await document.fonts.ready.catch(() => {})
      let last = read()
      for (let i = 0; i < 40; i++) {
        await new Promise((r) => setTimeout(r, 100))
        const next = read()
        if (next === last) return next
        last = next
      }
      return last
    }, barSel)
    if (path === '/create/emoji') {
      // The collapse is only an improvement if the options are still reachable.
      const trigger = page.locator('.lbry-filtertrig').first()
      await trigger.click()
      const menu = page.locator('.lbry-filtermenu')
      await menu.waitFor({ state: 'visible' })
      const options = await menu.locator('.lbry-filter').count()
      expect(options, 'the collapsed emoji menu must still carry all 12 categories').toBe(12)
    }
    await ctx.close()
  }
  expect(
    Math.abs(heights['/create/icons'] - heights['/create/emoji']),
    `the two tabs of one page render toolbars of ${heights['/create/icons']}px and ${heights['/create/emoji']}px, so switching tabs moves the page`,
  ).toBeLessThanOrEqual(2)
})

// The same question, asked of the collapsed form, at the two widths inside the
// band. Three things have to hold for the collapse to be an improvement rather
// than a place to hide the options:
//
//   1. Every group is still represented — one trigger each, no group silently
//      dropped. This is the `rows` guard from the tray test: a selector that
//      matches nothing measures nothing and passes.
//   2. The trigger SAYS what the group is filtering by. A collapsed group with
//      no visible selection has hidden state rather than saved space, which is
//      the known failure mode of this pattern.
//   3. Opening it puts every option inside the menu's own box, and the menu is
//      not a horizontal scroller. That is the S4 measurement verbatim — the
//      collapse is only worth doing if it does not reintroduce the defect one
//      level down.
test('S4 · in the 641–980 band each Library filter collapses to a trigger that names its selection, and every option is inside the menu', async ({ browser }) => {
  budget(FILTER_TRAYS.length * COLLAPSED_WIDTHS.length)
  const damage = []
  for (const [path, , , groups, , , collapsedTriggers] of FILTER_TRAYS) {
    // A surface whose groups do not all have an expanded form states its
    // trigger count explicitly; everywhere else the two numbers agree.
    const expectedTriggers = collapsedTriggers ?? groups
    for (const w of COLLAPSED_WIDTHS) {
      // Wait on the TOOLBAR, not on the trigger. Waiting on the thing under
      // test turns "the collapse did not happen" into a 15s timeout with no
      // message; waiting on its container lets the count assertion below say
      // what was expected and what was found.
      const { ctx, page } = await open(browser, w, 900, path, '.lbry-toolbar', { touch: true })

      const triggers = page.locator('.lbry-filtertrig')
      const found = await triggers.count()
      if (found !== expectedTriggers) {
        damage.push(`${path} @${w}px: expected ${expectedTriggers} collapsed filter trigger(s), found ${found}`)
        await ctx.close()
        continue
      }

      for (let i = 0; i < found; i++) {
        const trigger = triggers.nth(i)
        // Read the two parts SEPARATELY. `textContent` runs the group name and
        // the selection together with no separator ("MoodAll"), so any check on
        // the concatenated string is really a check on the CSS that spaces
        // them. What has to be true is that both parts exist and say different
        // things — a trigger showing only its group name is the hidden-state
        // failure this pattern is judged on.
        const parts = await trigger.evaluate((el) => ({
          key: el.querySelector('.lbry-filtertrig-k')?.textContent?.trim() || '',
          value: el.querySelector('.lbry-filtertrig-v')?.textContent?.trim() || '',
        }))
        if (!parts.key) damage.push(`${path} @${w}px: trigger ${i} does not name its group`)
        if (!parts.value) damage.push(`${path} @${w}px: trigger ${i} names the group ("${parts.key}") but not its selection`)
        if (parts.key && parts.key === parts.value) {
          damage.push(`${path} @${w}px: trigger ${i} repeats "${parts.key}" instead of reporting a selection`)
        }
        await trigger.click()
        const menu = page.locator('.lbry-filtermenu')
        await menu.waitFor({ state: 'visible' })
        const r = await page.evaluate(() => {
          const m = document.querySelector('.lbry-filtermenu')
          const mb = m.getBoundingClientRect()
          const opts = [...m.querySelectorAll('.lbry-filter')]
          return {
            options: opts.length,
            outside: opts.filter((o) => {
              const b = o.getBoundingClientRect()
              return b.right > mb.right + 0.5 || b.left < mb.left - 0.5
            }).length,
            hScroll: m.scrollWidth > m.clientWidth + 1,
            inViewport: mb.left >= -0.5 && mb.right <= window.innerWidth + 0.5,
          }
        })
        if (!r.options) damage.push(`${path} @${w}px: trigger ${i} opened a menu with no options in it`)
        if (r.outside) damage.push(`${path} @${w}px: ${r.outside} of ${r.options} options outside the menu box`)
        if (r.hScroll) damage.push(`${path} @${w}px: the collapsed menu is a horizontal scroller`)
        if (!r.inViewport) damage.push(`${path} @${w}px: the collapsed menu hangs off the viewport edge`)
        await page.keyboard.press('Escape')
        await menu.waitFor({ state: 'detached' })
      }
      await ctx.close()
    }
  }
  expect(damage, damage.join('\n')).toEqual([])
})

const STC_WIDTHS = [320, 360, 390, 430, 480, 560, 768]

// The rebuilt page (PR #1193, SPEC sections 2 and 4.3) has no ramps and no per-role row of seven
// preset pills. A role is a block in the rail: its name, a colour well, a hex field, ONE row of
// hue chips (Success, Warning and Error three each, Information four) and a More menu whose
// Source group lists Apple, Material, Tailwind and Custom. What S3 held (nothing of a role spills
// out of that role's own row, and no row becomes a sideways scroller) is held for the block. On
// a phone a role is an accordion row with one open at a time, so each is opened in turn.
//
// MUTATION: give `.stc-hues` `flex-wrap: nowrap; overflow-x: auto` in semantic-color.css, or
// drop a chip from HUE_CHIPS in components/semantic/config.js, and this goes red.
const ROLE_HUES = [
  ['Green', 'Teal', 'Emerald'],
  ['Amber', 'Orange', 'Yellow'],
  ['Red', 'Rose', 'Pink'],
  ['Blue', 'Purple', 'Sky', 'Indigo'],
]
const ROLE_LABELS = ['Success', 'Warning', 'Error', 'Information']

test('S3 · every Semantic Colour role, hue chip and Source entry is inside its own block', async ({ browser }) => {
  budget(STC_WIDTHS.length)
  const damage = []
  for (const w of STC_WIDTHS) {
    const { ctx, page } = await open(browser, w, 900, '/create/semantic-color', '.stc-start', { touch: w < 800 })
    await openRoles(page) // a phone keeps the role rail in the Roles sheet
    const blocks = page.locator('.stc-rb')
    expect(await blocks.count(), `${w}px: expected one block per role`).toBe(4)
    for (let i = 0; i < 4; i++) {
      const block = blocks.nth(i)
      const toggle = block.locator('.stc-rb-toggle')
      if (await toggle.count()) {
        if ((await toggle.getAttribute('aria-expanded')) !== 'true') await toggle.click()
        await expect(toggle).toHaveAttribute('aria-expanded', 'true')
      }
      const r = await block.evaluate((row) => {
        const rb = row.getBoundingClientRect()
        let outside = 0, total = 0, scrollers = row.scrollWidth > row.clientWidth + 1 ? 1 : 0
        for (const el of row.querySelectorAll('.stc-hues, .stc-hue, .stc-hex, .stc-well--pick, .stc-icon-btn, .stc-chips-list')) {
          total++
          const b = el.getBoundingClientRect()
          if (b.right > rb.right + 0.5 || b.left < rb.left - 0.5) outside++
        }
        for (const group of row.querySelectorAll('.stc-hues, .stc-chips-list')) {
          if (group.scrollWidth > group.clientWidth + 1) scrollers++
        }
        return {
          outside, total, scrollers,
          groups: row.querySelectorAll('.stc-hues').length,
          chips: [...row.querySelectorAll('.stc-hues .stc-hue')].map((c) => c.textContent.trim()),
        }
      })
      expect(r.groups, `${w}px: ${ROLE_LABELS[i]} has one hue chip group`).toBe(1)
      expect(r.chips, `${w}px: ${ROLE_LABELS[i]} lists its hue chips`).toEqual(ROLE_HUES[i])
      if (r.outside) damage.push(`${w}px: ${r.outside} of ${r.total} ${ROLE_LABELS[i]} controls outside its block`)
      if (r.scrollers) damage.push(`${w}px: ${ROLE_LABELS[i]} has ${r.scrollers} horizontal scroller(s)`)
    }

    // The Source list (Apple, Material, Tailwind, Custom) moved into each role's More menu; it
    // opens inside the viewport and lists all four (Information's, the role left open on a phone).
    await page.getByRole('button', { name: 'More options for Information' }).click()
    const source = page.getByRole('group', { name: 'Source' })
    await expect(source).toBeVisible()
    const menu = await source.evaluate((group) => {
      const items = [...group.querySelectorAll('button')]
      return {
        names: items.map((b) => b.textContent.trim()),
        outside: items.filter((b) => { const r2 = b.getBoundingClientRect(); return r2.left < -0.5 || r2.right > window.innerWidth + 0.5 }).length,
      }
    })
    expect(menu.names, `${w}px: the Source entries`).toEqual(['Apple', 'Material', 'Tailwind', 'Custom'])
    if (menu.outside) damage.push(`${w}px: ${menu.outside} Source entries outside the viewport`)
    await ctx.close()
  }
  expect(damage, damage.join('\n')).toEqual([])
})

// ─────────────────────────────────────────────────────────────────────────────
// S5 · the feedback FAB on a short viewport
// ─────────────────────────────────────────────────────────────────────────────
// READ THIS BEFORE STRENGTHENING THIS TEST. The obvious assertion — "the FAB
// occludes nothing at the initial scroll position" — is one this fix does not
// deliver and CANNOT deliver, and asserting it would just be a red test.
//
// Sweeping /discover/prompts at 844px wide from 900px tall down to 360, the
// count of occluded controls goes 0,0,0,0,0,0,1,1,0,0,0,0,0,0,3,3,3,0: present
// at 530–500, gone at 480–430, back at 420–390, gone again at 360. It tracks
// where the page happens to lay controls out at that particular height, not the
// height itself. A `position:fixed` element over scrolling content covers
// whatever is beneath it; there is no threshold that makes that untrue.
//
// So the two properties worth pinning are the ones that are actually true and
// actually matter: the compact form fires on the axis that was missing, and
// nothing is ever PERMANENTLY covered.

const FAB_SHORT = [[844, 390], [932, 430], [844, 420], [844, 500]]
// The label returns at 1440 and up; 768-1439 is the 44x44 icon-only pill (SET-03).
const FAB_ROOMY = [[1440, 900], [1920, 1080]]
const FAB_ICON_ONLY = [[1366, 600], [1280, 720]]

async function fabState(page) {
  return page.evaluate(() => {
    const fab = document.querySelector('.global-feedback-btn')
    if (!fab) return null
    const r = fab.getBoundingClientRect()
    const label = fab.querySelector('span')
    return {
      w: Math.round(r.width), h: Math.round(r.height),
      compact: label ? getComputedStyle(label).display === 'none' : false,
    }
  })
}

test('S5 · the feedback FAB compacts on a short viewport and keeps its label on a roomy one', async ({ browser }) => {
  budget(FAB_SHORT.length + FAB_ROOMY.length + FAB_ICON_ONLY.length + 1)
  const damage = []
  // On a touch screen the FAB is not drawn at all (feedback lives in the menus),
  // so the compact form is a mouse-and-short-window case.
  for (const [w, h] of FAB_SHORT) {
    const { ctx, page } = await open(browser, w, h, '/discover/palettes', '.lbry-toolbar', { touch: false })
    const f = await fabState(page)
    await ctx.close()
    expect(f, `${w}x${h}: no feedback FAB`).not.toBeNull()
    if (!f.compact) damage.push(`${w}x${h}: FAB still carries its label at ${f.w}x${f.h} on a short viewport`)
    // Shrinking it must not push it under the 2.5.8 floor.
    if (f.w < 24 || f.h < 24) damage.push(`${w}x${h}: compact FAB is ${f.w}x${f.h}, under the 24px floor`)
  }
  for (const [w, h] of FAB_ROOMY) {
    const { ctx, page } = await open(browser, w, h, '/discover/palettes', '.lbry-toolbar', { touch: false })
    const f = await fabState(page)
    await ctx.close()
    if (f.compact) damage.push(`${w}x${h}: FAB dropped its label on a viewport with room for it`)
  }
  for (const [w, h] of FAB_ICON_ONLY) {
    const { ctx, page } = await open(browser, w, h, '/discover/palettes', '.lbry-toolbar', { touch: false })
    const f = await fabState(page)
    await ctx.close()
    if (!f.compact) damage.push(`${w}x${h}: FAB still carries its label below 1440`)
    if (f.w !== 44 || f.h !== 44) damage.push(`${w}x${h}: icon-only FAB is ${f.w}x${f.h}, not 44x44`)
  }
  {
    const { ctx, page } = await open(browser, 844, 390, '/discover/palettes', '.lbry-toolbar')
    const f = await fabState(page)
    await ctx.close()
    if (f && (f.w || f.h)) damage.push(`844x390 touch: the FAB is drawn (${f.w}x${f.h}) where the menus carry feedback`)
  }
  expect(damage, damage.join('\n')).toEqual([])
})

const FAB_COVER = [
  // Waits on the toolbar, not a chip: in the 641–980 band the trays collapse
  // to triggers, so no `.lbry-filter` is rendered at some of these shapes.
  ['/discover/prompts', '.pl-toolbar', [...FAB_SHORT, [390, 844]]],
]

// parked: only an admin can open /discover/prompts, so these pages are opened signed in as one.
test('S5 / S10 · the FAB never permanently covers a control', async ({ browser }) => {
  budget(FAB_COVER.reduce((n, [, , shapes]) => n + shapes.length, 0))
  const damage = []
  for (const [path, waitFor, shapes] of FAB_COVER) {
    for (const [w, h] of shapes) {
      const { ctx, page } = await open(browser, w, h, path, waitFor, { as: { admin: true } })
      await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight))
      // Every rectangle below is read from a live layout, so the page has to
      // have stopped moving first. 500ms was a guess at how long that takes.
      await restingScrollY(page, `${path} at ${w}x${h}, scrolled to the bottom`)
      const covered = await page.evaluate(() => {
        const fab = document.querySelector('.global-feedback-btn')
        const out = []
        for (const el of document.querySelectorAll('a[href], button, input, select, textarea')) {
          if (el === fab || fab.contains(el)) continue
          const s = getComputedStyle(el)
          if (s.display === 'none' || s.visibility === 'hidden') continue
          const r = el.getBoundingClientRect()
          if (r.width === 0 || r.height === 0) continue
          // Every sampled point blocked = no way to press it here.
          let blocked = 0
          for (const f of [0.2, 0.5, 0.8]) {
            const top = document.elementFromPoint(r.left + r.width * f, r.top + r.height / 2)
            if (top && (top === fab || fab.contains(top))) blocked++
          }
          if (blocked === 3) out.push((el.getAttribute('aria-label') || el.textContent || '').trim().slice(0, 24))
        }
        return [...new Set(out)]
      })
      await ctx.close()
      if (covered.length) damage.push(`${path} ${w}x${h}: ${covered.length} control(s) still fully covered at the scroll end — ${covered.join(', ')}`)
    }
  }
  expect(damage, damage.join('\n')).toEqual([])
})

// /sitemap wears the /tools shell (Spectrum nav and footer), which carries feedback
// in its own menus, so it draws no floating button to cover anything. This pins
// that, so a button that comes back is measured by FAB_COVER rather than shipped
// unchecked.
test('S5 / S10 · /sitemap draws no feedback FAB', async ({ browser }) => {
  budget(2)
  for (const [w, h] of [[390, 844], [1440, 900]]) {
    const { ctx, page } = await open(browser, w, h, '/sitemap', 'a.mk-row')
    const fabs = await page.locator('.global-feedback-btn').count()
    await ctx.close()
    expect(fabs, `${w}x${h}: /sitemap draws the feedback FAB`).toBe(0)
  }
})

// /sitemap is one long list of link rows. Each row is the whole target: at least
// 44px tall and as wide as the list that holds it, so the thumbnail, the title,
// the route line and the arrow all hit the same link and a thumb never has to
// find a small word.
const SMAP_ROW_SHAPES = [[320, 568], [390, 844], [844, 390], [1024, 768], [1440, 900]]

test('S10 · every /sitemap row is a full-width target at least 44px tall', async ({ browser }) => {
  budget(SMAP_ROW_SHAPES.length)
  const damage = []
  for (const [w, h] of SMAP_ROW_SHAPES) {
    const { ctx, page } = await open(browser, w, h, '/sitemap', 'a.mk-row')
    await settle(page)
    const { rows, bad } = await page.evaluate(() => {
      const links = [...document.querySelectorAll('li[data-route] > a.mk-row')]
      const bad = []
      for (const a of links) {
        const r = a.getBoundingClientRect()
        const list = a.closest('ul').getBoundingClientRect()
        const name = (a.querySelector('b')?.textContent || a.getAttribute('href')).trim().slice(0, 28)
        if (r.height < 44) bad.push(`${name} is ${Math.round(r.height)}px tall`)
        if (Math.abs(r.width - list.width) > 1 || Math.abs(r.left - list.left) > 1) {
          bad.push(`${name} is ${Math.round(r.width)}px wide in a ${Math.round(list.width)}px list`)
        }
      }
      return { rows: links.length, bad }
    })
    await ctx.close()
    if (rows < 30) damage.push(`${w}x${h}: only ${rows} link rows found on the map`)
    if (bad.length) damage.push(`${w}x${h}: ${bad.slice(0, 4).join('; ')}${bad.length > 4 ? ` (+${bad.length - 4} more)` : ''}`)
  }
  expect(damage, damage.join('\n')).toEqual([])
})

// ─────────────────────────────────────────────────────────────────────────────
// N8 · WCAG 2.5.8 Target Size (Minimum) on the Palette Builder
// ─────────────────────────────────────────────────────────────────────────────
// 2.5.8 is not "every target is 24x24". A smaller target still conforms under
// the SPACING exception: if a 24px-diameter circle centred on each undersized
// target touches no other target's circle, it passes. That distinction is the
// whole finding here — the audit listed eight controls as failures, and when the
// exception is applied only one of them actually fails.
//
// So the test implements the criterion, not the headline. It would otherwise
// fail on controls that conform, and this project does not need a test that
// cries wolf about the footer links on every route.
//
// The tonal ramp failed both halves: 14px wide with a 4px gap puts adjacent
// centres 18px apart, under the 24 the exception requires. It was also five
// identical buttons — same aria-label, same handler — so it is now one.

async function targetSizeFailures(page) {
  return page.evaluate(() => {
    const sel = 'a[href], button, input, select, textarea, [role="button"], [tabindex]:not([tabindex="-1"])'
    const shown = [...document.querySelectorAll(sel)].filter((el) => {
      const s = getComputedStyle(el)
      if (s.display === 'none' || s.visibility === 'hidden' || el.disabled) return false
      if (el.type === 'hidden' || el.type === 'file') return false
      const r = el.getBoundingClientRect()
      return r.width > 0 && r.height > 0
    })
    const boxes = shown.map((el) => ({ el, r: el.getBoundingClientRect() }))
    const fails = []
    for (const { el, r } of boxes) {
      if (r.width >= 24 && r.height >= 24) continue
      const cx = r.left + r.width / 2, cy = r.top + r.height / 2
      for (const o of boxes) {
        if (o.el === el) continue
        const ox = o.r.left + o.r.width / 2, oy = o.r.top + o.r.height / 2
        if (Math.hypot(cx - ox, cy - oy) < 24) {
          const c = typeof el.className === 'string' ? el.className.split(' ')[0] : el.tagName.toLowerCase()
          fails.push(`${el.tagName.toLowerCase()}.${c} "${(el.getAttribute('aria-label') || el.textContent || '').trim().slice(0, 20)}" ${Math.round(r.width)}x${Math.round(r.height)}`)
          break
        }
      }
    }
    return { total: boxes.length, fails: [...new Set(fails)] }
  })
}

const PLB_TARGET_VIEWPORTS = [[390, 844], [769, 900], [834, 1194], [1024, 768], [1280, 900]]

test('N8 · no Palette Builder target is both under 24px and crowded', async ({ browser }) => {
  budget(PLB_TARGET_VIEWPORTS.length)
  const damage = []
  for (const [w, h] of PLB_TARGET_VIEWPORTS) {
    const { ctx, page } = await open(browser, w, h, '/create/palette', '.plb-col')
    const r = await targetSizeFailures(page)
    await ctx.close()
    expect(r.total, `${w}x${h}: expected interactive controls to have rendered`).toBeGreaterThan(20)
    if (r.fails.length) damage.push(`${w}x${h}: ${r.fails.length} target(s) fail 2.5.8 — ${r.fails.slice(0, 3).join(', ')}`)
  }
  expect(damage, damage.join('\n')).toEqual([])
})

test('N8 · the tonal ramp is one target per swatch and still opens the tints', async ({ browser }) => {
  budget(1)
  const { ctx, page } = await open(browser, 1280, 900, '/create/palette', '.plb-ramp')
  const before = await page.evaluate(() => ({
    ramps: document.querySelectorAll('.plb-ramp').length,
    // The bars must be decorative, not five copies of the same control.
    barButtons: document.querySelectorAll('button.plb-ramp-bar').length,
    box: (() => { const r = document.querySelector('.plb-ramp').getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)] })(),
    tintsOpen: document.querySelectorAll('.plb-tintpop').length,
  }))
  expect(before.ramps, 'expected one ramp per swatch column').toBe(5)
  expect(before.barButtons, 'the ramp bars must not be buttons — they were five identical ones').toBe(0)
  expect(before.box[0], `ramp target width ${before.box[0]}px`).toBeGreaterThanOrEqual(24)
  expect(before.box[1], `ramp target height ${before.box[1]}px`).toBeGreaterThanOrEqual(24)
  expect(before.tintsOpen).toBe(0)

  // The function has to survive the restructure, not just the geometry.
  // toHaveCount retries, where the `waitForTimeout(400)` this replaces was a
  // deadline: a popup that opened at 450ms was reported as a popup that never
  // opened. Still exactly one — a second copy is as much a defect as none.
  await page.locator('.plb-ramp').first().click()
  await expect(page.locator('.plb-tintpop'), 'clicking the ramp must still open the tints popup')
    .toHaveCount(1)
  await ctx.close()
})

/**
 * How many elements matching `selector` are clipped by their own box, and the
 * worst example. `scrollWidth` against `clientWidth` is geometry — the DOM text
 * of a truncated label is complete and identical to an untruncated one, so
 * nothing here can be asserted by reading it.
 */
function truncationCensus(page, selector) {
  return page.evaluate((sel) => {
    const cut = []
    let total = 0
    for (const el of document.querySelectorAll(sel)) {
      const s = getComputedStyle(el)
      if (s.display === 'none' || s.visibility === 'hidden') continue
      total++
      if (el.clientWidth > 0 && el.scrollWidth > el.clientWidth + 1) {
        cut.push({
          text: (el.value || el.textContent || '').trim().slice(0, 26),
          needs: el.scrollWidth, has: el.clientWidth,
        })
      }
    }
    cut.sort((a, b) => (b.needs - b.has) - (a.needs - a.has))
    return { total, cut }
  }, selector)
}

// ─────────────────────────────────────────────────────────────────────────────
// N4 · the tool-map tooltip — REMOVED WITH THE MAP
// ─────────────────────────────────────────────────────────────────────────────
// This asserted that no the map tooltip was clipped by `.home`'s
// `overflow-x:clip` across six narrow widths on /discover and /learn. The
// world map was deleted from both landings when they were compressed to a
// value proposition and their links (see the header comment in
// SurfaceLanding.jsx), and src/components/WorldMap.jsx went with it — so
// there is no tooltip left to clip. The rule it protected went too: the
// `@media(max-width:480px)` tip-wrap came out of global.css in the same
// commit as the section.

// ─────────────────────────────────────────────────────────────────────────────
// N3 · the Palette Builder swatch name
// ─────────────────────────────────────────────────────────────────────────────
// The audit records this at 480px only. It is 431–499, and the reason it looked
// like one width is that the names are generated per page load, so which of the
// five clip changes between runs. That also means this test cannot assert a
// specific name — it asserts that no name, whichever five turn up, is rendered
// narrower than the string it holds.
//
// 430 and 500+ are in the list because they were already clean: 430 because the
// reflow block below it wraps the tool row, 500+ because there is room. The fix
// must not disturb either.

const PLB_NAME_WIDTHS = [430, 440, 450, 460, 480, 500, 560, 640, 768]

test('N3 · no Palette Builder swatch name is crushed by the tool row', async ({ browser }) => {
  budget(PLB_NAME_WIDTHS.length)
  const damage = []
  for (const w of PLB_NAME_WIDTHS) {
    const { ctx, page } = await open(browser, w, 900, '/create/palette', '.plb-name')
    const r = await truncationCensus(page, '.plb-name')
    await ctx.close()
    expect(r.total, `${w}px: expected the five swatch names`).toBe(5)
    if (r.cut.length) {
      damage.push(`${w}px: ${r.cut.length} of 5 swatch names truncated — "${r.cut[0].text}" needs ${r.cut[0].needs}px, has ${r.cut[0].has}px`)
    }
  }
  expect(damage, damage.join('\n')).toEqual([])
})

// ─────────────────────────────────────────────────────────────────────────────
// N2 · the gradient stop's hex input
// ─────────────────────────────────────────────────────────────────────────────
// It clipped its own value in two bands, rendering "#7C3AED" as "#7C3AE" — a
// plausible but wrong colour, which is worse than an obviously truncated one.
//
// The cause was specificity, not width: `.ggn-stop-hex` is (0,1,0) and loses to
// the global `input[type="text"]` rule at (0,1,1), so the field never got its
// mono font or its zero padding. The test therefore also asserts the FONT, not
// just the fit — a future width tweak could make the value fit while leaving the
// field in the wrong family, and this defect would come back the next time a
// value got one character longer.

// 481 and 600 joined when the stop list went to one column: between
// 481 and 640 the global mobile form floor sets the field in 16px, and a
// one-line row with 44px touch controls left "#7C3AED" 51px of a 69px need.
const GGN_WIDTHS = [320, 340, 350, 390, 481, 600, 769, 780, 800, 900]

test('N2 · the gradient stop hex input shows its whole value', async ({ browser }) => {
  budget(GGN_WIDTHS.length)
  const damage = []
  for (const w of GGN_WIDTHS) {
    // Below 768 the stop editor lives in the Controls sheet: wait for the pill, then open it.
    const { ctx, page } = await open(browser, w, 900, '/create/gradient', w < 768 ? '.grd-sheet-pill' : '.grd-hex', { touch: w < 800 })
    await openGradientControls(page)
    await page.locator('.grd-hex').first().waitFor({ state: 'attached' })
    const r = await page.evaluate(() => {
      // The rebuilt screen shows each stop's hex as text in its
      // STOPS row and edits the selected one in a single field; all of them
      // must show the whole value in the mono face.
      const inputs = [...document.querySelectorAll('.grd-hex, .grd-stop-hex')]
      return {
        total: inputs.length,
        cut: inputs.filter((el) => el.scrollWidth > el.clientWidth + 1)
          .map((el) => `"${el.value || el.textContent}" needs ${el.scrollWidth}px, has ${el.clientWidth}px`),
        family: inputs.length ? getComputedStyle(inputs[0]).fontFamily : '',
      }
    })
    await ctx.close()
    expect(r.total, `${w}px: expected the gradient stops`).toBeGreaterThan(1)
    if (r.cut.length) damage.push(`${w}px: ${r.cut.length} of ${r.total} hex inputs clip their value — ${r.cut[0]}`)
    if (!/mono/i.test(r.family)) damage.push(`${w}px: hex input is not rendering in the mono face (${r.family})`)
  }
  expect(damage, damage.join('\n')).toEqual([])
})

// ─────────────────────────────────────────────────────────────────────────────
// N1 · Font Gallery family names
// ─────────────────────────────────────────────────────────────────────────────
// The family name IS the content of a font gallery, and 320px is a hard floor
// this project has committed to. 380 and 430 are in the list because they were
// already clean and the fix must not disturb them.

const FG_WIDTHS = [320, 360, 380, 430]
// Under 768 the band's name starts at 40px and may shrink to 32px, not further
// (Fonts build spec, section 1). Long names shrink to that floor and are then
// CLIPPED, so a name is only ever cut off once it has nowhere left to shrink to.
const FG_PHONE_FLOOR = 32

test('N1: a font family name is only clipped once it has shrunk to its floor, down to 320px', async ({ browser }) => {
  budget(FG_WIDTHS.length)
  const damage = []
  const atFloor = []
  for (const w of FG_WIDTHS) {
    const { ctx, page } = await open(browser, w, 900, '/create/font-gallery', '.fg-card-name')
    // A band's name only mounts once its face has loaded, and a face only loads
    // when its band nears the screen, so bring the first page into view band by
    // band (two frames each, not a timer) before counting.
    await page.evaluate(async () => {
      for (const card of document.querySelectorAll('.fg-card')) {
        card.scrollIntoView()
        await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
      }
    })
    await expect.poll(() => page.locator('.fg-card-name').count(), { message: `${w}px: expected the font bands to have named themselves` }).toBeGreaterThan(20)
    const r = await page.evaluate(() => {
      const cut = []
      let total = 0
      for (const el of document.querySelectorAll('.fg-card-name')) {
        total++
        if (el.clientWidth > 0 && el.scrollWidth > el.clientWidth + 1) {
          cut.push({ text: el.textContent.trim(), needs: el.scrollWidth, has: el.clientWidth, px: parseFloat(getComputedStyle(el).fontSize) })
        }
      }
      return { total, cut }
    })
    await ctx.close()
    expect(r.total, `${w}px: expected the font cards to have rendered`).toBeGreaterThan(20)
    for (const c of r.cut) {
      if (c.px > FG_PHONE_FLOOR + 0.5) damage.push(`${w}px: "${c.text}" is clipped at ${c.px}px, above the ${FG_PHONE_FLOOR}px floor (needs ${c.needs}px, has ${c.has}px)`)
      else atFloor.push(`${w}px "${c.text}" ${c.needs}>${c.has}`)
    }
  }
  // Names cut off AT the floor are what the spec asks for, but a reader loses
  // their last letters, so put them in the report rather than hide them.
  if (atFloor.length) test.info().annotations.push({ type: 'clipped at the floor', description: atFloor.join('; ') })
  expect(damage, damage.join('\n')).toEqual([])
})

// ─────────────────────────────────────────────────────────────────────────────
// M6 · Gradient Library card footers
// ─────────────────────────────────────────────────────────────────────────────
// The name is the only way to identify a gradient and the meta line is the only
// way to tell a 2-stop from a 3-stop without opening it, so a truncated footer
// makes a 100-card library unbrowsable. 440px was clean and 450px was not,
// because that is where the grid takes a second column.
//
// The widths below straddle both edges of the band on purpose. 440 and 1180 were
// already clean and must stay clean — the fix that the audit proposed (raise the
// grid minimum) would also have passed a test that only looked inside 450–579,
// while quietly making the grid 262% taller, and this suite has been caught by a
// fix that helped the page and hurt the cards before.
//
// THE NAME AND META SELECTORS. Since the V3 libraries the card is the shared
// panel tile (`VerticalPanelTile`), so the footer lines are `.vpt-name` /
// `.vpt-meta`. A stale selector would not fail: the census loops over
// `querySelectorAll`, which would return nothing, so it would find no
// truncation and report none at every width. Both are scoped through the grid's
// tiles outside the Pro fade, and the per-card counts below are asserted so a
// selector rename turns the test red instead of leaving it vacuous.

/* 1024 AND 1280 ARE IN THE LIST BECAUSE A LIST ENDING AT 1180 CAN MISS A DEFECT.
 *
 * The rule here is that no gradient name or meta line is truncated at
 * ANY width. With the name as a single-line 16px label, 13 of 100 names were
 * cut at 1280 and one at 1024; a list that stopped at 1180 would have stayed
 * green while the rule was broken on the commonest desktop size there is.
 *
 * The narrow widths below are where a card is tightest, which is the intuition
 * that built this list. It is the wrong intuition: the name's room is decided by
 * the CARD's width, not the viewport's, and a four-column band at 1280 gives a
 * narrower card than a two-column band at 700. A column-count change is exactly
 * where that flips, so the sweep has to cross one. */
const GRG_WIDTHS = [320, 440, 450, 480, 530, 560, 640, 700, 1024, 1180, 1280]

// SIGNED IN AS PRO, AND THE COUNT COMES FROM THE MODULE.
//
// This asked for "the 100-card library" signed out and got three. That is the
// tier cap doing exactly its job — GALLERY_TIER_LIMITS gives an anonymous
// visitor 3 gallery rows, a free account 10 and Pro the lot — and a truncation
// census over three cards is not a census. The whole point of walking nine
// widths is to see every name and every meta line in the collection, so the
// viewer who can see the collection is the right one to walk it as. The cap
// itself is 44-locked-library-tease's and the unit suite's to guard.
//
// The expected count is `GALLERY_GRADIENTS.length` rather than the 100 that was
// typed here: the census is over the library, so it should ask the library how
// big it is.
test('M6 · no gradient name or meta line is truncated at any width', async ({ browser }) => {
  budget(GRG_WIDTHS.length)
  const damage = []
  for (const w of GRG_WIDTHS) {
    const { ctx, page } = await open(browser, w, 900, '/discover/gradients', '.vpt', { as: { plan: 'pro' } })
    const r = await page.evaluate(() => {
      const cut = (sel) => {
        const out = []
        for (const el of document.querySelectorAll(sel)) {
          if (el.scrollWidth > el.clientWidth + 1) {
            out.push(`"${el.textContent.trim()}" needs ${el.scrollWidth}px, has ${el.clientWidth}px`)
          }
        }
        return out
      }
      // The footer must not fix itself by shrinking the like button below the
      // 2.5.8 floor, or by stacking it on the name. (The open button is stretched
      // over the whole tile on purpose, so it is not one of the pair.)
      const TILE = '.vpt-grid .vpt:not(.geg-fade *)'
      let tiny = 0, collided = 0
      for (const card of document.querySelectorAll(TILE)) {
        const acts = [...card.querySelectorAll('.vpt-like, .vpt-name')]
        for (const a of acts) {
          const b = a.getBoundingClientRect()
          if (a.classList.contains('vpt-like') && (b.width < 24 || b.height < 24)) tiny++
        }
        for (let i = 0; i < acts.length; i++) {
          for (let j = i + 1; j < acts.length; j++) {
            const a = acts[i].getBoundingClientRect(), b = acts[j].getBoundingClientRect()
            if (Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 &&
                Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1) collided++
          }
        }
      }
      return {
        cards: document.querySelectorAll(TILE).length,
        nameCount: document.querySelectorAll(`${TILE} .vpt-name`).length,
        metaCount: document.querySelectorAll(`${TILE} .vpt-meta`).length,
        names: cut(`${TILE} .vpt-name`), metas: cut(`${TILE} .vpt-meta`), tiny, collided,
      }
    })
    await ctx.close()
    expect(
      r.cards,
      `${w}px: expected the whole ${GALLERY_GRADIENTS.length}-card library and found ${r.cards}`
      + ' — a Pro account sees all of it, so a short count here is the sign-in not taking rather than the cap',
    ).toBe(GALLERY_GRADIENTS.length)
    // One name and one meta line per card, or the census below measured nothing
    // and its silence means nothing.
    expect(r.nameCount, `${w}px: expected a name on each of the ${r.cards} cards, found ${r.nameCount} — the card footer has changed shape`).toBe(r.cards)
    expect(r.metaCount, `${w}px: expected a meta line on each of the ${r.cards} cards, found ${r.metaCount} — the card footer has changed shape`).toBe(r.cards)
    if (r.names.length) damage.push(`${w}px: ${r.names.length} of ${r.cards} gradient names truncated — ${r.names[0]}`)
    if (r.metas.length) damage.push(`${w}px: ${r.metas.length} of ${r.cards} meta lines truncated — ${r.metas[0]}`)
    if (r.tiny) damage.push(`${w}px: ${r.tiny} like button(s) under 24px`)
    if (r.collided) damage.push(`${w}px: ${r.collided} like button(s) overlapping the name`)
  }
  expect(damage, damage.join('\n')).toEqual([])
})

// ─────────────────────────────────────────────────────────────────────────────
// Palette Builder on a short DESKTOP viewport
// ─────────────────────────────────────────────────────────────────────────────
// Symptom: clipping on the Palette Builder on smaller desktop screens and
// other shapes like 4:3.
//
// Both audits swept WIDTH at a fixed 900px height and only went short at PHONE
// widths, so this combination — desktop width, short viewport — needs its own
// test. It is not exotic: a 1024x768 or 1366x768 screen with browser chrome
// leaves roughly a 608px viewport, and that is inside the broken band.
//
// The fault is vertical, and it is the same SHAPE as the two blockers this
// surface has already produced — a number that stopped being true just outside
// where it was written. `.plb-board` asserted `min-height:420px`; a column
// needs 428 (tool stack 18..278, in-flow stack 124, padding-bottom 26). Because
// an explicit min-height REPLACES a flex item's content-derived minimum, the
// board stayed pinned at 420 and the two ends of the column grew into each
// other. So the assertion is not "the board is at least N px" — that would just
// re-assert a magic number, and it is the assertion that failed us. It is "the
// tool stack does not reach the content stack", which stays true whatever the
// tool stack later becomes.
//
// Tall shapes are included on purpose: the fix moves the tool stack into flow,
// and a fix that quietly changed the desktop layout would pass a
// short-viewport-only test.

const PLB_DESKTOP = [
  [1024, 768], [1024, 608], [1152, 864], [1152, 704],
  [1280, 960], [1280, 800], [1280, 720],
  [1366, 768], [1366, 608], [1440, 900], [1600, 1200],
]

test('Palette Builder swatch tools never reach the swatch content on a short desktop viewport', async ({ browser }) => {
  budget(PLB_DESKTOP.length)
  const damage = []
  for (const [w, h] of PLB_DESKTOP) {
    // Deliberately NOT a touch context: this is a desktop/laptop defect, and the
    // tools are opacity:0 until hover on a pointer device — which changes
    // nothing about their box, and is exactly why it goes unnoticed.
    const { ctx, page } = await open(browser, w, h, '/create/palette', '.plb-col', { touch: false })
    const r = await page.evaluate(() => {
      const cols = [...document.querySelectorAll('.plb-col')]
      const board = document.querySelector('.plb-board')
      const hits = []
      for (const col of cols) {
        const tools = col.querySelector('.plb-col-tools')
        if (!tools) continue
        const tb = tools.getBoundingClientRect()
        for (const sel of ['.plb-ramp', '.plb-name', '.plb-hex', '.plb-role', '.plb-badge']) {
          const el = col.querySelector(sel)
          if (!el) continue
          const s = getComputedStyle(el)
          if (s.display === 'none') continue
          const r2 = el.getBoundingClientRect()
          if (r2.height === 0) continue
          const over = Math.min(tb.bottom, r2.bottom) - Math.max(tb.top, r2.top)
          const across = Math.min(tb.right, r2.right) - Math.max(tb.left, r2.left)
          if (over > 1 && across > 1) hits.push(`${sel} by ${Math.round(over)}px`)
        }
      }
      return {
        cols: cols.length,
        boardH: Math.round(board.getBoundingClientRect().height),
        hits,
      }
    })
    await ctx.close()
    expect(r.cols, `${w}x${h}: expected the five palette columns`).toBe(5)
    if (r.hits.length) {
      damage.push(`${w}x${h}: the tool stack overlaps swatch content ${r.hits.length}x in a ${r.boardH}px board — ${[...new Set(r.hits)].join(', ')}`)
    }
  }
  expect(damage, damage.join('\n')).toEqual([])
})

// ─────────────────────────────────────────────────────────────────────────────
// M1 · Palette Builder swatch controls on a real phone
// ─────────────────────────────────────────────────────────────────────────────
// This is a HEIGHT defect, not a width one, which is why the responsive audit's
// width sweep at 900px tall reported the page clean. Every phone in portrait is
// shorter than that (iPhone 14 Pro ≈ 390x664 usable, Pixel ≈ 393x730), so the
// viewport list below is the one that matters and 390x844 alone would pass on
// the broken build.
//
// The assertion is hit-testing, not overlap. Overlap alone under-reports: at
// 390x844 the two wrapped lines already overlapped by 9px on the broken build
// while no two INTERACTIVE boxes crossed, so an overlap-only check called it
// clean. What a user experiences is "I pressed lock and something else
// happened", and that is `elementFromPoint`.

const PLB_VIEWPORTS = [[320, 568], [360, 560], [390, 640], [390, 760], [390, 844], [430, 932]]

// Hit-test helper, run in the page. Given the swatch elements to search, it
// reports the buttons whose centre-line points land on something else. Only
// controls a person can press are tested: laid out, not transparent, and with
// pointer events on. The count it skips is returned so the caller can assert it.
const PLB_HIT = `(roots) => {
  const label = (el) => {
    if (!el) return 'null'
    const c = typeof el.className === 'string' ? el.className : (el.className?.baseVal || '')
    return c.split(' ')[0] || el.tagName.toLowerCase()
  }
  const effOpacity = (el) => { let o = 1; for (let n = el; n && n !== document.body; n = n.parentElement) o *= parseFloat(getComputedStyle(n).opacity); return o }
  const interactive = (el) => effOpacity(el) > 0 && getComputedStyle(el).pointerEvents !== 'none'
  const laidOut = (el) => { const b = el.getBoundingClientRect(); return b.width > 0 && b.height > 0 }
  // The fixed header and phone tab bar are chrome the page scrolls under;
  // a control behind them is scrolled past, not covered.
  const shown = (sel) => { const e = document.querySelector(sel); return e && getComputedStyle(e).display !== 'none' ? e.getBoundingClientRect() : null }
  const top = shown('.pnav')?.bottom ?? 0
  const bottom = shown('.pnav-tabs')?.top ?? innerHeight
  const all = roots.flatMap((r) => [...r.querySelectorAll('button')]).filter(laidOut)
  const controls = all.filter(interactive)
  const misses = []
  let tested = 0
  for (const el of controls) {
    // Each control is brought to the middle of the screen first, as a person
    // scrolls to what they want to press. Hit-testing it where the page happened
    // to rest let a control whose centre-line fell within a pixel of the fixed
    // tab bar read the bar instead; which row landed there changed with how the
    // names above wrapped, so the result followed the random palette, not the page.
    el.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' })
    const b = el.getBoundingClientRect()
    // Only points actually on screen can be pressed; skip the rest rather
    // than counting them as either pass or fail (a control the page cannot
    // scroll to the middle, at the very top or bottom, can still sit under a
    // bar). The test is made one pixel inside each bar's edge, as the browser
    // hit-tests a bar a fraction of a pixel beyond its box.
    const y = b.top + b.height / 2
    if (y < top + 1 || y > bottom - 1) continue
    tested++
    for (const f of [0.2, 0.5, 0.8]) {
      const hit = document.elementFromPoint(b.left + b.width * f, y)
      if (!hit || (hit !== el && !el.contains(hit))) {
        misses.push('"' + (el.getAttribute('aria-label') || el.textContent || '').trim().slice(0, 24) + '" at ' + Math.round(f * 100) + '% hits ' + label(hit))
        break
      }
    }
  }
  return { interactive: controls.length, inert: all.length - controls.length, tested, misses }
}`

// Open swatch `i`'s "more actions" menu with a tap and measure the items that
// phones rely on now the quick tools are gone: Edit, the Swap direction(s) the
// swatch's position allows (none left of the first, none right of the last)
// and Remove. A missing item fails the visibility wait rather than being
// skipped. Returns { [itemName]: { withinWidth, withinHeight, hitsItself,
// bottom, usableBottom } }, measured against the area between the fixed header
// and the phone tab bar.
async function openSwatchMenu(page, cols, i, where) {
  const more = cols.nth(i).getByRole('button', { name: /^More actions for / })
  await more.scrollIntoViewIfNeeded()
  await more.tap()
  const menu = page.getByRole('menu', { name: 'Colour actions', exact: true })
  await expect(menu, `${where}: swatch ${i + 1} menu opens`).toBeVisible()
  const wanted = ['Edit in HCT', ...(i > 0 ? ['Swap left'] : []), ...(i < 4 ? ['Swap right'] : []), 'Remove']
  const out = {}
  for (const name of wanted) {
    const item = menu.getByRole('menuitem', { name, exact: true })
    await expect(item, `${where}: swatch ${i + 1} menu offers ${name}`).toBeVisible()
    out[name] = await item.evaluate((el) => {
      const b = el.getBoundingClientRect()
      const top = document.querySelector('.pnav')?.getBoundingClientRect().bottom ?? 0
      const tabs = document.querySelector('.pnav-tabs')
      const usableBottom = Math.round(tabs && getComputedStyle(tabs).display !== 'none' ? tabs.getBoundingClientRect().top : innerHeight)
      const y = b.top + b.height / 2
      const hitsItself = [0.2, 0.5, 0.8].every((f) => {
        const at = document.elementFromPoint(b.left + b.width * f, y)
        return !!at && (at === el || el.contains(at))
      })
      return {
        withinWidth: b.left >= -1 && b.right <= innerWidth + 1,
        withinHeight: y >= top && b.bottom <= usableBottom,
        hitsItself,
        bottom: Math.round(b.bottom),
        usableBottom,
      }
    })
  }
  return out
}

async function closeSwatchMenu(page, where) {
  await page.keyboard.press('Escape')
  await expect(page.getByRole('menu', { name: 'Colour actions', exact: true }), `${where}: Escape closes the menu`).toBeHidden()
}

test('M1 · every Palette Builder swatch control is tappable on a short phone', async ({ browser }) => {
  budget(PLB_VIEWPORTS.length)
  const damage = []
  for (const [w, h] of PLB_VIEWPORTS) {
    const { ctx, page } = await open(browser, w, h, '/create/palette', '.plb-col')
    const cols = page.locator('.plb-col')
    const rowH = Math.round((await cols.first().boundingBox()).height)

    // AT REST. Every viewport here is under 768px, where the swatch shows only
    // its Lock and "more actions" button: the
    // Edit / Swap / Remove quick tools are `display:none` and take no space, and
    // the same actions live in the swatch's menu, hit-tested below. Everything a
    // person can press must hit itself.
    const r = await page.evaluate(`(${PLB_HIT})([...document.querySelectorAll('.plb-col')])`)
    expect(await cols.count(), `${w}x${h}: expected the five palette columns`).toBe(5)
    // The floor moved with the row. Each column paints its hex plus Lock, Copy
    // and More (four buttons), so five columns give 20. It is a positive
    // control, not the assertion: it exists so that an empty `misses` cannot
    // mean "nothing rendered to miss".
    expect(r.interactive, `${w}x${h}: expected the per-swatch controls to be rendered`).toBeGreaterThanOrEqual(20)
    expect(r.inert, `${w}x${h}: nothing laid out is inert - the quick tools are not rendered on a phone`).toBe(0)
    expect(await page.locator('.plb-tool--quick:visible').count(), `${w}x${h}: no quick tool is rendered`).toBe(0)
    if (r.misses.length) {
      damage.push(`${w}x${h}: ${r.misses.length} of ${r.interactive} swatch controls are covered at rest (row is ${rowH}px tall) - ${r.misses.slice(0, 3).join('; ')}`)
    }

    // OPENED. Edit, Swap and Remove are in each swatch's "more actions" menu on a
    // phone. Tap it open on every swatch: Edit, Remove and the Swap direction(s)
    // must each be offered, and laid out inside the width of the screen. Whether
    // the menu also fits the screen's HEIGHT is its own test below, so the two
    // faults report separately.
    for (let i = 0; i < 5; i++) {
      const items = await openSwatchMenu(page, cols, i, `${w}x${h}`)
      for (const [name, m] of Object.entries(items)) {
        if (!m.withinWidth) damage.push(`${w}x${h}: swatch ${i + 1} menu item "${name}" runs past the screen edge`)
      }
      await closeSwatchMenu(page, `${w}x${h}: swatch ${i + 1}`)
    }
    await ctx.close()
  }
  expect(damage, damage.join('\n')).toEqual([])
})

// The same menu, now that it is the only way to Edit, Swap or Remove a colour on
// a phone. Under 768px it is the shared bottom action sheet: it sits on the
// screen edge over the tab bar (which its scrim dims), stays below the header,
// and scrolling it brings every action fully into the sheet.
// MUTATION: in PaletteBuilder.jsx render the `plb-ctx` div on phones again
// instead of the shared `Menu`: there is no `.v3m-sheet`, so every viewport fails.
test('M1b · the colour actions menu keeps Edit, Swap and Remove on screen on a short phone', async ({ browser }) => {
  // Six page loads, but also 30 menu opens, each walking every item (scroll,
  // measure, hit-test) and then a keyboard pass. Counting only the loads gave
  // 51s while CI measured 34-47s for this test on branches that never touched
  // the menu, so one more menu item (Nearest named colours) tipped it over.
  // Budget the menus too: 5 per viewport, 2s each, derived from the same loop.
  const MENU_BUDGET_MS = 2000
  test.setTimeout(15000 + PLB_VIEWPORTS.length * (LOAD_BUDGET_MS + 5 * MENU_BUDGET_MS))
  const damage = []
  for (const [w, h] of PLB_VIEWPORTS) {
    const { ctx, page } = await open(browser, w, h, '/create/palette', '.plb-col')
    const cols = page.locator('.plb-col')
    expect(await cols.count(), `${w}x${h}: expected the five palette columns`).toBe(5)
    for (let i = 0; i < 5; i++) {
      const items = await openSwatchMenu(page, cols, i, `${w}x${h}`)
      expect(Object.keys(items).length, `${w}x${h}: swatch ${i + 1} offered nothing to test`).toBeGreaterThanOrEqual(3)
      const menu = page.getByRole('menu', { name: 'Colour actions', exact: true })
      // The sheet rises over the tab bar: it must be the shared sheet, with a
      // Cancel row, and sit between the header and the bottom of the screen.
      const sheet = page.locator('.v3m-sheet')
      await expect(sheet.getByRole('button', { name: 'Cancel', exact: true }), `${w}x${h}: swatch ${i + 1} sheet has Cancel`).toBeVisible()
      // The sheet rises 16px as it opens; measure where it comes to rest.
      await menu.evaluate((el) => Promise.all(el.closest('.v3m-sheet').getAnimations().map((a) => a.finished)))
      const band = await menu.evaluate((el) => {
        const b = el.closest('.v3m-sheet').getBoundingClientRect()
        const top = document.querySelector('.pnav')?.getBoundingClientRect().bottom ?? 0
        const bottom = innerHeight
        return { top, bottom, withinBand: b.top >= top && b.bottom <= bottom, overflows: el.scrollHeight > el.clientHeight + 1 }
      })
      expect(band.withinBand, `${w}x${h}: swatch ${i + 1} sheet stays between the header and the screen bottom`).toBe(true)
      if (w <= 360 && i > 0 && i < 4) expect(band.overflows, `${w}x${h}: short phone exercises menu scrolling`).toBe(true)
      const actions = menu.getByRole('menuitem')
      for (let j = 0; j < await actions.count(); j++) {
        const item = actions.nth(j)
        const name = await item.innerText()
        await item.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }))
        const m = await item.evaluate((el, band) => {
          const b = el.getBoundingClientRect()
          const menu = el.closest('[role="menu"]').getBoundingClientRect()
          return {
            withinBand: b.top >= band.top && b.bottom <= band.bottom,
            withinMenu: b.top >= menu.top - 1 && b.bottom <= menu.bottom + 1,
            menuWithinBand: menu.top >= band.top && menu.bottom <= band.bottom,
            hitsItself: [0.2, 0.5, 0.8].every(f => {
              const at = document.elementFromPoint(b.left + b.width * f, b.top + b.height / 2)
              return !!at && (at === el || el.contains(at))
            }),
          }
        }, band)
        if (!m.withinBand || !m.withinMenu || !m.menuWithinBand) damage.push(`${w}x${h}: swatch ${i + 1} menu item "${name}" is not fully inside the sheet after scrolling`)
        if (!m.hitsItself) damage.push(`${w}x${h}: swatch ${i + 1} menu item "${name}" is covered after scrolling`)
      }
      await closeSwatchMenu(page, `${w}x${h}: swatch ${i + 1}`)
      const more = cols.nth(i).getByRole('button', { name: /^More actions for / })
      expect(await page.evaluate(() => !!document.activeElement?.closest('[role="menu"]')), 'a closed menu leaves no focus inside it').toBe(false)
      await expect(more, 'Escape hands focus back to the trigger').toBeFocused()
      await more.press('Enter')
      await expect(actions.first(), 'keyboard opening focuses the first action').toBeFocused()
      await page.keyboard.press('End')
      await expect(menu.getByRole('menuitem', { name: 'Remove', exact: true })).toBeFocused()
      await page.keyboard.press('ArrowUp')
      await expect(actions.nth(await actions.count() - 2)).toBeFocused()
      await closeSwatchMenu(page, `${w}x${h}: swatch ${i + 1} keyboard focus`)
      await expect(more, 'Escape inside the menu restores its trigger').toBeFocused()
    }
    await ctx.close()
  }
  expect(damage, damage.join('\n')).toEqual([])
})

// THE PACK LABEL UNDER EVERY ICON CELL.
// /create/icons must not repeat a tiny pack label under every cell: a label
// shown above 980px would draw "LUCIDE" under all 120 cells of the default
// single-pack grid. A word
// identical across the whole grid discriminates nothing, and it was costing a
// line to the one thing that does discriminate - the icon's own name.
// Both halves are asserted, because only the pair is the actual rule. Dropping
// the label everywhere would pass the first assertion and is NOT the fix:
// where a set genuinely mixes packs, the word is the only thing telling two
// identical-looking brand marks apart.
test('the icon grid labels the pack only when the results actually mix packs', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } })
  const page = await ctx.newPage()
  watch(page, 'a designer browsing icons on a laptop')
  // PRO, BECAUSE THIS TEST IS ABOUT THE LABEL RULE AND NOT ABOUT THE PAYWALL.
  // The rule is "name the pack only when the result set holds more than one",
  // and it needs a genuinely SINGLE-pack default grid to be falsifiable. Since
  // the pack tiers landed (src/data/iconPackTiers.js) that is a Pro viewer: one
  // browses 250 names from each of 39 packs, so the first page of 120 cells is
  // all Lucide. A signed-out viewer gets the 60-icon sample — twelve from each
  // of five outlined packs — which genuinely mixes packs and therefore SHOULD
  // label every cell, so it satisfies the rule by the other branch and measures
  // nothing here. The second half needs Pro too: Brand logos is a Pro pack, and
  // signed out the chip answers with a wall rather than a mixed grid.
  await signIn(page, { plan: 'pro' })
  await go(page, '/create/icons')
  await page.locator('.ic').first().waitFor({ timeout: 20000 })

  const read = () => page.evaluate(() => {
    const visible = [...document.querySelectorAll('.ic .ic-pack')]
      .filter((n) => getComputedStyle(n).display !== 'none')
    const packs = [...document.querySelectorAll('.ic')].length
    return {
      cells: packs,
      labels: visible.length,
      words: [...new Set(visible.map((n) => n.textContent.trim().toLowerCase()))],
      fontSize: visible[0] ? Math.round(parseFloat(getComputedStyle(visible[0]).fontSize)) : null,
      textTransform: visible[0] ? getComputedStyle(visible[0]).textTransform : null,
      whiteSpace: visible[0] ? getComputedStyle(visible[0]).whiteSpace : null,
      tracking: visible[0] ? parseFloat(getComputedStyle(visible[0]).letterSpacing) || 0 : null,
    }
  })

  // A SINGLE PACK, CHOSEN, not "whatever the first page happens to hold". The
  // default grid is all packs interleaved 250 at a time, so it was single-pack
  // only while exactly one page of 120 had loaded — and the smaller masthead
  // puts the infinite-scroll sentinel on
  // the first screen at 1280, so a second page (Tabler) now loads on arrival
  // and the set genuinely mixes packs. Choosing Lucide is the state the rule
  // is about, and it cannot drift with the layout.
  await chooseIconPack(page, 'lucide')
  await expect.poll(async () => (await read()).cells, { timeout: 20000 }).toBeGreaterThan(20)
  // The grid on screen before the filter lands is also
  // populated and can still carry the label, so wait for the label to go, not just for cells: it has to settle
  // on none, and a label that stays fails here at the timeout.
  await expect.poll(async () => (await read()).words, {
    message: 'a single-pack grid must not repeat one pack name under every cell',
    timeout: 10000,
  }).toEqual([])
  const single = await read()
  expect(single.cells, 'the Lucide grid should be populated').toBeGreaterThan(20)

  // All packs genuinely mixes packs, so every cell names its own.
  await chooseIconPack(page, 'all')
  await expect.poll(async () => (await read()).words.length, {
    message: 'a mixed-pack result set must still name each cell’s pack',
    timeout: 20000,
  }).toBeGreaterThan(1)

  const mixed = await read()
  expect(mixed.labels, 'every cell in a mixed set carries its pack').toBe(mixed.cells)
  // The hover label is 12px UI sans, on a second line under the cell's name.
  expect(mixed.fontSize, 'the pack label is 12px')
    .toBe(12)
  expect(mixed.textTransform, 'quiet label: normal case').toBe('none')
  expect(mixed.whiteSpace, 'the pack label stays on one line').toBe('nowrap')
  expect(mixed.tracking, 'quiet label: no letter-spacing').toBe(0)

  // A CATEGORY is the other mixed set, and it names its packs once each in a heading row instead.
  // Coloured -> Brands holds logo.dev marks alongside glyph packs, so it is a cross-pack collection.
  // At this width the category is its one-line trigger (the toolbar never wraps),
  // so the option lives in the menu it opens; the style bar that follows sits on the row.
  // The bubble bar's Type control carries Brands (a coloured, cross-pack set); it sits on the row, under More,
  // or in the Filters sheet depending on width.
  await chooseIconFacet(page, 'Type', 'Brands')
  await expect.poll(() => page.locator('.ig .ig-pack-head').count(), {
    message: 'a grouped mixed set opens each pack under a heading',
    timeout: 20000,
  }).toBeGreaterThan(1)
  const grouped = await read()
  expect(grouped.cells, 'the Coloured Brands set is populated').toBeGreaterThan(20)
  expect(grouped.labels, 'no cell draws its own pack label under a heading row').toBe(0)
  const unnamed = await page.locator('.ig .ic').evaluateAll((els) => els.filter((el) => !/^(Customise|Copy) .+, .+$/.test(el.getAttribute('aria-label') || '')).length)
  expect(unnamed, 'every cell still names its pack to a screen reader').toBe(0)
  await ctx.close()
})
