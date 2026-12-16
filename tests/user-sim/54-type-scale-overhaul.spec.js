// The Type Scale overhaul, in a browser.
//
// #type-scale-ui-overhaul. The type scale UI looked AI generated and needed a
// user-centric redesign.
//
// Every assertion here is a thing that was true of the page BEFORE the change
// and must stay false, or a wiring that the change introduced and that a green
// build would not notice breaking. The diagnosis behind each one is in the
// comments in src/pages/TypeScale.jsx beside the markup it removed.
//
// WHY THESE ARE WIRING TESTS. Twice in this repo a correct fix shipped beside a
// test that exercised a helper in isolation, so reverting the actual call site
// passed the whole suite. The two tests below that matter most — the ratio and
// the preview text — assert that a CONTROL moves a RENDERED THING, not that a
// pure function returns the right number. `fitTypePreviewSize` and `stepPx`
// have their own unit tests; this file has none of that.

import fs from 'node:fs'
import { test, expect } from './base.js'
import { chooseMenuOption, go, watch } from './helpers.js'
import { settleTypeScaleView, showTypeScaleLadder, showTypeScalePage } from './type-scale-view.js'

// The visible one. Type Scale keeps a second, hidden ladder in no case, but the
// rail and the ladder both carry `.seg-label` and `.tsc-select`, and a
// disclosure that is closed leaves its controls in the DOM at 0x0 — a
// querySelector that does not filter would measure one of those.
const visible = (page, sel) => page.locator(sel).filter({ visible: true })

test.describe('Type Scale · the overhaul', () => {
  test('the generated furniture is gone from the masthead', async ({ page }) => {
    watch(page, 'the founder re-reading the page he marked AI')
    await go(page, '/create/type-scale')

    // 1. THE TAXONOMY EYEBROW. Marked as an AI tell on the Font Gallery
    //    and deleted from every tool masthead #382 reached. It did not reach
    //    this page, so "Create / Typography" was still here.
    await expect(page.locator('.tsc-page .sec-h-eyebrow')).toHaveCount(0)
    await expect(page.getByText('Create / Typography', { exact: true })).toHaveCount(0)

    // 2. THE FIGURE STRIP. Five cells of equal weight — the same motif as the
    //    three-up strip #382 deleted from the Gallery, and every one of its
    //    figures was restated within 150px of it.
    await expect(page.locator('.tsc-status')).toHaveCount(0)

    // 3. THE NUMBERED BADGES. 01 / 02 / 03, which at 1344px+ read RIGHT TO
    //    LEFT because the grid put the rail on the right of the ladder.
    await expect(page.locator('.tsc-section-num')).toHaveCount(0)

    // 4. THE DISPLAY h1. On a page about type, the largest type on it was the
    //    one string the visitor cannot change. The ladder is the loudest thing
    //    here now, so the title must be smaller than the top step it sits over.
    await showTypeScaleLadder(page) // the screen opens on Page; the ladder is the Scale view
    await expect(page.locator('.tsc-row-text.is-loading')).toHaveCount(0)
    const fontPx = (sel) => page.locator(sel).first().evaluate(el => parseFloat(getComputedStyle(el).fontSize))
    const h1 = await fontPx('[data-tool-toolbar] h1')
    // The top step prints its number as the first thing in the row: 15 x 1.618^4.
    await expect.poll(() => fontPx('.tsc-row-text'), 'the top step settles at its own size').toBeGreaterThan(40)
    const topStep = await fontPx('.tsc-row-text')
    expect(h1, 'the masthead h1 is no longer display-sized').toBeLessThan(40)
    expect(h1, 'the specimen outranks the page title on a page about type').toBeLessThan(topStep)

    // 5. THE APHORISM over the cross-links.
    await expect(page.getByText('A scale is half the system', { exact: false })).toHaveCount(0)
    await expect(page.locator('.tsc-more-kicker')).toHaveCount(0)
  })

  test('the scale bar is the two numbers, and they drive the ladder', async ({ page }) => {
    watch(page, 'designer choosing a base and a ratio')

    // The controls that make the scale are adjacent to the ladder they drive at
    // every width. Stacked, the bar is above the ladder. In the 1440 split the
    // panel is the column beside the ladder, so the bar cannot be above it: it
    // has to start level with it instead, not below it or after it.
    for (const [w, h] of [[1440, 900], [1200, 900], [768, 1024]]) {
      await page.setViewportSize({ width: w, height: h })
      await go(page, '/create/type-scale')
      await showTypeScaleLadder(page) // the screen opens on Page; the ladder is the Scale view
      const bar = await page.locator('.tsc-scale-bar').evaluate(el => { const r = el.getBoundingClientRect(); return { top: r.top, left: r.left } })
      const ladder = await page.locator('.tsc-ladder').evaluate(el => { const r = el.getBoundingClientRect(); return { top: r.top, right: r.right } })
      // The split is retired: the scale bar leads the ladder at every width.
      expect(bar.top, `${w}px: the scale bar leads the ladder`).toBeLessThan(ladder.top)
    }
    await page.setViewportSize({ width: 1440, height: 900 })
    await go(page, '/create/type-scale')
    await showTypeScaleLadder(page)

    // WIRING. The ratio is a control in the bar; the range beside it and the
    // top row of the ladder are both computed from it. The scale opens on base 15,
    // golden ratio 1.618, four steps up and one down, to two decimals:
    // 15 x 1.618^4 = 102.8 and 15 / 1.618 = 9.27; then 15 x 1.5^4 = 75.94 and
    // 15 / 1.5 = 10; then 20 x 1.5^4 = 101.25.
    const range = page.locator('.tsc-scale-range')
    const largest = page.locator('.tsc-row').first().locator('.tsc-row-num')
    await expect(range).toHaveText('6 steps, 9.27px to 102.8px')
    await expect(largest).toHaveText(/^102\.8 \//)

    await chooseMenuOption(page, page.getByLabel('Scale ratio'), '1.5')
    await expect(range).toHaveText('6 steps, 10px to 75.94px')
    await expect(largest).toHaveText(/^75\.94 \//)

    // And the base, from its own control in the same bar.
    await page.locator('#tsc-base + .snapv-value').click()
    await page.getByRole('spinbutton', { name: /Base font size/ }).fill('20')
    await page.getByRole('spinbutton', { name: /Base font size/ }).press('Enter')
    await expect(page.locator('#tsc-base + .snapv-value')).toHaveText('20 px')
    await expect(largest).toHaveText(/^101\.25 \//)
  })

  test('the panel is a card above the ladder when stacked, and the ladder is the left column beside it', async ({ page }) => {
    watch(page, 'designer on a laptop and on a phone')

    // Below 1024 the panel (Base, Ratio, families) leads, in the source as well
    // as on screen: 187-type-scale-ladder checks the source order. From 1024 the
    // ladder takes the wide left column and the panel the right.
    for (const [w, h] of [[1440, 900], [1200, 900], [768, 1024], [390, 844]]) {
      await page.setViewportSize({ width: w, height: h })
      await go(page, '/create/type-scale')
      const order = await page.evaluate(() => {
        const out = document.querySelector('.tsc-output').getBoundingClientRect()
        const cfg = document.querySelector('.tsc-config').getBoundingClientRect()
        return { outTop: Math.round(out.top), cfgTop: Math.round(cfg.top), outLeft: Math.round(out.left), cfgLeft: Math.round(cfg.left) }
      })
      if (order.outTop === order.cfgTop) {
        // Two columns: the ladder takes the wide left column.
        expect(order.outLeft, `${w}px: the ladder is the left column`).toBeLessThan(order.cfgLeft)
      } else {
        expect(order.cfgTop, `${w}px: the panel (Base, Ratio, families) is a card above the ladder when stacked`).toBeLessThan(order.outTop)
      }
    }
  })

  // At 1440 the ladder and the page are side by side; at 1024 Page is a view of
  // its own behind the switch. The control has to drive both previews either way.
  for (const [w, h] of [[1440, 900], [1024, 800]]) {
    test(`preview text replaces the specimen in the ladder and in the page preview at ${w}`, async ({ page }) => {
      watch(page, 'designer checking the scale against their own words')
      await page.setViewportSize({ width: w, height: h })
      await go(page, '/create/type-scale')

      // The homepage Typography panel and Font Pair have both had this control
      // all along. The tool whose only job is judging sizes did not.
      // The heading rows read "Loading <family>" until the face is in.
      await showTypeScaleLadder(page) // the screen opens on Page
      const rows = page.locator('.tsc-row-text')
      await expect(page.locator('.tsc-row-text.is-loading')).toHaveCount(0)
      // The two steps drawn at 49px or more show only the first word of the line;
      // the other four hold the whole of it.
      const FIRST_WORD_ROWS = 2
      await expect(rows.first()).toHaveText('Build')
      // The smallest step also prints its "Under 12px" note inside the row.
      await expect(rows.last()).toHaveText(/^Build the kit once\./)
      await showTypeScalePage(page)
      await expect(page.locator('.tpv-host .ps-pane-stage .tv-hf .tv-t').first()).toContainText('Modular type scales') // the preview's own default title
      await showTypeScaleLadder(page)

      // Exact: the 390 settings sheet's name also contains "preview text".
      await page.getByLabel('Preview text', { exact: true }).fill('Checkout · 3 items')

      // WIRING, and the point of the control: EVERY step takes the words, so the
      // question "is this size usable for this string" can be asked at all six.
      const count = await rows.count()
      expect(count).toBe(6)
      for (let i = 0; i < count; i++) {
        await expect(rows.nth(i)).toHaveText(i < FIRST_WORD_ROWS ? 'Checkout' : /^Checkout · 3 items/)
      }
      // One string, both previews.
      await showTypeScalePage(page)
      await expect(page.locator('.tpv-host .ps-pane-stage .tv-hf .tv-t').first()).toContainText('Checkout · 3 items')
      await showTypeScaleLadder(page)

      // Emptying it falls back to the default line rather than to nothing.
      await page.getByLabel('Preview text', { exact: true }).fill('')
      await expect(rows.first()).toHaveText('Build')
      await expect(rows.last()).toHaveText(/^Build the kit once\./)
    })
  }

  test('fine tuning is closed on arrival and every control is still reachable', async ({ page }) => {
    watch(page, 'designer who needs letter spacing')
    // Serve the full catalogue: without it the page shows the bundled-list notice, which pushes the panel under the docked bar.
    const catalogue = JSON.parse(fs.readFileSync(new URL('../../public/data/font-catalogue.json', import.meta.url), 'utf8'))
    await page.route('**/api/fonts', (r) => r.fulfill({ json: catalogue }))
    await go(page, '/create/type-scale')
    // The side-by-side split is retired, so the Scale / Page / Code switch is there at 1440 too.
    expect(await settleTypeScaleView(page)).toBe('switch')

    const toggle = page.getByRole('button', { name: 'Fine tuning' })
    await expect(toggle).toHaveAttribute('aria-expanded', 'false')

    // Closed means closed: nothing inside is reachable, and in particular the
    // fluid/fixed pair must not answer to the preview width switch's class.
    await expect(visible(page, '.tsc-mode-btn')).toHaveCount(0)
    await expect(page.locator('.tsc-config').getByRole('tab')).toHaveCount(0)
    await expect(page.locator('#tsc-round')).toBeHidden()

    await toggle.click()
    await expect(page.getByRole('button', { name: 'Hide fine tuning' })).toHaveAttribute('aria-expanded', 'true')

    // NOTHING WAS REMOVED FROM THE TOOL. Every control that was in the flat
    // 13-item rail is still here, still labelled, still driving the maths.
    for (const id of ['tsc-up', 'tsc-down', 'tsc-mbase', 'tsc-mratio', 'tsc-leading', 'tsc-htrack', 'tsc-btrack', 'tsc-round']) {
      await expect(page.locator(`#${id}`), `${id} survives the disclosure`).toBeVisible()
    }
    await expect(visible(page, '.tsc-mode-btn')).toHaveCount(2)
    // Opening the disclosure adds buttons, never tabs.
    await expect(page.locator('.tsc-config').getByRole('tab')).toHaveCount(0)

    // And it still drives the maths from in there. The scale opens exact to two
    // decimals; the second step shows the rounding: 15 x 1.618^3 = 63.54 exact
    // and 64 on whole pixels.
    await showTypeScaleLadder(page) // the screen opens on Page
    const second = page.locator('.tsc-row').nth(1).locator('.tsc-row-num')
    await expect(second).toHaveText(/^63\.54 \//)
    await chooseMenuOption(page, page.getByLabel('Rounding'), 'whole')
    await expect(second).toHaveText(/^64 \//)
  })
})
