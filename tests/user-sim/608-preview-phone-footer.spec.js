// The shared preview frame's footer at 390 x 844 (isMobile, touch) on all five tools that use it:
// Palette, Contrast, Semantic colour, Font Pair and Type Scale. Once a legend chip or the check is on,
// the usage trace ("N places") has to sit inside the footer's `.ps-info` without moving anything:
//   1  `.ps-trace` is inside `.ps-info`, and `.ps-info` is the only role=status inside the frame
//   2  the scene label's box does not overlap the More button (box intersection, not a screenshot diff)
//   3  the More button is at least 44 x 44
//   4  `.ps-info` keeps the height it has on main (within 1 px) and does not grow when the trace text appears
//
// Checks 2 and 3 apply where the tool has a More button: Palette (header More beside the title) and
// Semantic colour (dock "More" beside the scene pill). The other three have no More button; the spec says so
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
import { clickPaletteAction } from './palette-helpers.js'

test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })

const COLOURS = ['#20838d', '#2994c7', '#5b89d7', '#8a9fea', '#0f3a4a']

// `.ps-info` height in px at 390 on the build before the footer trace (dist-104, the floating-tag frame), measured once with the legend
// closed and again with a legend chip on; the two were equal on every tool.
const INFO_H = { palette: 44, contrast: 0, 'semantic-color': 44, 'font-pair': 40, 'type-scale': 40 }

const TOOLS = [
  { route: 'palette', more: 'header' },
  { route: 'contrast', more: null },
  { route: 'semantic-color', more: 'dock' },
  { route: 'font-pair', more: null },
  { route: 'type-scale', more: null },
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
  }
  await expect(page.locator('.ps--phone').first()).toBeVisible()
}

// Turns a trace on the way a phone user would: the check toggle where the tool has one, else a legend chip in the sheet.
async function traceOn(page, route) {
  const tog = page.locator('.ps-tog')
  if (await tog.count() && (await tog.getAttribute('aria-pressed')) === 'false') await tog.click()
  // Contrast shows the pair as a comparison on a phone: it has no legend chips, so no trace can be turned on.
  if (route === 'contrast') return
  if (route !== 'type-scale') {
    await page.locator('.ps-dock .ps-quiet').last().click()
    await page.locator('.ps-sheet .ps-lg').first().click()
  }
  await expect(page.locator('.ps-trace .ps-vh')).toContainText(/used in \d+ places?/)
}

const measure = (page) => page.evaluate(() => {
  const box = (e) => { if (!e) return null; const r = e.getBoundingClientRect(); return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height } }
  const ps = document.querySelector('.ps--phone')
  const info = ps.querySelector('.ps-info')
  const name = (e) => e.getAttribute('aria-label') || e.textContent.trim()
  const dock = [...ps.querySelectorAll('.ps-dock button')]
  const headMore = ps.querySelector('.ps-x[aria-label="More"]')
  const dockMore = dock.find((b) => name(b) === 'More' || b.textContent.trim().startsWith('More'))
  return {
    infoBox: box(info),
    statuses: [...ps.querySelectorAll('[role="status"]')].map((e) => e.className),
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
      expect(m.traceCount, '.ps-trace count').toBe(t.route === 'contrast' ? 0 : 1)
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
