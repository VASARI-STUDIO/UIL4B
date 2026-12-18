// The type previews' tables must not give "." and "," a digit's width when the page font is
// Schibsted Grotesk.
//
// Why: Schibsted's OpenType `tnum` sets "." "," ":" at 574 units, against about 250 proportional (2.3 times
// wider). The tables used to set `font-variant-numeric: tabular-nums` on whole cells, so a ratio read
// "1 . 618" and a note read "Few steps , big jumps" whenever Schibsted was the body face.
//
// Seam: the real tools. Schibsted is chosen through each tool's own font browser (Browse body family),
// the Article, App screen and Steps tables are opened as a visitor opens them, and every "." and ","
// in a table cell is measured with a DOM Range, one character at a time. A punctuation box that is wider
// than 0.6 of the widest digit in the cell (or, for a cell with no digit, in its table) fails. Lining
// figures put "." at about 0.4 of the widest digit; tabular ones put it at about 1.0, so 0.6 separates the two.
//
// Tables: Font Pair has one in Article (not on a phone) and one in App screen; Type Scale has one in Article and one in Steps
// (its App screen has none).
//
// Seen to fail: put `font-variant-numeric:tabular-nums` back on `.tv-art table` (type-scenes.css), and every
// Article test below fails; the same on `.tv-ui table` fails the App screen, and on `.tv-stp table` the Steps.
import fs from 'node:fs'
import { test, expect } from './base.js'
import { go, signIn, watch } from './helpers.js'

const CATALOGUE = JSON.parse(fs.readFileSync(new URL('../../public/data/font-catalogue.json', import.meta.url), 'utf8'))
const FAMILY ='Schibsted Grotesk'
const MAX_PUNCT_OF_DIGIT = 0.6

const TOOLS = [
  { name: 'Font Pair', route: '/create/font-pair', host: 'font-pair', scenes: ['Article', 'App screen'] },
  { name: 'Type Scale', route: '/create/type-scale', host: 'type-scale', scenes: ['Article', 'Steps'] },
]

// Choose Schibsted as the BODY family (the tables are set in it) through the tool's own font browser.
async function chooseSchibstedBody(page, tool, width) {
  // Serve the full catalogue, so the browser lists every family.
  await page.route('**/api/fonts', (r) => r.fulfill({ json: CATALOGUE }))
  await go(page, tool.route)
  if (width < 1024) {
    // Under 1024 the family pickers live in a sheet the dock opens.
    const opener = tool.name === 'Type Scale'
      ? page.getByRole('button', { name: /Scale, families and fine tuning/ })
      : page.getByRole('button', { name: /^Body family, .*Change/ }).first()
    await opener.click()
  }
  const trigger = tool.name === 'Font Pair' || width < 1024
    ? page.getByRole('button', { name: 'Browse body family' }).first()
    : page.locator('.typ-picker-trigger').nth(1)
  await trigger.click()
  const dialog = page.locator('.fbd-dialog')
  await expect(dialog).toBeVisible()
  await dialog.getByLabel('Search font families').fill(FAMILY)
  await dialog.locator('.fbd-card', { hasText: FAMILY }).first().locator('.fbd-tile').click()
  await expect(dialog).toHaveCount(0)
  if (width < 1024) await page.keyboard.press('Escape') // close the sheet, if the pick left it open
}

// Every character of every table cell that holds a "." or ",", measured on its own.
function measureTables(root) {
  const out = []
  for (const table of document.querySelectorAll(`${root} table`)) {
    const widths = (cell) => {
      const w = { digits: [], punct: [] }
      const walker = document.createTreeWalker(cell, NodeFilter.SHOW_TEXT)
      for (let n = walker.nextNode(); n; n = walker.nextNode()) {
        for (let i = 0; i < n.data.length; i++) {
          const ch = n.data[i]
          if (!/[0-9.,]/.test(ch)) continue
          const r = document.createRange()
          r.setStart(n, i)
          r.setEnd(n, i + 1)
          const box = r.getBoundingClientRect()
          if (!box.width) continue
          ;(/[0-9]/.test(ch) ? w.digits : w.punct).push(box.width / parseFloat(getComputedStyle(n.parentElement).fontSize))
        }
      }
      return w
    }
    const cells = [...table.querySelectorAll('td, th')].map((cell) => ({ cell, w: widths(cell) }))
    const tableDigits = cells.flatMap((c) => c.w.digits)
    for (const { cell, w } of cells) {
      if (!w.punct.length) continue
      // The widest digit: a proportional "1" is narrow, so it would put "." too close to it to tell
      // the faces of figures apart. Tabular "." is as wide as the widest digit; lining is under half.
      const digits = w.digits.length ? w.digits : tableDigits
      out.push({
        text: cell.textContent.trim().slice(0, 40),
        family: getComputedStyle(cell).fontFamily,
        nums: getComputedStyle(cell).fontVariantNumeric,
        widestPunct: Math.max(...w.punct),
        widestDigit: digits.length ? Math.max(...digits) : 0,
        inCell: w.digits.length > 0,
      })
    }
  }
  return out
}

for (const [width, height] of [[1440, 900], [390, 844]]) {
  for (const tool of TOOLS) {
    test.describe(`${tool.name} at ${width}`, () => {
      test.use(width < 768 ? { viewport: { width, height }, isMobile: true, hasTouch: true } : { viewport: { width, height } })

      // Font Pair's phone Article is the short column with no table, so it has nothing to measure.
      for (const scene of tool.scenes.filter((s) => !(width < 768 && tool.name === 'Font Pair' && s === 'Article'))) {
        test(`${scene}: "." and "," in the table are not set at a digit's width in ${FAMILY}`, async ({ page }) => {
          watch(page, `a designer reading the ${tool.name} ${scene} table in ${FAMILY}`)
          await signIn(page, { plan: 'pro' })
          await chooseSchibstedBody(page, tool, width)
          const host = page.locator(`.tpv-host[data-tool="${tool.host}"]`)
          await expect(host).toBeVisible()
          if (width < 768) {
            // A phone picks its scene from the Previews sheet.
            await host.locator('.ps-pick').click()
            await host.getByRole('dialog', { name: 'Previews' }).getByRole('tab', { name: new RegExp(`^${scene}`) }).click()
          } else {
            await host.getByRole('tab', { name: new RegExp(`^${scene}`) }).click()
          }
          await expect(host.locator('table').first()).toBeVisible()
          // The face has to be the one on screen, or a narrow fallback would pass for the wrong reason.
          await page.evaluate(() => document.fonts.ready)
          expect(await page.evaluate((f) => document.fonts.check(`16px "${f}"`), FAMILY), `${FAMILY} is loaded`).toBe(true)

          const cells = await page.evaluate(measureTables, '.tpv-host')
          expect(cells.length, `the ${scene} table has cells with a "." or ","`).toBeGreaterThan(2)
          for (const c of cells) {
            expect(c.family, `"${c.text}" is set in ${FAMILY}`).toContain(FAMILY)
            expect(c.widestDigit, `"${c.text}" has a digit to compare with`).toBeGreaterThan(0)
            const ratio = c.widestPunct / c.widestDigit
            expect(ratio, `"${c.text}": "." or "," is ${(ratio * 100).toFixed(0)}% of a digit (font-variant-numeric ${c.nums})`).toBeLessThanOrEqual(MAX_PUNCT_OF_DIGIT)
          }
        })
      }
    })
  }
}
