// The shared preview frame's footer at 390 x 844 (isMobile, touch) on all five tools that use it:
// Palette, Contrast, Semantic colour, Font Pair and Type Scale. Once a legend chip or the check is on,
// the usage trace ("N places") has to sit inside the footer's `.ps-info` without moving anything:
//   1  `.ps-trace` is inside `.ps-info`, and `.ps-info` is the only role=status inside the frame
//   2  the scene label's box does not overlap the More button (box intersection, not a screenshot diff)
//   3  the More button is at least 44 x 44
//   4  `.ps-info` keeps the height it has on main (within 1 px) and does not grow when the trace text appears
//
// Checks 2 and 3 apply where the tool has a More button: Palette (header More beside the title) and
// Semantic colour and two others have no More button; the other three have no More button; the spec says so
// and checks the scene pill against the dock's other buttons instead. 320 wide is out of scope here.
// No fullPage screenshots: they turn pointer:coarse off.
//
// Seen to fail (make each break, watch the named check fail, restore):
//   1  in the test, expect the status inside `.ps-trace`: check 1 fails (the status is `.ps-info`)
//   2  page.addStyleTag `.ps-title, .ps-pick { min-width: 300px }`: check 2 fails
//   3  page.addStyleTag `.ps-x[aria-label="More"], .ps-dock .ps-quiet { height: 30px; min-width: 30px }`: check 3 fails
//   4  change an INFO_H value by 5 px, or add `.ps-trace { white-space: normal; min-height: 80px }`: check 4 fails
import { test, expect } from './base.js'
import { go, signIn, watch } from './helpers.js'
import { clickPaletteAction, previewOpened } from './palette-helpers.js'
import { openTypeScalePreview } from './type-scale-view.js'
import { openPreview } from './semantic-page.js'

test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })

const COLOURS = ['#20838d', '#2994c7', '#5b89d7', '#8a9fea', '#0f3a4a']

// `.ps-info` height in px at 390 on the build before the footer trace (dist-104, the floating-tag frame), measured once with the legend
// closed and again with a legend chip on; the two were equal on every tool.
const INFO_H = { palette: 44, contrast: 44, 'semantic-color': 44, 'font-pair': 40, 'type-scale': 44 }

const TOOLS = [
  { route: 'palette', more: 'header' },
  { route: 'contrast', more: 'header' },
  { route: 'semantic-color', more: null },
  { route: 'font-pair', more: null },
  { route: 'type-scale', more: 'header' },
]

async function open(page, route) {
  await page.addInitScript((cols) => {
    const raw = localStorage.getItem('vs-current-design')
    const design = raw ? JSON.parse(raw) : {}
    design.palette = {
      ...(design.palette || {}),
      base: cols[0], harmony: 'auto', extraColors: [], activeIdx: 0,
      colors: cols, baseColors: cols,
      globalAdjust: { h: 0, s: 0, b: 0, temp: 0 }, locked: [],
    }
    localStorage.setItem('vs-current-design', JSON.stringify(design))
  }, COLOURS)
  await signIn(page, { plan: 'pro' })
  await go(page, route === 'contrast' ? '/create/contrast?fg=777777&bg=FFFFFF' : `/create/${route}`)
  if (route === 'palette') {
    await clickPaletteAction(page, 'Preview')
    await expect(page.getByRole('dialog', { name: 'Palette preview' })).toBeVisible()
    await previewOpened(page)
  }
  // Type Scale's frame lives in a dialog: the Preview button opens it.
  if (route === 'type-scale') await openTypeScalePreview(page)
  if (route === 'semantic-color') await openPreview(page)
  // So does Contrast's, from its toolbar at this width.
  if (route === 'contrast') await page.getByRole('button', { name: 'Preview', exact: true }).click()
  await expect(page.locator('.ps--phone').first()).toBeVisible()
}

// Turns a trace on the way a phone user would: the dock check toggle where it shows, then a legend chip in the sheet.
async function traceOn(page) {
  const tog = page.locator('.ps-dock .ps-tog:visible')
  if (await tog.count() && (await tog.getAttribute('aria-pressed')) === 'false') await tog.click()
  // Type Scale's dock check is hidden (the check lives in the header More sheet), so it traces through the Sizes chip like the rest.
  await page.locator('.ps-dock .ps-quiet').last().click()
  await page.locator('.ps-sheet .ps-lg').first().click()
  await expect(page.locator('.ps-trace .ps-vh')).toContainText(/used in \d+ places?/)
}

const measure = (page) => page.evaluate(() => {
  const box = (e) => { if (!e) return null; const r = e.getBoundingClientRect(); return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height } }
  const ps = document.querySelector('.ps--phone')
  const info = ps.querySelector('.ps-info')
  const name = (e) => e.getAttribute('aria-label') || e.textContent.trim()
  const dock = [...ps.querySelectorAll('.ps-dock button')].filter((b) => b.getClientRects().length > 0)
  const headMore = ps.querySelector('.ps-x[aria-label="More"]')
  const dockMore = dock.find((b) => name(b) === 'More' || b.textContent.trim().startsWith('More'))
  return {
    infoBox: box(info),
    // The frame's own: a sample website inside the scene may announce its own cart.
    statuses: [...ps.querySelectorAll('[role="status"]')].filter((e) => !e.closest('.pps')).map((e) => e.className),
    traceInInfo: !!ps.querySelector('.ps-info .ps-trace'),
    traceCount: ps.querySelectorAll('.ps-trace').length,
    traceOutsideInfo: [...ps.querySelectorAll('.ps-trace')].filter((e) => !e.closest('.ps-info')).length,
    label: box(ps.querySelector('.ps-title') || ps.querySelector('.ps-pick')),
    more: box(headMore || dockMore),
    dock: dock.map((b) => ({ name: name(b), ...box(b) })),
  }
})

const overlaps = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom

for (const t of TOOLS) {
  test.describe(`${t.route} footer at 390`, () => {
    test('the trace is inside .ps-info, which holds the frame\'s only role=status', async ({ page }) => {
      watch(page, `a phone user tracing a colour in ${t.route}`)
      await open(page, t.route)
      await traceOn(page, t.route)
      const m = await measure(page)
      expect(m.traceCount, '.ps-trace count').toBe(1)
      expect(m.traceOutsideInfo, '.ps-trace outside .ps-info').toBe(0)
      expect(m.statuses, 'role=status elements inside the frame').toEqual(['ps-info'])
      await expect(page.locator('.ps-rtag')).toHaveCount(0)
    })

    test('the scene label does not overlap the More button, and More is 44 x 44 or larger', async ({ page }) => {
      await open(page, t.route)
      await traceOn(page, t.route)
      const m = await measure(page)
      expect(m.label, 'scene label found').not.toBeNull()
      if (t.more) {
        expect(m.more, 'More button found').not.toBeNull()
        expect(overlaps(m.label, m.more), `scene label ${JSON.stringify(m.label)} overlaps More ${JSON.stringify(m.more)}`).toBe(false)
        expect(m.more.width, 'More width').toBeGreaterThanOrEqual(44)
        expect(m.more.height, 'More height').toBeGreaterThanOrEqual(44)
      } else {
        expect(m.more, 'this tool has no More button').toBeNull()
        for (const b of m.dock) {
          if (b.top === m.label.top && b.left === m.label.left) continue
          expect(overlaps(m.label, b), `scene label overlaps dock button "${b.name}"`).toBe(false)
        }
      }
    })

    test('.ps-info keeps its height when the trace text appears', async ({ page }) => {
      await open(page, t.route)
      const before = (await measure(page)).infoBox
      await traceOn(page, t.route)
      const after = (await measure(page)).infoBox
      expect(before, '.ps-info is laid out before the trace').not.toBeNull()
      expect(Math.abs(after.height - before.height), `.ps-info grew from ${before.height} to ${after.height}`).toBeLessThanOrEqual(1)
      if (INFO_H[t.route] != null) expect(Math.abs(after.height - INFO_H[t.route]), `.ps-info is ${after.height}, main has ${INFO_H[t.route]}`).toBeLessThanOrEqual(1)
    })
  })
}

// ---- Fix round 2 (PR 1359): the named trace, the size note, the 44 px dock and FontInUse ----
// Seen to fail (make each break, watch the named check fail, restore):
//   named trace  page.addStyleTag `.ps-tr-c { flex: none; max-width: 2rem; overflow: hidden }` ... or `.ps-trace { flex: 1 1 3.5rem }`: the count is clipped
//   size note    page.addStyleTag `.ps-info [data-scale-label] { display: inline !important }`: the size note shows beside the trace
//   44 px dock   page.addStyleTag `.ps-dock button { min-width: 30px !important; width: 30px }`: a dock button is under 44
//   FontInUse    remove `.ps-tr-c{flex:none}` or set `.ps-trace{flex:1 1 3.5rem}` via addStyleTag: the FontInUse trace clips at 320 / 1024
const FONT_CATALOGUE = { fonts: [{ family: 'Roboto', category: 'sans-serif', variants: [300, 400, 500, 700], subsets: ['latin'], popularity: 0 }] }

// Opens the Font Gallery dossier's Examples tab (the FontInUse preview) at the viewport given.
async function openFontInUse(page, width) {
  await page.setViewportSize({ width, height: 900 })
  await page.route('**/api/fonts', (route) => route.fulfill({ json: FONT_CATALOGUE }))
  await go(page, '/create/font-gallery')
  await expect(page.locator('.fg-card').first()).toBeVisible()
  await page.locator('.fg-card-open').first().click()
  const dialog = page.getByRole('dialog', { name: 'Roboto' })
  await expect(dialog).toBeVisible()
  if (width < 768) await dialog.getByRole('tab', { name: 'Examples', exact: true }).click()
  await expect(dialog.locator('.ps').first()).toBeVisible()
  return dialog
}

// Turns a trace on in a FontInUse frame through a legend chip, the way a user does (phone: the Colours-style sheet).
async function fontInUseTraceOn(dialog, page, phone) {
  if (phone) {
    await dialog.locator('.ps-dock .ps-quiet').last().click()
    await page.locator('.ps-sheet .ps-lg').first().click()
  } else {
    await dialog.locator('.ps-legend .ps-lg, .ps-lg').first().click()
  }
  await expect(dialog.locator('.ps-trace .ps-vh')).toContainText(/used in \d+ places?|is not used/)
}

const clip = (page, scope) => page.evaluate((sel) => {
  const root = document.querySelector(sel) || document
  const tr = root.querySelector('.ps-trace')
  const c = tr && tr.querySelector('.ps-tr-c')
  const sizeNote = root.querySelector('[data-scale-label]')
  return {
    text: tr ? (tr.querySelector('.ps-tr-vis') || tr).textContent.replace(/\s+/g, ' ').trim() : null,
    traceClipped: tr ? tr.scrollWidth - tr.clientWidth : null,
    countClipped: c ? c.scrollWidth - c.clientWidth : null,
    countVisible: c ? c.getBoundingClientRect().width > 0 : null,
    sizeNoteShown: !!sizeNote && getComputedStyle(sizeNote).display !== 'none' && sizeNote.getBoundingClientRect().width > 0,
  }
}, scope)

for (const t of TOOLS.filter((x) => x.route === 'font-pair' || x.route === 'palette')) {
  test(`${t.route} at 390: the phone trace reads "<name> · N places", the count is not clipped, the size note is hidden`, async ({ page }) => {
    await open(page, t.route)
    await traceOn(page, t.route)
    const m = await clip(page, '.ps--phone')
    expect(m.text, 'visible trace text').toMatch(/^.+· \d+ places?$/)
    expect(m.countClipped, '.ps-tr-c scrollWidth - clientWidth').toBeLessThanOrEqual(0)
    expect(m.traceClipped, '.ps-trace scrollWidth - clientWidth').toBeLessThanOrEqual(0)
    expect(m.sizeNoteShown, 'size note shown beside the trace').toBe(false)
  })
}

test.describe('dock buttons at 320', () => {
  test.use({ viewport: { width: 320, height: 700 }, isMobile: true, hasTouch: true })
  for (const route of ['font-pair', 'type-scale']) {
    test(`every ${route} dock button is at least 44 x 44`, async ({ page }) => {
      await open(page, route)
      const dock = await measure(page).then((m) => m.dock)
      expect(dock.length, 'dock buttons found').toBeGreaterThan(0)
      for (const b of dock) {
        expect(b.width, `"${b.name}" width`).toBeGreaterThanOrEqual(44)
        expect(b.height, `"${b.name}" height`).toBeGreaterThanOrEqual(44)
      }
    })
  }
  test('every FontInUse dock button is at least 44 x 44, and a named trace keeps its count', async ({ page }) => {
    const dialog = await openFontInUse(page, 320)
    await fontInUseTraceOn(dialog, page, true)
    const dock = await page.evaluate(() => [...document.querySelectorAll('.ps--phone .ps-dock button')].map((b) => {
      const r = b.getBoundingClientRect(); return { name: b.getAttribute('aria-label') || b.textContent.trim(), width: r.width, height: r.height }
    }))
    expect(dock.length, 'dock buttons found').toBeGreaterThan(0)
    for (const b of dock) {
      expect(b.width, `"${b.name}" width`).toBeGreaterThanOrEqual(44)
      expect(b.height, `"${b.name}" height`).toBeGreaterThanOrEqual(44)
    }
    const m = await clip(page, '.ps--phone')
    expect(m.countClipped, 'FontInUse .ps-tr-c clipped at 320').toBeLessThanOrEqual(0)
    expect(m.sizeNoteShown, 'size note shown beside the trace').toBe(false)
  })
})

test.describe('FontInUse footer at 1024', () => {
  test.use({ viewport: { width: 1024, height: 800 } })
  test('the footer trace is not clipped', async ({ page }) => {
    const dialog = await openFontInUse(page, 1024)
    await fontInUseTraceOn(dialog, page, false)
    const m = await clip(page, '.ps:not(.ps--phone)')
    expect(m.text, 'visible trace text').toMatch(/\d+ places?|Not used/)
    expect(m.traceClipped, '.ps-trace scrollWidth - clientWidth').toBeLessThanOrEqual(0)
    expect(m.countClipped, '.ps-tr-c scrollWidth - clientWidth').toBeLessThanOrEqual(0)
  })
})

// ---- FGL-03: the FontInUse dock is compact on every phone width below 430 ----
// BREAK: restore `@media (max-width:359.98px)` in font-in-use.css and `TINY_QUERY = '(max-width: 359.98px)'` in FontInUsePreview.jsx (the origin/main versions): at 320 the scene button shows "A…", at 360 and 390 it clips.
for (const width of [320, 360, 390, 430]) {
  test.describe(`FontInUse dock at ${width}`, () => {
    test.use({ viewport: { width, height: 800 }, isMobile: true, hasTouch: true })
    test('the scene button shows a whole word, every target is 44 x 44 and the dock does not overflow', async ({ page }) => {
      const dialog = await openFontInUse(page, width)
      await expect(dialog.locator('.ps--phone .ps-dock').first()).toBeVisible()
      const m = await page.evaluate(() => {
        const dock = document.querySelector('.ps--phone .ps-dock')
        const pick = dock.querySelector('.ps-pick')
        const name = pick.querySelector('.ps-pick-n')
        const faces = dock.querySelector('.ps-quiet')
        const size = (b) => { const r = b.getBoundingClientRect(); return { name: b.getAttribute('aria-label') || b.textContent.trim(), width: r.width, height: r.height, right: r.right } }
        return {
          sceneText: name.textContent.trim(),
          sceneClipped: name.scrollWidth - name.clientWidth,
          pickClipped: pick.scrollWidth - pick.clientWidth,
          pickRight: pick.getBoundingClientRect().right,
          dockClipped: dock.scrollWidth - dock.clientWidth,
          pageClipped: document.documentElement.scrollWidth - document.documentElement.clientWidth,
          facesName: faces ? (faces.getAttribute('aria-label') || faces.textContent.trim()) : '',
          targets: [...dock.querySelectorAll('button')].map(size),
          viewport: window.innerWidth,
        }
      })
      expect(m.sceneText, 'scene button text is one whole word').toMatch(/^[A-Za-z]+$/)
      expect(['Article', 'App', 'Code'], `"${m.sceneText}" is a whole scene name`).toContain(m.sceneText)
      expect(m.sceneClipped, 'scene name scrollWidth - clientWidth').toBeLessThanOrEqual(0)
      expect(m.pickClipped, 'scene button scrollWidth - clientWidth').toBeLessThanOrEqual(0)
      expect(m.facesName.length, 'Faces button has an accessible name').toBeGreaterThan(0)
      expect(m.targets.length, 'dock buttons found').toBeGreaterThan(1)
      for (const b of m.targets) {
        expect(b.width, `"${b.name}" width`).toBeGreaterThanOrEqual(44)
        expect(b.height, `"${b.name}" height`).toBeGreaterThanOrEqual(44)
        expect(b.right, `"${b.name}" right edge inside the viewport`).toBeLessThanOrEqual(m.viewport + 0.5)
      }
      expect(m.dockClipped, 'dock scrollWidth - clientWidth').toBeLessThanOrEqual(0)
      expect(m.pageClipped, 'page sideways scroll').toBeLessThanOrEqual(0)
    })
  })
}

// ---- Palette at 320: the Kettlebird scene's smallest text, and the phone size note ----
// The stage scales the 390 px scene to 320 / 390 = 0.82, so a 14 px label would read 11.5 px. A 320-only rule lifts scene
// text to about 15.4 px (12.6 px on screen). 12 px has to hold by BOTH methods, which do not share an input:
//   computed  getComputedStyle font-size x the stage's fit scale (data-fit-scale)
//   rendered  the height of the text's own glyph rect on screen, over the height a 1 px font of the same face has (a probe)
// Only text a person can see is counted (a rect of at least 3 x 3 px, visible, not clipped to nothing).
//
// Seen to fail: the "can fail" test below injects `.kb * { font-size: 12px !important }` (both methods drop to about 9.8)
// and `.ps-info [data-scale-label] { display: inline !important }` (the size note shows).
const sceneText = (page) => page.evaluate(() => {
  const root = document.querySelector('.ps--phone .pps') || document.querySelector('.pps')
  const scale = Number(root.closest('.tp-viewport').dataset.fitScale)
  const probe = document.createElement('span')
  document.body.appendChild(probe)
  const unit = (cs) => {
    probe.style.cssText = `position:absolute;visibility:hidden;white-space:nowrap;font-family:${cs.fontFamily};font-weight:${cs.fontWeight};font-style:${cs.fontStyle};font-size:100px;line-height:normal`
    probe.textContent = 'Hxg'
    return probe.getBoundingClientRect().height / 100
  }
  const out = []
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    if (!n.textContent.trim()) continue
    const el = n.parentElement
    const cs = getComputedStyle(el)
    if (cs.visibility === 'hidden' || cs.display === 'none' || Number(cs.opacity) === 0) continue
    const range = document.createRange()
    range.selectNodeContents(n)
    const rects = [...range.getClientRects()].filter((r) => r.width >= 3 && r.height >= 3)
    if (!rects.length) continue
    const fs = parseFloat(cs.fontSize)
    out.push({
      text: n.textContent.trim().slice(0, 24),
      computed: fs * scale,
      rendered: Math.min(...rects.map((r) => r.height)) / unit(cs),
    })
  }
  probe.remove()
  return { scale, out }
})
const smallest = (m, key) => m.out.reduce((a, b) => (b[key] < a[key] ? b : a))

const noteShown = (page) => page.evaluate(() => [...document.querySelectorAll('.ps--phone [data-scale-label]')]
  .filter((e) => getComputedStyle(e).display !== 'none' && e.getBoundingClientRect().width > 0).length)

test.describe('Palette scene at 320', () => {
  test.use({ viewport: { width: 320, height: 700 }, isMobile: true, hasTouch: true })

  test('the smallest scene text is 12 px or more by the computed size and by the rendered glyph rect, and the size note is hidden', async ({ page }) => {
    watch(page, 'a 320 px phone user reading the Kettlebird preview')
    await open(page, 'palette')
    const m = await sceneText(page)
    expect(m.scale, 'the stage scales the 390 px scene to 320').toBeCloseTo(320 / 390, 2)
    expect(m.out.length, 'visible text nodes measured').toBeGreaterThan(30)
    const c = smallest(m, 'computed')
    const r = smallest(m, 'rendered')
    expect(c.computed, `computed: "${c.text}"`).toBeGreaterThanOrEqual(12)
    expect(r.rendered, `rendered glyph rect: "${r.text}"`).toBeGreaterThanOrEqual(12)
    expect(await noteShown(page), 'the size note beside the trace').toBe(0)
  })

  test('the 320 text check can fail: 12 px scene text and a shown size note are both reported', async ({ page }) => {
    await open(page, 'palette')
    const before = await sceneText(page)
    expect(smallest(before, 'computed').computed).toBeGreaterThanOrEqual(12)
    const tag = await page.addStyleTag({ content: '.kb * { font-size: 12px !important; } .ps--phone .ps-info [data-scale-label] { display: inline !important; }' })
    const after = await sceneText(page)
    expect(smallest(after, 'computed').computed, 'computed method sees 12 px x 0.82').toBeLessThan(11)
    expect(smallest(after, 'rendered').rendered, 'rendered method sees it too').toBeLessThan(11)
    expect(await noteShown(page), 'the note check sees the note').toBeGreaterThan(0)
    await tag.evaluate((el) => el.remove())
  })
})
