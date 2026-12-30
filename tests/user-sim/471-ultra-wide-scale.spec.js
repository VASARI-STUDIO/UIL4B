// From 1920px up the page content scales with the viewport: the content cap grows, so a 2560 or
// 3440 screen is not a small column in a huge canvas. At 1440 and below nothing moves.
// Test seam: the visible ink of each public page (the horizontal span of its headings, copy,
// links, buttons and media, header and footer left out), read at four widths.
//
// Run: PLAYWRIGHT_PORT=4736 npx playwright test tests/user-sim/471-ultra-wide-scale.spec.js
// Evidence run (screenshots + spans to .claude/scratch/44_shots): add ULTRA_SHOTS=1
//
// MUTATIONS (each should fail the named test, then be put back):
//   · Set --ws back to 1 inside the 1920px media block (global.css): "grows" fails at 2560 and 3440.
//   · Give `.sec` a fixed `max-width:1400px` again: the Discover and Learn rows stop growing.
//   · Add a 3000px wide element to a page: "no sideways scroll" fails for that page.
import fs from 'node:fs'
import path from 'node:path'
import { test, expect } from './base.js'
import { go, signIn, watch } from './helpers.js'

// Ink span at 1440, read off the build before this change. A move here is a regression.
// The home reads 1348: its 1336 column (the .hp-in cap), plus the 6px each bookmark name's click area
// reaches past its words on both sides. The words themselves stand on the column's edges.
// FRAME: the page takes the shared reading-page frame, so its ink is as wide as the content box of
// .app-page, read from /info: a different page, so a page that drifts off the frame still fails.
const FRAME = 'frame'
const AT_1440 = {
  '/': 1348,
  '/tools': 1336,
  '/discover': 1336,
  '/discover/palettes': 1240,
  '/learn': FRAME,
  // 1300: the "Try" row's first chip starts at 82px, 17px left of the search field, inside the grid's own
  // 46-1394 column; it widens the ink, not the layout (it was 1282 before that row).
  '/create/icons': 1300,
  '/plans': 1240,
  // Edge to edge: the colours, the toolbar and the row of sliders all run the width of the screen.
  '/create/palette': 1440,
}
// Pages that need a session to render.
const SIGNED_IN = new Set(['/projects'])
// The dashboard page keeps its own width; only its shell (header, menus) follows the scale.
const KEEPS_WIDTH = new Set(['/projects'])
const PAGES = [...Object.keys(AT_1440), '/discover/gradients', '/learn/colour-contrast', '/create/gradient', '/projects']
const SHOTS = process.env.ULTRA_SHOTS ? path.join(process.cwd(), '.claude', 'scratch', '44_shots') : null

// Horizontal extent of what the reader sees, ignoring the header, footer, the About block under a tool
// (44ce30a69: its own column, 11px left of the tool's edge at 1440) and full-bleed backgrounds.
function inkSpan() {
  const skip = (el) => el.closest('header, footer, nav, .pnav, [class*="pnav"], [class*="spnav"], .app-footer, .sp-footer, .tool-about, [aria-hidden="true"]')
  let lo = Infinity
  let hi = -Infinity
  for (const el of document.querySelectorAll('h1, h2, h3, p, li, a, button, label, img, canvas, input')) {
    if (skip(el)) continue
    const cs = getComputedStyle(el)
    // Hover-revealed controls (the icon tile's corner Copy button, opacity 0 until hover) are not ink yet.
    if (cs.visibility === 'hidden' || cs.display === 'none' || cs.position === 'fixed' || cs.opacity === '0') continue
    const r = el.getBoundingClientRect()
    if (r.width < 4 || r.height < 4 || r.bottom < 0) continue
    if (r.width >= window.innerWidth - 2) continue
    lo = Math.min(lo, r.left)
    hi = Math.max(hi, r.right)
  }
  return { lo, hi, span: Math.round(hi - lo) }
}

// Content width of the shared frame: its box less its side padding.
function frameWidth() {
  const el = document.querySelector('.app-page')
  const cs = getComputedStyle(el)
  return el.getBoundingClientRect().width - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight)
}

// Longest line of body copy, in characters (text length over rendered line count).
function longestLine() {
  let worst = 0
  for (const el of document.querySelectorAll('main p, main li, .sec p, article p')) {
    const text = (el.textContent || '').trim()
    if (text.length < 120) continue
    const range = document.createRange()
    range.selectNodeContents(el)
    const tops = new Set()
    for (const r of range.getClientRects()) if (r.width > 2) tops.add(Math.round(r.top / 4))
    if (!tops.size) continue
    worst = Math.max(worst, Math.round(text.length / tops.size))
  }
  return worst
}

async function open(browser, url, width, theme) {
  const ctx = await browser.newContext({ viewport: { width, height: 1000 }, colorScheme: theme })
  const page = await ctx.newPage()
  watch(page, `ultra-wide ${url} ${width}`)
  if (SIGNED_IN.has(url)) await signIn(page, { plan: 'free', projects: 1 })
  await go(page, url)
  await page.waitForTimeout(500)
  return { ctx, page }
}

const spans = {}

for (const url of PAGES) {
  test.describe(`ultra wide ${url}`, () => {
    for (const theme of ['light', 'dark']) {
      test(`${theme}: no sideways scroll at 1440, 1920, 2560, 3440; copy lines stay readable`, async ({ browser }) => {
        for (const w of [1440, 1920, 2560, 3440]) {
          const { ctx, page } = await open(browser, url, w, theme)
          const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
          expect(over, `${url} scrolls sideways by ${over}px at ${w}`).toBeLessThanOrEqual(0)
          const line = await page.evaluate(longestLine)
          expect(line, `${url} body line of ${line} characters at ${w}`).toBeLessThanOrEqual(95)
          if (SHOTS) {
            const slug = (url === '/' ? 'home' : url.slice(1).replace(/\//g, '-'))
            await page.screenshot({ path: path.join(SHOTS, `${slug}-${w}-${theme}.png`) })
            const s = await page.evaluate(inkSpan)
            fs.appendFileSync(path.join(SHOTS, 'spans.jsonl'), JSON.stringify({ url, w, theme, ...s, line }) + '\n')
          }
          await ctx.close()
        }
      })
    }

    test('content cap: unchanged at 1440, larger at 2560 and 3440, and it keeps growing', async ({ browser }) => {
      const got = {}
      let expected = AT_1440[url]
      for (const w of [1440, 2560, 3440]) {
        const { ctx, page } = await open(browser, url, w, 'light')
        got[w] = (await page.evaluate(inkSpan)).span
        await ctx.close()
      }
      if (expected === FRAME) {
        const { ctx, page } = await open(browser, '/info', 1440, 'light')
        expected = await page.evaluate(frameWidth)
        await ctx.close()
      }
      spans[url] = got
      if (expected) expect(Math.abs(got[1440] - expected), `${url} at 1440 moved: ${got[1440]} vs ${expected}`).toBeLessThanOrEqual(6)
      if (KEEPS_WIDTH.has(url)) return
      expect(got[2560], `${url} 2560 vs 1440`).toBeGreaterThan(got[1440] * 1.08)
      expect(got[3440], `${url} 3440 vs 2560`).toBeGreaterThan(got[2560] * 1.08)
    })
  })
}

test('root tokens: the scale is 1 up to 1920 and rises after it', async ({ browser }) => {
  const read = async (w) => {
    const ctx = await browser.newContext({ viewport: { width: w, height: 900 } })
    const page = await ctx.newPage()
    await go(page, '/plans')
    const v = await page.evaluate(() => ({
      ws: getComputedStyle(document.documentElement).getPropertyValue('--ws').trim(),
      max: getComputedStyle(document.documentElement).getPropertyValue('--page-content-max').trim(),
      font: getComputedStyle(document.documentElement).fontSize,
    }))
    await ctx.close()
    return v
  }
  const a = await read(1440)
  expect(a.font).toBe('16px')
  expect(a.max).toBe('1680px')
  const b = await read(2560)
  const c = await read(3440)
  expect(parseFloat(c.font)).toBeGreaterThan(parseFloat(b.font))
  expect(parseFloat(b.font)).toBeGreaterThan(16)
})
