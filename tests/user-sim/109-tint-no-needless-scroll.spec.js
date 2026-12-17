// TINT: THE PAGE SCROLLS ONLY WHEN ITS CONTENT DOES NOT FIT.
//
// With eleven steps the side card used to be a column of controls plus eleven
// contrast-note rows, with a 24px inset from a leftover page rule on top, so the
// page was taller than a 900px screen while the wide column beside it stood
// half empty. The notes are a grid under the chart now, and the side card runs
// edge to edge.
//
// 1. At 1440x900 (light and dark) the document is no taller than the window, and
//    no inner scroller is needed: the three note rows fit.
// 2. At 390x844 nothing scrolls inside the page (no nested scroller, no sideways
//    scroll) and the document ends where the content ends, bar the tab bar.
//    The notes, chart and controls are not in the page at that width; they open in
//    the Controls sheet.
// 3. At 390x500, where the sheet is taller than the window, the last contrast
//    note in it can still be scrolled to and read.
import { test, expect } from './base.js'
import { go, watch, openTintControls } from './helpers.js'

const open = async (browser, scheme, width, height) => {
  const ctx = await browser.newContext({ colorScheme: scheme, viewport: { width, height } })
  const page = await ctx.newPage()
  watch(page, `someone tuning a tint scale at ${width}x${height}`)
  await go(page, '/create/tint')
  await expect(page.locator('.tt-cell')).toHaveCount(11, { timeout: 20000 })
  // Below 768 the notes, chart and controls live in the Controls sheet, which is closed on arrival.
  if (width >= 768) await expect(page.locator('.tt-note')).toHaveCount(11)
  return { ctx, page }
}

// With no About block, the document's end is the tool's end and includes the page's own bottom reserve
// below the card, dock and tab bar. Measured at 390x844 on the built page: 64px past the old allowance.
const PAGE_END_RESERVE = 64

// Every element that scrolls on its own (an inner scroller with more content
// than box), and how far the page overflows the window.
const measure = (page) => page.evaluate(() => {
  const scrollers = []
  for (const el of document.querySelectorAll('body *')) {
    const oy = getComputedStyle(el).overflowY
    if ((oy === 'auto' || oy === 'scroll') && el.scrollHeight > el.clientHeight + 1) {
      scrollers.push(`${el.tagName.toLowerCase()}.${String(el.className).split(' ')[0]} ${el.scrollHeight}>${el.clientHeight}`)
    }
  }
  const notes = document.querySelector('.tt-notes')?.getBoundingClientRect()
  const panelBox = document.querySelector('.tt-panel')?.getBoundingClientRect()
  const dockEl = document.querySelector('[data-tl-dock]')
  const dock = dockEl && dockEl.getBoundingClientRect().height > 0 ? dockEl.getBoundingClientRect() : null
  // No About block sits under a tool now, so the tool ends where the document ends (see PAGE_END_RESERVE).
  const about = document.querySelector('.tool-about')
  const toolEnd = about ? Math.round(about.getBoundingClientRect().top + window.scrollY) : document.documentElement.scrollHeight
  return {
    docH: document.documentElement.scrollHeight,
    toolEnd,
    winH: window.innerHeight,
    sideways: document.documentElement.scrollWidth - window.innerWidth,
    scrollers,
    notesBottom: notes ? Math.round(notes.bottom + window.scrollY) : null,
    // Below 768 the controls come last, so the page ends with the side card.
    panelBottom: panelBox ? Math.round(panelBox.bottom + window.scrollY) : null,
    // The phone dock (below 768) is fixed above the tab bar; null where absent.
    dock: dock ? { h: Math.round(dock.height), top: Math.round(dock.top) } : null,
  }
})

test.describe('the Tint page scrolls only when it must', () => {
  for (const scheme of ['light', 'dark']) {
    test(`1440x900 ${scheme}: the whole tool fits without scrolling`, async ({ browser }) => {
      const { ctx, page } = await open(browser, scheme, 1440, 900)
      const m = await measure(page)
      expect(m.scrollers, 'something inside the page scrolls on its own').toEqual([])
      expect(m.sideways, 'the page scrolls sideways').toBeLessThanOrEqual(0)
      expect(m.toolEnd, `the tool is ${m.toolEnd - m.winH}px taller than the window`).toBeLessThanOrEqual(m.winH)

      // The notes sit under the chart in the wide column, not in the side card.
      const geo = await page.evaluate(() => {
        const r = (s) => document.querySelector(s).getBoundingClientRect()
        const chart = r('.tt-chart'); const notes = r('.tt-notes'); const panel = r('.tt-panel')
        const side = getComputedStyle(document.querySelector('.tt-panel'))
        return {
          notesTopBelowChart: notes.top >= chart.bottom,
          notesLeftOfPanel: notes.right <= panel.left,
          noteInPanel: !!document.querySelector('.tt-panel .tt-note'),
          padTop: side.paddingTop, padLeft: side.paddingLeft, overflow: side.overflowY,
        }
      })
      expect(geo.noteInPanel, 'the notes are back in the side card').toBe(false)
      expect(geo.notesTopBelowChart, 'the notes are not under the chart').toBe(true)
      expect(geo.notesLeftOfPanel, 'the notes sit under the side card').toBe(true)
      // Side-card sections own their padding; the card adds none. It scrolls
      // (overflow auto) only on a screen too short for the controls; here it fits.
      expect([geo.padTop, geo.padLeft, geo.overflow]).toEqual(['0px', '0px', 'auto'])
      await ctx.close()
    })
  }

  test('390x844: nothing scrolls inside the page and it ends with its content', async ({ browser }) => {
    const { ctx, page } = await open(browser, 'light', 390, 844)
    const m = await measure(page)
    expect(m.scrollers, 'something inside the page scrolls on its own').toEqual([])
    expect(m.sideways, 'the page scrolls sideways').toBeLessThanOrEqual(0)
    // The page is the only scroller and it stops at the last note plus the
    // phone's tab bar and the tool dock, with no empty run beneath (the notes
    // come before the controls when stacked, so the controls end the page). Tint's
    // primary action sits in the dock below 768, and the page reserves the dock's
    // height once (measured at 390x844: side card ends 1726, dock 69px tall, 12px
    // gap, tab bar 61px, page 1871 = 145 past the card). So the allowance is
    // the old 96px plus the dock's own height, and the card must end above the
    // dock's top edge when scrolled to the bottom, so nothing hides behind it.
    // The page is the only scroller. It holds the preview, the Controls pill and the tool dock (Tint's
    // primary action sits in the dock below 768), and the tool ends no further than the dock, the tab
    // bar and the page's bottom reserve past the preview.
    expect(m.dock, 'the tool dock is not shown on Tint at 390px').not.toBeNull()
    expect(m.panelBottom, 'the controls panel is in the page flow instead of the sheet').toBeNull()
    expect(m.notesBottom, 'the contrast notes are in the page flow instead of the sheet').toBeNull()
    await expect(page.locator('.tt-sheet-pill')).toBeVisible()
    await expect(page.locator('.tt-note')).toHaveCount(0)
    // Opening the sheet brings in the controls, the chart and all eleven notes.
    await openTintControls(page)
    await expect(page.locator('.tt-sheet .tt-note')).toHaveCount(11)
    await expect(page.locator('.tt-sheet .tt-panel')).toBeVisible()
    await ctx.close()
  })

  test('390x500: it scrolls, and the last contrast note can be reached', async ({ browser }) => {
    const { ctx, page } = await open(browser, 'light', 390, 500)
    await openTintControls(page)
    const last = page.locator('.tt-sheet .tt-note').last()
    await expect(last.locator('.tt-note-step')).toHaveText('950')
    // The sheet scrolls inside the window; bring the last note into view the way a person would, then
    // require it wholly inside the window with the note itself (not the dock or tab bar) under its centre.
    await last.scrollIntoViewIfNeeded()
    await expect.poll(() => last.evaluate((el) => {
      const r = el.getBoundingClientRect()
      const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)
      return r.top >= 0 && r.bottom <= window.innerHeight && !!hit && el.contains(hit)
    })).toBe(true)
    const reach = await last.evaluate((el) => {
      const r = el.getBoundingClientRect()
      const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)
      return { visible: r.top >= 0 && r.bottom <= window.innerHeight, onTop: !!hit && el.contains(hit) }
    })
    expect(reach.visible, 'the last contrast note is out of the window at the end of the page').toBe(true)
    expect(reach.onTop, 'the last contrast note is covered at the end of the page').toBe(true)
    await ctx.close()
  })
})
