// The shared horizontal-rail affordance, and the two "shipped broken" defects
// that earned it a test file of its own.
//
// ─────────────────────────────────────────────────────────────────────────────
// WHY THESE ASSERTIONS ARE ABOUT REACHABILITY, NOT ABOUT CSS
// ─────────────────────────────────────────────────────────────────────────────
// Nine rails in global.css were `overflow-x:auto` with the scrollbar deleted on
// BOTH `scrollbar-width` and `::-webkit-scrollbar`. Every one of them passed
// every test the suite had, because nothing in the DOM changes when content
// slides past a clipped edge: `innerText` still reads "Randomise", the button is
// still focusable, the accessible name is still right, and a screen reader is
// entirely unaffected. Only a sighted user loses the control.
//
// So a test that asserts "the element exists" is worth nothing here. What these
// assert is where the painted box actually sits relative to the box that clips
// it, and — for the shared utility — whether the affordance that says "there is
// more" is switched on when there is, and off when there is not.
//
// The two pins:
//
//   A2  /plans at 390px. `.plans-compare-table{min-width:520px}` inside a 358px
//       box put the ENTIRE Pro column 162px past the right edge. A shopper read
//       what Free gives them and never saw a single Pro value, on the page whose
//       whole job is to sell Pro. The fix is not a better hint — the table fits
//       now — so the assertion is that no gesture is needed at all.
//
//   A4  /create/palette at 834px. The action ribbon opened on Image / Explore /
//       Preview and put "Randomise" 560px past the right edge: 7 of 11 controls
//       off-screen, including the tool's primary action and the one that owns
//       the Space-bar shortcut. `.plb-random{order:-1}` existed for ≤768px and
//       was never extended to the 769–960 band.
import { test, expect } from './base.js'
import { go, expectRendered, openComparison, watch } from './helpers.js'
import { openPresets } from './tool-views.js'

const PHONE = { width: 390, height: 844 }
const TABLET = { width: 834, height: 1112 }
const DESKTOP = { width: 1440, height: 900 }


test.describe('the Pro column is reachable on a phone (A2)', () => {
  test.use({ viewport: PHONE })

  test('every Pro value is inside the viewport at 390px, with no gesture', async ({ page }) => {
    watch(page, 'someone deciding whether to pay, on their phone')
    await go(page, '/plans')
    await expectRendered(page)
    // Under 1200 the comparison is a stack: each row prints Free and Pro on their own lines.
    await openComparison(page)
    await expect(page.locator('.pl-stack')).toBeVisible()
    await expect(page.locator('.pl-t')).toBeHidden()

    // The plan's name and its value share a line, with or without a tick before the words.
    const uneven = await page.locator('.pl-stack .pl-val').evaluateAll((rows) => rows.map((row) => {
      const mark = (el) => {
        const probe = document.createElement('span')
        probe.style.cssText = 'display:inline-block;width:0;height:0'
        el.prepend(probe)
        const y = probe.getBoundingClientRect().bottom
        probe.remove()
        return y
      }
      const words = row.querySelector('.pl-v > span') || row.querySelector('.pl-vv')
      return { row: row.closest('.pl-srow').querySelector('dt').textContent, off: Math.abs(mark(row.querySelector('.pl-vl')) - mark(words)) }
    }).filter((r) => r.off > 1))
    expect(uneven, 'a plan name sits above or below its value').toEqual([])

    const report = await page.evaluate(() => {
      const vw = document.documentElement.clientWidth
      const cells = [...document.querySelectorAll('.pl-stack .pl-val--pro .pl-vv')]
      return {
        // Nothing on the page needs a sideways gesture.
        needsScroll: document.documentElement.scrollWidth > vw,
        proCells: cells.length,
        // A value whose right edge is past the viewport is one the reader cannot see.
        offscreen: cells
          .map((c) => ({ text: c.textContent.trim(), right: Math.round(c.getBoundingClientRect().right) }))
          .filter((c) => c.right > vw + 1),
        // …and one clipped to nothing is just as unreadable.
        collapsed: cells.filter((c) => c.getBoundingClientRect().width < 40).length,
      }
    })

    expect(report.proCells, 'the comparison should still have Pro cells to check').toBeGreaterThan(5)
    expect(report.needsScroll, 'the plans page should not need a horizontal gesture at 390px').toBe(false)
    expect(report.offscreen, 'Pro values sitting past the right edge').toEqual([])
    expect(report.collapsed, 'Pro cells crushed too narrow to read').toBe(0)
  })
})

test.describe('the primary action is reachable on a tablet (A4)', () => {
  test.use({ viewport: TABLET })

  // The drawn toolbar is one row that never scrolls: what does
  // not fit goes to the Extra tools overflow, lowest priority first. Randomise is
  // the page's own action, so at 834px it is on the row, whole, at rest.
  test('Randomise is fully visible on the toolbar row at 834px', async ({ page }) => {
    watch(page, 'a designer opening Palette Builder on an iPad')
    await go(page, '/create/palette')
    await expectRendered(page)
    const bar = page.locator('.plb [data-tool-toolbar]')
    await expect(bar).not.toHaveClass(/is-measuring/)
    const random = bar.locator('.plb-random')
    await expect(random).toBeVisible()

    const report = await random.evaluate((btn) => {
      const row = btn.closest('[data-tool-toolbar]')
      const g = row.getBoundingClientRect()
      const b = btn.getBoundingClientRect()
      return {
        barScrolls: row.scrollWidth > row.clientWidth + 1,
        insideAtRest: b.left >= g.left - 1 && b.right <= g.right + 1 && b.right <= document.documentElement.clientWidth,
        btn: { left: Math.round(b.left), right: Math.round(b.right) },
        bar: { left: Math.round(g.left), right: Math.round(g.right) },
      }
    })
    expect(report.barScrolls, 'the toolbar is a row, never a scroller').toBe(false)
    expect(
      report.insideAtRest,
      `Randomise must be visible without swiping: button ${JSON.stringify(report.btn)} vs toolbar ${JSON.stringify(report.bar)}`,
    ).toBe(true)
  })
})

//   A6  /create/gradient at 1440px. The preset strip (sixteen gradients then, twelve now) sat
//       in one `grid-auto-flow:column` row: 2422px of tiles inside a 1142px box,
//       so SEVEN showed and 1280px of library sat behind the 34px fade with no
//       scrollbar - on a page that had ~300px of empty ground under the card.
//       Wrapping is the fix rather than a fourth affordance, so, as with A2, the
//       assertion is that no gesture is needed at all.
test.describe('the whole preset library is on screen on a desktop (A6)', () => {
  test.use({ viewport: DESKTOP })

  test('every gradient preset is on a grid at 1440px, with no sideways gesture', async ({ page }) => {
    watch(page, 'a designer picking a gradient on a laptop')
    await go(page, '/create/gradient')
    await expectRendered(page)
    await openPresets(page)
    await expect(page.locator('.grd-ps-starters')).toHaveCount(2)

    const report = await page.evaluate(() => {
      const grids = [...document.querySelectorAll('.grd-ps-starters')]
      const tiles = grids.flatMap((g) => [...g.children])
      return {
        total: tiles.length,
        needsScroll: grids.some((g) => g.scrollWidth > g.clientWidth + 1),
        // A fade is a claim that there is more. There is not, so it must be off.
        masked: grids.some((g) => (getComputedStyle(g).maskImage || 'none') !== 'none'),
        rows: new Set(tiles.map((t) => Math.round(t.getBoundingClientRect().top))).size,
        offscreen: tiles
          .map((t) => ({ name: t.textContent.trim(), right: Math.round(t.getBoundingClientRect().right), edge: Math.round(t.parentElement.getBoundingClientRect().right) }))
          .filter((t) => t.right > t.edge + 1),
      }
    })

    expect(report.total, 'the two grids hold exactly the twelve presets').toBe(12)
    // The list scrolls up and down in the design, so the last preset has to come into view that way.
    const last = page.locator('.grd-ps-starters .grd-ps-tile').last()
    await last.scrollIntoViewIfNeeded()
    await expect(last).toBeInViewport({ ratio: 1 })
    expect(report.needsScroll, 'the preset library should not need a horizontal gesture at 1440px').toBe(false)
    expect(report.masked, 'a set that fits must not claim there is more behind a fade').toBe(false)
    expect(report.offscreen, 'presets sitting past the right edge').toEqual([])
    expect(report.rows, 'twelve presets in the side panel are two columns: six rows, no short one').toBe(6)
  })
})

test.describe('the shared rail affordance', () => {
  // One rail per shape: a preset gallery and a control ribbon.
  //
  // ── DELETED: 'home workbench tabs' (`/`, `.hw-tabs`, PHONE) ───────────────
  // What it guarded: the shared rail affordance in its TAB-STRIP shape — a
  // horizontal scroller that must keep a real scrollbar, carry the edge fade
  // while there is more to the right, and drop the fade at the end.
  //
  // Why it is gone: the home workbench is gone. `/` and `/home` render
  // src/pages/Spectrum.jsx since the route swap and src/pages/Home.jsx is
  // deleted, taking HomeWorkbench and its `.hw-tabs` strip with it — measured
  // on the built front door, `.hw-tabs` has count 0. There is no tab strip on
  // any surface to re-point it at; Spectrum's `.sp-tabs--chips` is a
  // role="group" of chips that switches a grid, not a scroller.
  //
  // Where the guarantee still lives: the affordance itself is ONE shared
  // implementation, and the two rails below exercise it end to end — the same
  // `--rail-l`/`--rail-r` custom properties, the same mask, the same
  // scrollbar-width rule — at a phone width and a tablet width. What is lost is
  // only the third SHAPE, not the contract. If a tab strip comes back on any
  // route, it belongs in this list.
  // ── DELETED: 'palette action ribbon' and 'gradient preset rail' ─────────
  // Both rails went with the rebuild to the design's drawn screens: the
  // palette toolbar is one row with an overflow and the gradient
  // presets a wrapping grid (D:79-81). No colour tool ships a scrolling rail
  // now, so the positive case of the shared affordance (fade while there is
  // more, withdrawn at the end) has no subject here; the counter-case below
  // still holds its other half.

  // ── DELETED: 'a rail that fits claims nothing — the palette ribbon' ─────
  // Its subject, `.plb-toolbar-group.rail-overflow`, went with the palette's
  // move onto the shared one-row tool toolbar, and no rail renders at 1440 on
  // any tool route now. 100-tool-toolbar-one-row holds the toolbar instead.
  test('no colour tool ships a scrolling rail', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    watch(page, 'a designer on a laptop, looking at the palette actions')
    await go(page, '/create/palette')
    await expectRendered(page)
    await expect(page.locator('.rail-overflow')).toHaveCount(0)
  })
})

test.describe('the journey can be finished, and undone, on a touch device (A5)', () => {
  // The 2026-09-03 audit measured the palette action ribbon at four touch
  // widths and found Save / export off the right edge at EVERY one of them,
  // with Undo and Reset alongside it. Save is the only route from a finished
  // palette to a file, and Undo is how a mis-tap is taken back.
  //
  // The drawn toolbar keeps them on its one row by priority: Save or share is
  // the primary and never leaves the row, undo/redo are the last actions to
  // go, then Randomise. Reset palette is an Extra tools row, one named tap away with
  // no swipe. What is asserted is exactly that, at the audit's widths.
  // Redo (priority 4) leaves the row before Undo and Randomise (5) do: on the
  // row from 360 (measured: the row has room for it from between 340 and 360 now
  // that Save or share is in the dock), in Extra tools at 320.
  // Below 768 Save or share is not on the row at all: it is the button in the
  // dock fixed to the foot of the screen (`[data-tl-dock]`), which is where the
  // thumb is, and still whole on screen.
  const ON_ROW = [
    ['Randomise', '.plb-random'],
    ['Undo', '.plb-undo'],
    ['Save or share', '.plb-save'],
  ]
  const REDO_ON_ROW_FROM = 360

  for (const width of [320, 390, 640, 641, 834]) {
    test(`Save, Undo and Randomise need no swipe, and Reset is one named tap, at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: width < 700 ? 844 : 1112 })
      watch(page, `someone finishing a palette on a ${width}px screen`)
      await go(page, '/create/palette')
      await expectRendered(page)
      const bar = page.locator('.plb [data-tool-toolbar]')
      await expect(bar).not.toHaveClass(/is-measuring/)

      const report = await bar.evaluate((el, pairs) => {
        const vw = document.documentElement.clientWidth
        const out = {}
        for (const [name, sel] of pairs) {
          // The primary is in the dock on a phone, and then must not also be on the row.
          const inDock = name === 'Save or share' && vw < 768
          if (inDock && el.querySelector(sel)) { out[name] = { missing: true, doubled: true }; continue }
          const btn = (inDock ? document.querySelector('[data-tl-dock]') : el).querySelector(sel)
          if (!btn || btn.offsetParent === null) { out[name] = { missing: true }; continue }
          const b = btn.getBoundingClientRect()
          out[name] = { inside: b.left >= -1 && b.right <= vw + 1 && b.width > 0, box: [Math.round(b.left), Math.round(b.right)] }
        }
        return { vw, controls: out, scrolls: el.scrollWidth > el.clientWidth + 1 }
      }, width >= REDO_ON_ROW_FROM ? [...ON_ROW, ['Redo', '.plb-redo']] : ON_ROW)

      expect(report.scrolls, 'the toolbar is a row, never a scroller').toBe(false)
      for (const name of Object.keys(report.controls)) {
        const c = report.controls[name]
        expect(c.missing, `${name} should be ${name === 'Save or share' && width < 768 ? 'in the dock only' : 'on the toolbar row'} at ${width}px${c.doubled ? ' (it is also on the row)' : ''}`).toBeFalsy()
        expect(c.inside, `${name} must be whole on screen at ${width}px: ${JSON.stringify(c.box)} of ${report.vw}`).toBe(true)
      }

      // Reset: the overflow names it, and pressing it resets.
      const before = await page.locator('.plb-col .plb-hex').allTextContents()
      await bar.getByRole('button', { name: 'Extra tools' }).click()
      const tools = page.getByRole('dialog', { name: 'Extra tools' })
      // Redo is never lost: where it is off the row, it is a named row here.
      if (width < REDO_ON_ROW_FROM) await expect(tools.getByRole('button', { name: 'Redo', exact: true }), `Redo is off the row at ${width}px, so Extra tools must list it`).toBeVisible()
      await tools.getByRole('button', { name: 'Reset palette' }).click()
      await expect.poll(async () => (await page.locator('.plb-col .plb-hex').allTextContents()).join()).not.toBe(before.join())
    })
  }

  test('the icon-only controls keep their accessible names on a phone', async ({ page }) => {
    // Below 768px the row's buttons drop their words for their icons, which is
    // what buys the room. That trades a visible word for a visible BUTTON and
    // must not trade away the name a screen reader reads.
    await page.setViewportSize({ width: 390, height: 844 })
    watch(page, 'a screen-reader user on a phone')
    await go(page, '/create/palette')
    await expectRendered(page)
    const bar = page.locator('.plb [data-tool-toolbar]')
    await expect(bar).not.toHaveClass(/is-measuring/)

    for (const name of ['Undo', 'Randomise', 'Explore palettes and brands', 'Extra tools']) {
      await expect(bar.getByRole('button', { name, exact: true })).toHaveCount(1)
    }
    // Save or share is the dock's button on a phone, under the same name, and not on the row.
    await expect(page.locator('[data-tl-dock]').getByRole('button', { name: 'Save or share', exact: true })).toHaveCount(1)
    await expect(bar.getByRole('button', { name: 'Save or share', exact: true })).toHaveCount(0)
    // Redo is on the row at 390 under the same name; at 320 it is in Extra tools (above).
    await expect(bar.getByRole('button', { name: 'Redo', exact: true })).toHaveCount(1)
    const labelHidden = await bar.evaluate((el) => ({
      randomise: getComputedStyle(el.querySelector('.plb-random .tl-btn-label')).display,
      tools: getComputedStyle(el.querySelector('.tl-more-btn .tl-btn-label')).display,
    }))
    expect(labelHidden.randomise, 'Randomise should be icon-only at 390px').toBe('none')
    expect(labelHidden.tools, 'Extra tools should be icon-only at 390px').toBe('none')
  })
})
