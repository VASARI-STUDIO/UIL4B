// The Palette Builder toolbar, measured across the widths reported.
//
// ─────────────────────────────────────────────────────────────────────────────
// THE FAULT
// ─────────────────────────────────────────────────────────────────────────────
// Two reported screenshots.
//   DESKTOP: the toolbar "is a run of icon-only buttons of uneven weight and
//   spacing sitting beside two labelled buttons and a select, and it reads as
//   unresolved rather than designed."
//   NARROW (662px, device toolbar): "the row overflows — Save/export, Image,
//   Explore, Preview, Vision type and Gradient are visible with the row clipped
//   mid-control."
//
// Measured before the change, `.plb-toolbar-group.rail-overflow` scrollWidth
// over clientWidth, at 21 widths:
//     >=1180   712/712   one row, 57px           correct
//     981-1080 712/712   the rail FITS and the toolbar wrapped to 105px
//     769-960  1033/425-551  the shipped swipeable ribbon
//     <=768    964/366-744   TWO ROWS and the rail still clipped 3 to 6
//
// ─────────────────────────────────────────────────────────────────────────────
// WHAT THIS PINS NOW
// ─────────────────────────────────────────────────────────────────────────────
// The palette's toolbar is the design's drawn one (D:947-1015) on
// the shared ToolToolbar, which measures its row and moves what does not fit
// into a "Extra tools" overflow (a toolbar never wraps and never
// scrolls). There is no rail, 769–960 swipeable band or utils/toolbarFit.js.
// The original report is still the test: nothing clipped mid-row at
// 662px or near it, one row on a laptop, and everything that left the row
// reachable by name.
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'

const BAR = '.plb [data-tool-toolbar]'

/** Toolbar geometry plus every painted control that is not fully inside it. */
const shape = (page) => page.evaluate((sel) => {
  const bar = document.querySelector(sel)
  const r = bar.getBoundingClientRect()
  const btns = [...bar.querySelectorAll('button, a, select')]
    .filter(b => b.offsetParent !== null && b.getBoundingClientRect().width > 0)
  return {
    toolbarH: Math.round(r.height),
    scrolls: bar.scrollWidth > bar.clientWidth + 1,
    controls: btns.length,
    offRow: btns
      .filter(b => { const x = b.getBoundingClientRect(); return x.right > r.right + 0.5 || x.left < r.left - 0.5 })
      .map(b => (b.getAttribute('aria-label') || b.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 18)),
  }
}, BAR)

const settle = async (page) => {
  await expect(page.locator(BAR)).not.toHaveClass(/is-measuring/)
  await page.waitForTimeout(120)
}

test.describe('palette toolbar fits the row it is given', () => {
  test.beforeEach(async ({ page }) => { watch(page, 'a designer on a narrow laptop') })

  test('THE REPORT: nothing is clipped at 662px, or anywhere near it', async ({ page }) => {
    await go(page, '/create/palette')
    await expect(page.locator(BAR)).toBeVisible()
    const bad = []
    for (const width of [600, 640, 641, 662, 700, 768]) {
      await page.setViewportSize({ width, height: 900 })
      await settle(page)
      const s = await shape(page)
      expect(s.controls, `${width}px: the row measured no controls, so this proves nothing`).toBeGreaterThan(3)
      if (s.offRow.length) bad.push(`${width}px: ${s.offRow.join(', ')} past the toolbar's edge`)
      if (s.scrolls) bad.push(`${width}px: the toolbar scrolls`)
      await expect(page.locator(BAR).getByRole('button', { name: 'Extra tools' }), `${width}px keeps its overflow`).toBeVisible()
    }
    expect(bad, `controls clipped mid-row:\n  ${bad.join('\n  ')}`).toEqual([])
  })

  test('the overflow control is a WORD on a laptop, and a named icon on a phone', async ({ page }) => {
    // The desktop half of the report is a run of icon-only buttons reading as
    // unresolved; answering an overflow with one more glyph would deepen it
    // (Mobbin: Substack collapses its editor toolbar to "More"). Below 768px
    // the drawn toolbar drops every button's words for its icon (D:73), and
    // the overflow follows the row it sits on.
    const trigger = page.locator(BAR).getByRole('button', { name: 'Extra tools' })
    for (const width of [1000, 1440]) {
      await page.setViewportSize({ width, height: 900 })
      await go(page, '/create/palette')
      await settle(page)
      await expect(trigger).toBeVisible()
      const text = (await trigger.innerText()).trim()
      expect(text, `${width}px: the trigger renders no visible word`).toMatch(/tools/i)
    }
    await page.setViewportSize({ width: 662, height: 900 })
    await settle(page)
    await expect(trigger, 'the icon keeps its name').toHaveAccessibleName('Extra tools')
  })

  test('what left the row is in Extra tools, named, and works', async ({ page }) => {
    await page.setViewportSize({ width: 662, height: 900 })
    await go(page, '/create/palette')
    await settle(page)
    await page.locator(BAR).getByRole('button', { name: 'Extra tools' }).click()
    const panel = page.getByRole('dialog', { name: 'Extra tools' })
    await expect(panel).toBeVisible()
    // Always in Extra tools, at every width.
    for (const name of ['Open in Gradient', 'History', 'Reset palette']) {
      await expect(panel.getByRole('button', { name, exact: true })).toBeVisible()
    }
    // Toolbar priorities: Undo, Randomise and Suggest 5; Seed and Redo 4; Preview 3;
    // Explore and Back 2; System 1; Vision 0. Under 768 Preview is an
    // Extra tools row only. Which of the rest have left depends on the room: Create
    // tool primaries sit in the phone dock below 768, so the row has the whole
    // width and Explore (2) and Back to all tools (2) fit at 662 (measured), where
    // before the dock Explore was in Extra tools. So this does not pin which side
    // each is on; it pins that every movable control is in exactly ONE place, the
    // row or Extra tools, never lost and never doubled.
    await expect(page.locator(BAR).getByRole('button', { name: 'Preview', exact: true }), 'Preview is not on the row at 662px').toHaveCount(0)
    await expect(panel.getByRole('button', { name: 'Preview', exact: true }), 'Preview is in Extra tools').toBeVisible()
    const where = {}
    for (const [key, role, name] of [
      ['Explore', 'button', 'Explore palettes and brands'],
      ['Back to all tools', 'link', 'Back to all tools'],
    ]) {
      const onRow = await page.locator(BAR).getByRole(role, { name, exact: true }).count()
      const inPanel = await panel.getByRole('button', { name, exact: true }).count()
      where[key] = onRow ? 'row' : 'Extra tools'
      expect(onRow + inPanel, `${key} is on the row (${onRow}) or in Extra tools (${inPanel}), exactly once`).toBe(1)
    }
    test.info().annotations.push({ type: 'placement at 662px', description: JSON.stringify(where) })
    // And at 662 the row has handed over its lowest-priority control too: the
    // Vision select (priority 0) is here, not on the row. With From image off the
    // row, the System select (also 0) fits at 662 (measured), so it is pinned to
    // exactly one place.
    const bar = page.locator(BAR)
    await expect(bar.getByRole('button', { name: 'Colour vision check' }), 'Colour vision check left the row').toHaveCount(0)
    await expect(panel.getByRole('button', { name: 'Colour vision check' }), 'Colour vision check is in Extra tools').toBeVisible()
    const sysRow = await bar.getByRole('button', { name: 'Colour system' }).count()
    const sysPanel = await panel.getByRole('button', { name: 'Colour system' }).count()
    expect(sysRow + sysPanel, `Colour system is on the row (${sysRow}) or in Extra tools (${sysPanel}), exactly once`).toBe(1)
    // What is in Extra tools does something: Open in Gradient hands the palette on.
    await panel.getByRole('button', { name: 'Open in Gradient', exact: true }).click()
    await expect(page).toHaveURL(/\/create\/gradient/)
  })

  test('Explore and Preview are on the row where it has room, and in Extra tools where it has not', async ({ page }) => {
    // Explore (5, the priority the old Suggest button had) stays on the row with
    // Undo, Redo and Randomise at every width from 768. Preview (3) is among the
    // first to leave: it joins the row from about 860px. At 768 it lives in Extra
    // tools; at 1024 and up it is a button on the row and Extra tools no longer
    // lists it.
    const bar = page.locator(BAR)
    const onRow = (name) => bar.getByRole('button', { name, exact: true })
    const panel = page.getByRole('dialog', { name: 'Extra tools' })
    const names = ['Explore palettes and brands', 'Preview']
    await go(page, '/create/palette')

    for (const width of [768, 1024]) {
      const previewOnRow = width === 1024
      await page.setViewportSize({ width, height: 900 })
      await settle(page)
      // Explore takes the priority the separate Suggest button had, so it stays on the row.
      await expect(onRow('Explore palettes and brands'), `${width}px: Explore stays on the row`).toHaveCount(1)
      // What does not leave first is still there.
      for (const name of ['Undo', 'Redo', 'Randomise', 'Explore palettes and brands']) await expect(onRow(name), `${width}px: ${name} stays on the row`).toBeVisible()
      await expect(onRow('Preview'), `${width}px: Preview ${previewOnRow ? 'is on' : 'left'} the row`).toHaveCount(previewOnRow ? 1 : 0)
      await bar.getByRole('button', { name: 'Extra tools' }).click()
      await expect(panel.getByRole('button', { name: 'Explore palettes and brands', exact: true }), `${width}px: Explore is not doubled in Extra tools`).toHaveCount(0)
      await expect(panel.getByRole('button', { name: 'Preview', exact: true }), `${width}px: Preview is in Extra tools only when off the row`).toHaveCount(previewOnRow ? 0 : 1)
      await page.keyboard.press('Escape')
      await onRow('Explore palettes and brands').click()
      await expect(page.getByRole(width >= 1024 ? 'complementary' : 'dialog', { name: 'Explore palettes and brands' })).toBeVisible()
      await expect(page.getByRole('tab', { name: 'Suggested', selected: true })).toBeVisible()
      await page.keyboard.press('Escape')
    }

    for (const width of [1280, 1440]) {
      await page.setViewportSize({ width, height: 900 })
      await settle(page)
      for (const name of names) await expect(onRow(name), `${width}px: ${name} is a button on the row`).toBeVisible()
      for (const name of ['Undo', 'Redo', 'Randomise', 'Explore palettes and brands']) await expect(onRow(name), `${width}px: ${name} stays on the row`).toBeVisible()
      await bar.getByRole('button', { name: 'Extra tools' }).click()
      for (const name of names) await expect(panel.getByRole('button', { name, exact: true }), `${width}px: ${name} is not doubled in Extra tools`).toHaveCount(0)
      await page.keyboard.press('Escape')
      await expect(panel).toHaveCount(0)
    }
    await onRow('Preview').click()
    await expect(page.getByRole('dialog', { name: 'Palette preview' })).toBeVisible()
  })

  test('one row on every laptop and tablet width, nothing clipped', async ({ page }) => {
    // The band nobody had reported was 981–1080, where the old toolbar wrapped
    // to 105px; 769–960 was a swipeable ribbon. Both are one row now.
    await go(page, '/create/palette')
    for (const width of [769, 834, 900, 960, 981, 1000, 1080, 1180, 1440]) {
      await page.setViewportSize({ width, height: 900 })
      await settle(page)
      const s = await shape(page)
      // The drawn toolbar is 61px (9px padding, the 42px undo tray, a hairline).
      expect(s.toolbarH, `${width}px should be one row, not a wrap`).toBeLessThanOrEqual(62)
      expect(s.scrolls, `${width}px must not need a scroller`).toBe(false)
      expect(s.offRow, `${width}px should clip nothing`).toEqual([])
    }
  })
})
