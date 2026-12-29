// The type previews' figures must not give ".", "," and ":" a digit's width when the page font is
// Schibsted Grotesk.
//
// Why: Schibsted's OpenType `tnum` sets "." "," ":" at 574 units, against about 250 proportional (2.3 times
// wider). Tabular figures on a whole table or price make a ratio read "1 . 618" and a price "$31 . 30"
// whenever Schibsted is the face it is set in.
//
// Seam: the real tools. Schibsted is chosen through each tool's own font browser, the preview is opened as
// a visitor opens it, and every punctuation mark is measured with a DOM Range, one character at a time. A
// punctuation box wider than MAX_PUNCT_OF_DIGIT of the widest digit beside it fails. Lining figures put "." at
// about 0.4 of the widest digit; tabular ones put it at about 1.0.
//
// Font Pair (on the page): "." and "," in the Article table (not on a phone) and the App screen table. A
// cell with no digit is compared with the digits in its table.
//
// Type Scale (the dialog the Preview button opens): ".", "," and ":" in the `.tsd-num` figures of Editorial
// article (the rain table, whose caption holds the only mark) and Order tracking (times and prices). Docs
// page has no `.tsd-num` figures, and Landing hero's hold none of the three marks, so neither is measured.
// Schibsted is chosen as the heading family as well as the body one: Order tracking's arrival time is set
// in the heading face. The size marks "Check sizes" draws are not figures and are left out.
//
// Seen to fail: put `font-variant-numeric:tabular-nums` back on `.tv-ui table` (Font Pair's App screen), or
// `tabular-nums lining-nums` on `.tsd-num` (type-scale-dialog.css), which fails every Type Scale test.
import fs from 'node:fs'
import { test, expect } from './base.js'
import { go, signIn, watch } from './helpers.js'
import { openTypeScalePreview } from './type-scale-view.js'

const CATALOGUE = JSON.parse(fs.readFileSync(new URL('../../public/data/font-catalogue.json', import.meta.url), 'utf8'))
const FAMILY ='Schibsted Grotesk'
// CI (Linux) rounds widths to whole pixels, so a proportional mark reads 6/10 (0.6000000000000001 in
// floating point); the fault (tabular figures) reads 1.0. The limit sits between them.
const MAX_PUNCT_OF_DIGIT = 0.75

const TOOLS = [
  { name: 'Font Pair', route: '/create/font-pair', host: 'font-pair', scenes: ['Article', 'App screen'] },
]
const TYPE_SCALE = { name: 'Type Scale', route: '/create/type-scale' }
// `min` is every figure holding a mark that the scene draws today, so a lost or emptied match fails.
const DIALOG_SCENES = [
  { scene: 'Editorial article', min: 1 },
  { scene: 'Order tracking', min: 10 },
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
    if (tool.name === 'Type Scale' && width < 768) await page.locator('#tsc-sheet').getByRole('button', { name: 'Fonts', exact: true }).click()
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

// The heading family, after the body one, through the same font browser.
async function chooseSchibstedHeading(page, width) {
  if (width < 1024) {
    await page.getByRole('button', { name: /Scale, families and fine tuning/ }).click()
    if (width < 768) await page.locator('#tsc-sheet').getByRole('button', { name: 'Fonts', exact: true }).click()
  }
  const trigger = width < 1024
    ? page.getByRole('button', { name: 'Browse heading family' }).first()
    : page.locator('.typ-picker-trigger').nth(0)
  await trigger.click()
  const dialog = page.locator('.fbd-dialog')
  await expect(dialog).toBeVisible()
  await dialog.getByLabel('Search font families').fill(FAMILY)
  await dialog.locator('.fbd-card', { hasText: FAMILY }).first().locator('.fbd-tile').click()
  await expect(dialog).toHaveCount(0)
  if (width < 1024) await page.keyboard.press('Escape') // close the sheet, if the pick left it open
}

// Every `.tsd-num` figure in the open scene that draws a ".", "," or ":", each character measured on its own.
function measureFigures() {
  const out = []
  for (const figure of document.querySelectorAll('.tsd .tsd-scene .tsd-num')) {
    const digits = []
    const punct = []
    const families = new Set()
    const walker = document.createTreeWalker(figure, NodeFilter.SHOW_TEXT)
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      if (n.parentElement.closest('.tsd-mk')) continue
      for (let i = 0; i < n.data.length; i++) {
        const ch = n.data[i]
        if (!/[0-9.,:]/.test(ch)) continue
        const r = document.createRange()
        r.setStart(n, i)
        r.setEnd(n, i + 1)
        const box = r.getBoundingClientRect()
        if (!box.width) continue
        const style = getComputedStyle(n.parentElement)
        families.add(style.fontFamily)
        ;(/[0-9]/.test(ch) ? digits : punct).push(box.width / parseFloat(style.fontSize))
      }
    }
    if (!punct.length) continue
    out.push({
      text: figure.textContent.trim().slice(0, 40),
      families: [...families],
      nums: getComputedStyle(figure).fontVariantNumeric,
      widestPunct: Math.max(...punct),
      widestDigit: digits.length ? Math.max(...digits) : 0,
    })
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
          // fonts.ready can resolve before the table has asked for the face, so wait for the face itself.
          await expect.poll(() => page.evaluate((f) => document.fonts.check(`16px "${f}"`), FAMILY), { message: `${FAMILY} is loaded` }).toBe(true)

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

  test.describe(`${TYPE_SCALE.name} at ${width}`, () => {
    test.use(width < 768 ? { viewport: { width, height }, isMobile: true, hasTouch: true } : { viewport: { width, height } })

    for (const { scene, min } of DIALOG_SCENES) {
      test(`${scene}: ".", "," and ":" in the figures are not set at a digit's width in ${FAMILY}`, async ({ page }) => {
        watch(page, `a designer reading the ${TYPE_SCALE.name} ${scene} figures in ${FAMILY}`)
        await signIn(page, { plan: 'pro' })
        await chooseSchibstedBody(page, TYPE_SCALE, width)
        await chooseSchibstedHeading(page, width)
        const dialog = await openTypeScalePreview(page)
        // A phone picks its scene from the Previews sheet; wider screens have the rail.
        if (width < 768) await dialog.locator('.ps-pick').click()
        await page.getByRole('tab', { name: new RegExp(`^${scene}`) }).click()
        await expect(dialog.getByRole('tabpanel', { name: scene })).toBeVisible()
        // The face has to be the one on screen, or a narrow fallback would pass for the wrong reason.
        // fonts.ready can resolve before the table has asked for the face, so wait for the face itself.
        await expect.poll(() => page.evaluate((f) => document.fonts.check(`16px "${f}"`), FAMILY), { message: `${FAMILY} is loaded` }).toBe(true)

        const figures = await page.evaluate(measureFigures)
        expect(figures.length, `the ${scene} scene has figures with a ".", "," or ":"`).toBeGreaterThanOrEqual(min)
        for (const f of figures) {
          for (const family of f.families) expect(family, `"${f.text}" is set in ${FAMILY}`).toContain(FAMILY)
          expect(f.widestDigit, `"${f.text}" has a digit to compare with`).toBeGreaterThan(0)
          const ratio = f.widestPunct / f.widestDigit
          expect(ratio, `"${f.text}": a mark is ${(ratio * 100).toFixed(0)}% of a digit (font-variant-numeric ${f.nums})`).toBeLessThanOrEqual(MAX_PUNCT_OF_DIGIT)
        }
      })
    }
  })
}
